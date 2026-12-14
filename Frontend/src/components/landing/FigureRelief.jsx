import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { FLOOR, POSES, SPAN } from './figureLayout.js';

/* ═══════════════════════════════════════════════════════════════
   The line-up, as real geometry, set on fire.

   Each drawing is a subdivided plane pushed out by its own lines, so
   the lights fall across real relief. Around that:

   - the lines draw themselves in from the feet up, one figure after
     another, with a hot edge on the front;
   - the body glows from inside: bright at the rim, slow smoke in the
     middle, and a torch wherever the cursor is;
   - ember dots fill the body, breathe, and scatter from the cursor;
   - sparks rise off the lines and burn out; a click throws a burst;
   - the floor is wet: a rippling reflection, a glow and slow rings
     where the feet meet it, and ash glinting along it;
   - scrolling away burns the figures into dust, and back reassembles.

   Slower machines get a lighter version automatically (see Governor).

   One canvas for everything: several would mean several WebGL contexts
   and render loops. The camera is orthographic so the row reads flat,
   like a character sheet.
   ═══════════════════════════════════════════════════════════════ */

const GROUND = -3.5;
const ZOOM = 100; // one world unit is 100px on screen
const EMBER = new THREE.Color('#ff6b35');
const SPARK = new THREE.Color('#ffa066');

/* Per-frame state the parts of the scene share: where the cursor is,
   which figure it is over, how far the page has burned away. Module
   level, written from frame callbacks only, never read during render. */
const freshStage = () => ({
  ptr: { x: 99, y: 99, nx: 0, ny: 0, active: false },
  hover: -1,
  bounds: [],
  // Bumped when the row leaves the screen; the reveal replays on return.
  round: 0,
  dissolve: 0,
  click: false,
  burst: false,
  burstAt: null,
});
const STAGE = freshStage();

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/* ── GLSL shared by every material ────────────────────────────── */

const NOISE = /* glsl */ `
  float kHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float kNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(kHash(i), kHash(i + vec2(1.0, 0.0)), f.x),
               mix(kHash(i + vec2(0.0, 1.0)), kHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float kFbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 3; i++) { v += a * kNoise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
  // > 0 where the drawing has been drawn in (feet first, ragged front)
  float kFront(vec2 uv, float reveal) { return reveal * 1.3 - (uv.y + kNoise(uv * vec2(9.0, 18.0)) * 0.18); }
  // > 0 where the drawing has not yet burned away on scroll
  float kBurn(vec2 uv, float dissolve) { return kFbm(uv * vec2(5.0, 10.0)) - dissolve * 1.15; }
`;

const PLANE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DOT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vAlpha;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

/* The lines keep three's lit standard material, with the draw-in and
   the burn spliced into it. `this` is the material, which is where the
   frame loop finds the uniforms again. */
function compileLines(shader) {
  shader.uniforms.uReveal = { value: 0 };
  shader.uniforms.uDissolve = { value: 0 };
  this.userData.shader = shader;
  shader.fragmentShader =
    `uniform float uReveal;\nuniform float uDissolve;\n${NOISE}\n` +
    shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `#include <emissivemap_fragment>
        float kf = uReveal < 1.0 ? kFront(vMapUv, uReveal) : 1.0;
        if (kf < 0.0) discard;
        float kb = uDissolve > 0.001 ? kBurn(vMapUv, uDissolve) : 1.0;
        if (kb < 0.0) discard;
        float kEdge = smoothstep(0.1, 0.0, kf) * step(uReveal, 0.999)
                    + smoothstep(0.08, 0.0, kb) * step(0.001, uDissolve);
        totalEmissiveRadiance += vec3(2.6, 1.0, 0.4) * kEdge * diffuseColor.a;`
    );
}

/* Points scattered over a drawing: over its lines (where the alpha is
   solid) or over its body (where the fill mask is). Deterministic, so
   the scatter is the same on every visit. */
function scatter(img, n, w, h, seed, test) {
  const W = 160;
  const H = Math.round((W * img.height) / img.width);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data;
  const hits = [];
  for (let i = 0; i < W * H; i++) if (test(d, i * 4)) hits.push(i);
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const pos = new Float32Array(n * 3);
  const seeds = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const i = hits.length ? hits[Math.floor(rnd() * hits.length)] : 0;
    const u = ((i % W) + rnd()) / W;
    const v = (Math.floor(i / W) + rnd()) / H;
    pos[k * 3] = (u - 0.5) * w;
    pos[k * 3 + 1] = (0.5 - v) * h;
    pos[k * 3 + 2] = (rnd() - 0.5) * 0.15 + 0.05;
    seeds[k] = rnd();
  }
  return { pos, seeds };
}

function Dots({ data, material }) {
  return (
    <points frustumCulled={false} material={material}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
        <bufferAttribute attach="attributes-aSeed" args={[data.seeds, 1]} />
      </bufferGeometry>
    </points>
  );
}

/* ── Fitting the row to the canvas ───────────────────────────────
   The row is scaled, not the camera: the camera is an object the
   renderer hands back and is not ours to write to. */
function useFit() {
  const { size } = useThree();
  const s = size.width / (SPAN * ZOOM);
  const y = -size.height / (2 * ZOOM) - GROUND * s + FLOOR * (size.height / ZOOM);
  return { s, y, size };
}

/* ── One figure: lines, body glow, body dots, sparks, reflection ── */

function Pose({ index, file, x, h, depth, phase, glow, delay, dots }) {
  const body = useRef();
  const lines = useRef();
  const fill = useRef();
  const inner = useRef();
  const sparks = useRef();
  const mirror = useRef();
  const state = useRef({ round: -1, age: 0, lvl: 1, torch: 0 });
  const { viewport } = useThree();

  const [map, height, fillMap] = useLoader(THREE.TextureLoader, [
    `/sketch/${file}.png`,
    `/sketch/${file}-h.png`,
    `/sketch/${file}-fill.png`,
  ]);

  // Size the plane from the drawing's own aspect so nobody is stretched.
  const w = h * (map.image.width / map.image.height);

  const bodyDots = useMemo(
    () => scatter(fillMap.image, dots, w, h, 1234 + index * 77, (d, i) => d[i] > 200),
    [fillMap, dots, w, h, index]
  );
  const lineDots = useMemo(
    () => scatter(map.image, 180, w, h, 987 + index * 31, (d, i) => d[i + 3] > 120),
    [map, w, h, index]
  );

  const fillMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          fillMap: { value: fillMap },
          uTime: { value: 0 },
          uOn: { value: 0 },
          uLvl: { value: 1 },
          uReveal: { value: 0 },
          uDissolve: { value: 0 },
          uTorch: { value: new THREE.Vector2(-5, -5) },
          uTorchOn: { value: 0 },
          uAspect: { value: w / h },
        },
        vertexShader: PLANE_VERT,
        fragmentShader: /* glsl */ `
          uniform sampler2D fillMap;
          uniform float uTime, uOn, uLvl, uReveal, uDissolve, uTorchOn, uAspect;
          uniform vec2 uTorch;
          varying vec2 vUv;
          ${NOISE}
          void main() {
            if (uReveal < 1.0 && kFront(vUv, uReveal) < 0.0) discard;
            vec4 f = texture2D(fillMap, vUv);
            if (f.r + f.b < 0.004) discard; // nothing here: skip the smoke
            float m = f.r, deep = f.g, halo = f.b;
            float rim = m * smoothstep(0.9, 0.3, deep);
            float smoke = kFbm(vUv * vec2(3.0, 6.0) + vec2(uTime * 0.02, -uTime * 0.09));
            float core = m * smoothstep(0.35, 0.85, smoke);
            vec2 d = (vUv - uTorch) * vec2(uAspect, 1.0);
            float torch = m * exp(-dot(d, d) * 38.0) * uTorchOn;
            float burn = uDissolve > 0.001 ? smoothstep(0.0, 0.15, kBurn(vUv, uDissolve)) : 1.0;
            float a = ((rim * 0.7 + core * 0.45 + torch * 1.1) * uOn
                     + halo * 0.6 * (0.4 + 0.6 * uOn)) * uLvl * burn;
            gl_FragColor = vec4(vec3(1.0, 0.42, 0.2) * a, a);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [fillMap, w, h]
  );

  const innerMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOn: { value: 0 },
          uLvl: { value: 1 },
          uDissolve: { value: 0 },
          uTorch: { value: new THREE.Vector2(99, 99) },
          uPx: { value: viewport.dpr },
          uPhase: { value: phase },
          uColor: { value: EMBER },
        },
        vertexShader: /* glsl */ `
          attribute float aSeed;
          uniform float uTime, uOn, uLvl, uDissolve, uPx, uPhase;
          uniform vec2 uTorch;
          varying float vAlpha;
          void main() {
            vec3 p = position;
            float br = sin(uTime * 0.9 + aSeed * 6.2831);
            // the whole body breathes
            p.xy *= 1.0 + 0.014 * sin(uTime * 0.8 + uPhase);
            p.xy += vec2(sin(uTime * 0.6 + aSeed * 40.0), cos(uTime * 0.5 + aSeed * 30.0)) * 0.02;
            // and scatters from the cursor
            vec2 d = p.xy - uTorch;
            float r = length(d);
            p.xy += d / max(r, 0.001) * 0.4 * exp(-r * r * 5.0);
            // burning away into dust that lifts off
            p.y += uDissolve * (1.2 + aSeed * 3.5);
            p.x += uDissolve * (aSeed - 0.5) * 1.6;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = (1.8 + 2.4 * fract(aSeed * 9.7)) * uPx * (0.75 + 0.25 * br);
            vAlpha = (0.3 + 0.7 * fract(aSeed * 7.3)) * (0.55 + 0.45 * br) * uOn * uLvl
                   * (1.0 - smoothstep(0.7, 1.0, uDissolve)) * 1.5;
          }
        `,
        fragmentShader: DOT_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [viewport.dpr, phase]
  );

  const sparkMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOn: { value: 0 },
          uLvl: { value: 1 },
          uDissolve: { value: 0 },
          uPx: { value: viewport.dpr },
          uColor: { value: SPARK },
        },
        vertexShader: /* glsl */ `
          attribute float aSeed;
          uniform float uTime, uOn, uLvl, uDissolve, uPx;
          varying float vAlpha;
          void main() {
            float life = 2.4 + aSeed * 3.2;
            float t = mod(uTime * (1.0 + uDissolve * 1.5) + aSeed * 23.0, life) / life;
            vec3 p = position;
            p.y += t * (0.9 + aSeed * 1.6);
            p.x += sin(t * 6.0 + aSeed * 10.0) * 0.12 * t;
            p.z += 0.2;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = (2.6 + 3.0 * fract(aSeed * 5.3)) * uPx * (1.0 - t * 0.6);
            // only some lines are shedding sparks at any moment
            float on = step(0.25, fract(aSeed * 3.7 + floor(uTime / life + aSeed) * 0.37));
            vAlpha = sin(t * 3.1416) * (1.0 - t) * on * uOn * uLvl * (1.0 + uDissolve * 2.0) * 2.0;
          }
        `,
        fragmentShader: DOT_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [viewport.dpr]
  );

  const mirrorMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          map: { value: map },
          uTime: { value: 0 },
          uReveal: { value: 0 },
          uDissolve: { value: 0 },
          uOpacity: { value: 0.24 },
        },
        vertexShader: PLANE_VERT,
        fragmentShader: /* glsl */ `
          uniform sampler2D map;
          uniform float uTime, uReveal, uDissolve, uOpacity;
          varying vec2 vUv;
          ${NOISE}
          void main() {
            if (uReveal < 1.0 && kFront(vUv, uReveal) < 0.0) discard;
            if (uDissolve > 0.001 && kBurn(vUv, uDissolve) < 0.0) discard;
            float far = vUv.y; // 0 at the feet, growing away from the floor
            vec2 uv = vUv;
            uv.x += (sin(uv.y * 55.0 - uTime * 1.6) * 0.006 + sin(uv.y * 13.0 + uTime * 0.7) * 0.004) * far * 2.0;
            vec4 c = texture2D(map, uv);
            float fade = 1.0 - smoothstep(0.0, 0.5, far);
            gl_FragColor = vec4(c.rgb, c.a * uOpacity * fade);
            #include <colorspace_fragment>
          }
        `,
        transparent: true,
        depthWrite: false,
      }),
    [map]
  );

  useFrame(({ clock }, delta) => {
    if (!body.current || !mirror.current || !inner.current || !sparks.current) return;
    const t = clock.elapsedTime;
    const me = state.current;
    const sh = STAGE;
    // The reveal keeps its own clock. r3f zeroes clock.elapsedTime
    // whenever the frame loop changes (the drop to the low tier, a pause
    // offscreen), which used to play the reveal a second time.
    if (me.round !== sh.round) {
      me.round = sh.round;
      me.age = 0;
    } else me.age += Math.min(delta, 0.1);
    const local = me.age - delay;
    const reveal = clamp01(local / 1.7);
    const on = clamp01((local - 1.3) / 1.2);

    // Each figure rises and falls on its own clock.
    const y = GROUND + h / 2 + Math.sin(t * 0.42 + phase) * 0.12;
    body.current.position.y = y;
    // The nearer figures lean further toward the cursor.
    const ty = sh.ptr.nx * 0.3 * depth;
    const tx = -sh.ptr.ny * 0.16 * depth;
    body.current.rotation.y += (ty - body.current.rotation.y) * 0.05;
    body.current.rotation.x += (tx - body.current.rotation.x) * 0.05;
    mirror.current.position.y = 2 * GROUND - y;
    mirror.current.rotation.y = body.current.rotation.y;
    mirror.current.rotation.x = -body.current.rotation.x;

    // Hovered: this one flares and the others step back.
    const target = sh.hover === -1 ? 1 : sh.hover === index ? 1.6 : 0.4;
    me.lvl += (target - me.lvl) * 0.08;
    me.torch += ((sh.ptr.active ? 1 : 0) - me.torch) * 0.06;
    sh.bounds[index] = { x, w, h, y };

    const lx = sh.ptr.x - x;
    const ly = sh.ptr.y - y;
    const breathe = 0.8 + 0.3 * Math.sin(t * 0.8 + phase);

    const lm = lines.current.material;
    lm.emissiveIntensity = glow * breathe * me.lvl * (0.5 + 0.5 * on);
    if (lm.userData.shader) {
      lm.userData.shader.uniforms.uReveal.value = reveal;
      lm.userData.shader.uniforms.uDissolve.value = sh.dissolve;
    }

    const fu = fill.current.material.uniforms;
    fu.uTime.value = t;
    fu.uOn.value = on;
    fu.uLvl.value = me.lvl * breathe;
    fu.uReveal.value = reveal;
    fu.uDissolve.value = sh.dissolve;
    fu.uTorch.value.set(lx / w + 0.5, ly / h + 0.5);
    fu.uTorchOn.value = me.torch;

    const iu = materialOf(inner.current).uniforms;
    iu.uTime.value = t;
    iu.uOn.value = on;
    iu.uLvl.value = me.lvl;
    iu.uDissolve.value = sh.dissolve;
    iu.uTorch.value.set(me.torch > 0.5 ? lx : 99, me.torch > 0.5 ? ly : 99);

    const su = materialOf(sparks.current).uniforms;
    su.uTime.value = t;
    su.uOn.value = on;
    su.uLvl.value = me.lvl;
    su.uDissolve.value = sh.dissolve;

    const mu = mirror.current.material.uniforms;
    mu.uTime.value = t;
    mu.uReveal.value = reveal;
    mu.uDissolve.value = sh.dissolve;
  });

  return (
    <>
      <group ref={body} position={[x, GROUND + h / 2, 0]}>
        {/* The glow inside the body, behind the lines */}
        <mesh ref={fill} position={[0, 0, -0.05]} material={fillMat}>
          <planeGeometry args={[w, h]} />
        </mesh>
        <mesh ref={lines}>
          <planeGeometry args={[w, h, 64, 120]} />
          <meshStandardMaterial
            map={map}
            /* Set declaratively rather than by mutating the loader's
               texture, which is shared and cached between mounts. */
            map-colorSpace={THREE.SRGBColorSpace}
            displacementMap={height}
            displacementScale={0.3}
            roughness={0.55}
            metalness={0.08}
            emissive="#ffffff"
            emissiveMap={map}
            emissiveIntensity={glow}
            side={THREE.DoubleSide}
            transparent
            alphaTest={0.05}
            onBeforeCompile={compileLines}
          />
        </mesh>
        <group ref={inner}>
          <Dots data={bodyDots} material={innerMat} />
        </group>
        <group ref={sparks}>
          <Dots data={lineDots} material={sparkMat} />
        </group>
      </group>
      {/* The wet floor: a rippling copy, upside down beneath the feet */}
      <mesh ref={mirror} position={[x, GROUND - h / 2, -0.1]} scale={[1, -1, 1]} material={mirrorMat}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </>
  );
}

/* Points read their material through a group ref above; route the
   group's `.material` lookups to the points inside it. */
function materialOf(group) {
  return group.children[0].material;
}

/* ── The floor: glow and rings where the feet meet it, a lit line,
   a wet sheen, and ash glinting along it ─────────────────────────── */

const ASH = (() => {
  const n = 240;
  const pos = new Float32Array(n * 3);
  const seeds = new Float32Array(n);
  let r = 4242;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (rnd() - 0.5) * 11.5;
    pos[i * 3 + 1] = GROUND - rnd() * rnd() * 0.9 + 0.03;
    pos[i * 3 + 2] = 0.3;
    seeds[i] = rnd();
  }
  return { pos, seeds };
})();

function Floor() {
  const plane = useRef();
  const ash = useRef();
  const { viewport } = useThree();

  const floorMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOn: { value: 0 },
          uFeet: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
        },
        vertexShader: PLANE_VERT,
        fragmentShader: /* glsl */ `
          uniform float uTime, uOn;
          uniform vec3 uFeet[3];
          varying vec2 vUv;
          ${NOISE}
          void main() {
            vec2 p = (vUv - 0.5) * vec2(13.0, 2.4);
            float g = 0.0;
            for (int i = 0; i < 3; i++) {
              vec3 f = uFeet[i];
              float e = length(vec2((p.x - f.x) / max(f.y, 0.01), p.y / 0.26));
              g += exp(-e * e * 2.2) * 0.5 * f.z;
              for (int k = 0; k < 2; k++) {
                float r = fract(uTime * 0.16 + float(k) * 0.5 + float(i) * 0.31);
                g += exp(-pow((e - r * 2.2) * 9.0, 2.0)) * (1.0 - r) * 0.26 * f.z;
              }
            }
            float line = exp(-pow(p.y * 26.0, 2.0)) * (1.0 - smoothstep(3.5, 6.2, abs(p.x))) * 0.35;
            float sheen = step(p.y, 0.0) * smoothstep(-1.1, 0.0, p.y) * (1.0 - smoothstep(2.0, 6.0, abs(p.x)))
                        * 0.09 * (0.5 + 0.5 * kNoise(vec2(p.x * 3.0 + uTime * 0.2, p.y * 14.0)));
            float a = (g + line + sheen) * uOn;
            gl_FragColor = vec4(vec3(1.0, 0.42, 0.2) * a, a);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  const ashMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uPx: { value: viewport.dpr }, uColor: { value: SPARK } },
        vertexShader: /* glsl */ `
          attribute float aSeed;
          uniform float uTime, uOn, uPx;
          varying float vAlpha;
          void main() {
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = (1.2 + 1.6 * fract(aSeed * 7.1)) * uPx;
            float tw = pow(0.5 + 0.5 * sin(uTime * (0.6 + aSeed * 2.0) + aSeed * 50.0), 8.0);
            vAlpha = (tw * 0.9 + 0.07) * uOn;
          }
        `,
        fragmentShader: DOT_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [viewport.dpr]
  );

  useFrame(({ clock }) => {
    if (!plane.current || !ash.current) return;
    const t = clock.elapsedTime;
    const sh = STAGE;
    const on = clamp01((t - 1.2) / 2) * (1 - sh.dissolve * 0.7);
    const fu = plane.current.material.uniforms;
    fu.uTime.value = t;
    fu.uOn.value = on;
    sh.bounds.forEach((b, i) => {
      if (!b) return;
      const lvl = sh.hover === -1 ? 1 : sh.hover === i ? 1.7 : 0.5;
      const v = fu.uFeet.value[i];
      v.set(b.x, b.w * 0.36, v.z + (lvl - v.z) * 0.08);
    });
    const au = materialOf(ash.current).uniforms;
    au.uTime.value = t;
    au.uOn.value = on;
  });

  return (
    <>
      <mesh ref={plane} position={[0, GROUND, -0.4]} material={floorMat}>
        <planeGeometry args={[13, 2.4]} />
      </mesh>
      <group ref={ash}>
        <Dots data={ASH} material={ashMat} />
      </group>
    </>
  );
}

/* ── A click throws a burst of sparks off the figure ─────────────── */

const BURST = (() => {
  const n = 160;
  const seeds = new Float32Array(n);
  for (let i = 0; i < n; i++) seeds[i] = (i + 0.5) / n;
  return { pos: new Float32Array(n * 3), seeds };
})();

function Burst() {
  const group = useRef();
  const { viewport } = useThree();
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uT: { value: 100 },
          uOrigin: { value: new THREE.Vector2() },
          uPx: { value: viewport.dpr },
          uColor: { value: SPARK },
        },
        vertexShader: /* glsl */ `
          attribute float aSeed;
          uniform float uT, uPx;
          uniform vec2 uOrigin;
          varying float vAlpha;
          void main() {
            float ang = aSeed * 6.2831 * 7.0 + fract(aSeed * 91.7);
            float sp = 0.5 + fract(aSeed * 13.7) * 1.9;
            vec2 p = uOrigin + vec2(cos(ang), sin(ang)) * sp * (1.0 - exp(-uT * 3.5)) + vec2(0.0, uT * 0.4);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.6, 1.0);
            gl_PointSize = (2.2 + fract(aSeed * 5.1) * 2.6) * uPx * (1.0 - min(uT, 1.0) * 0.5);
            vAlpha = exp(-uT * 1.5) * step(uT, 4.0) * 1.6;
          }
        `,
        fragmentShader: DOT_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [viewport.dpr]
  );

  useFrame(({ clock }) => {
    if (!group.current) return;
    const sh = STAGE;
    const u = materialOf(group.current).uniforms;
    if (sh.burst) {
      sh.burst = false;
      sh.burstAt = clock.elapsedTime;
      u.uOrigin.value.set(sh.ptr.x, sh.ptr.y);
    }
    u.uT.value = sh.burstAt == null ? 100 : clock.elapsedTime - sh.burstAt;
  });

  return (
    <group ref={group}>
      <Dots data={BURST} material={mat} />
    </group>
  );
}

/* ── Works out, every frame, where the cursor is in the row's own
   units, which figure it is over, and how far the page has scrolled ── */
function Director({ fit, onHover }) {
  useFrame(({ pointer }) => {
    const sh = STAGE;
    const { s, y, size } = fit;
    sh.ptr.nx = pointer.x;
    sh.ptr.ny = pointer.y;
    sh.ptr.x = (pointer.x * size.width) / (2 * ZOOM) / s;
    sh.ptr.y = ((pointer.y * size.height) / (2 * ZOOM) - y) / s;

    let hover = -1;
    if (sh.ptr.active) {
      sh.bounds.forEach((b, i) => {
        if (!b) return;
        const inX = Math.abs(sh.ptr.x - b.x) < b.w * 0.42;
        const inY = Math.abs(sh.ptr.y - b.y) < b.h * 0.5;
        if (inX && inY) hover = i;
      });
    }
    if (hover !== sh.hover) {
      sh.hover = hover;
      onHover?.(hover);
    }
    if (sh.click) {
      sh.click = false;
      if (hover !== -1) sh.burst = true;
    }

    const vh = window.innerHeight || 1;
    const target = clamp01((window.scrollY - vh * 0.08) / (vh * 0.62));
    sh.dissolve += (target - sh.dissolve) * 0.12;
  });
  return null;
}

function Lineup({ onHover }) {
  const fit = useFit();
  return (
    <group scale={fit.s} position={[0, fit.y, 0]}>
      <Director fit={fit} onHover={onHover} />
      <Floor />
      {POSES.map((p, i) => (
        <Pose key={p.file} index={i} {...p} />
      ))}
      <Burst />
    </group>
  );
}

/* ── Keeps the scene smooth on slower machines ───────────────────
   Watches the real frame time for a couple of seconds. If the machine
   cannot hold about 45 fps, it drops to the low tier: native pixel
   density and 30 frames a second, which roughly quarters the work. */
function Governor({ onSlow }) {
  const stats = useRef({ t: 0, frames: 0, done: false });
  useFrame((_, delta) => {
    const st = stats.current;
    if (st.done) return;
    st.t += delta;
    if (st.t < 1.5) return; // skip start-up: textures and shaders compiling
    st.frames += 1;
    if (st.t >= 4) {
      st.done = true;
      if (st.frames / (st.t - 1.5) < 45) onSlow();
    }
  });
  return null;
}

/* In the low tier the loop is driven at 30 fps instead of every frame. */
function Throttle({ fps }) {
  const { invalidate } = useThree();
  useEffect(() => {
    const id = setInterval(() => invalidate(), 1000 / fps);
    return () => clearInterval(id);
  }, [fps, invalidate]);
  return null;
}

export default function FigureRelief({ active = true, onHover }) {
  const [slow, setSlow] = useState(false);
  // A fresh start each time the scene mounts.
  useEffect(() => {
    Object.assign(STAGE, freshStage());
  }, []);
  // Scrolled well away and back: draw the cast again.
  useEffect(() => {
    if (!active) STAGE.round += 1;
  }, [active]);

  return (
    <Canvas
      orthographic
      dpr={slow ? 1 : [1, 1.25]}
      frameloop={!active ? 'never' : slow ? 'demand' : 'always'}
      camera={{ position: [0, 0, 10], zoom: ZOOM }}
      gl={{ antialias: true, alpha: true }}
      style={{ background: 'transparent' }}
      onPointerEnter={() => {
        STAGE.ptr.active = true;
      }}
      onPointerLeave={() => {
        STAGE.ptr.active = false;
      }}
      onPointerDown={() => {
        STAGE.click = true;
      }}
    >
      <ambientLight intensity={0.75} />
      {/* A warm key from the upper left, where the page's glow sits */}
      <directionalLight position={[-4, 3, 4]} intensity={1.6} color="#ffd9c2" />
      {/* An ember fill from below, as if the floor were lit */}
      <pointLight position={[0, -3.2, 2.5]} intensity={1.4} color="#ff6b35" />
      {/* A cool rim from behind right, so the edges separate from the dark */}
      <directionalLight position={[4.5, 1.5, -2]} intensity={0.6} color="#8fa6c4" />
      {slow ? <Throttle fps={30} /> : <Governor onSlow={() => setSlow(true)} />}
      <Suspense fallback={null}>
        <Lineup onHover={onHover} />
      </Suspense>
    </Canvas>
  );
}
