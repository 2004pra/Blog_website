import { useEffect, useRef } from 'react';

/* What stands behind the line-up: a few tilted comic panels (koma is
   the word for one), a huge faint コマ, and manga speed lines that come
   up when the cursor moves fast. All of it faint; none of it on top of
   the figures. Wide screens only. */

// Speed lines radiate from the middle of the group (viewBox units).
const CX = 1010;
const CY = 430;
const LINES = (() => {
  let r = 77;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 90 }, () => {
    const a = rnd() * Math.PI * 2;
    const r0 = 430 + rnd() * 160;
    const r1 = r0 + 260 + rnd() * 700;
    return {
      x1: CX + Math.cos(a) * r0,
      y1: CY + Math.sin(a) * r0 * 0.75,
      x2: CX + Math.cos(a) * r1,
      y2: CY + Math.sin(a) * r1 * 0.75,
      w: 0.5 + rnd() * 2.2,
    };
  });
})();

export default function HeroBackdrop() {
  const speed = useRef(null);

  useEffect(() => {
    const el = speed.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let last = null;
    let level = 0;
    let raf = 0;
    const decay = () => {
      level *= 0.9;
      el.style.setProperty('--speed', level.toFixed(3));
      raf = level > 0.01 ? requestAnimationFrame(decay) : 0;
    };
    const move = (e) => {
      const now = performance.now();
      if (last) {
        const dt = Math.max(now - last.t, 1);
        const v = Math.hypot(e.clientX - last.x, e.clientY - last.y) / dt; // px per ms
        level = Math.min(1, Math.max(level, (v - 0.4) / 2.5));
      }
      last = { x: e.clientX, y: e.clientY, t: now };
      if (!raf) raf = requestAnimationFrame(decay);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
      {/* A shaft of light falling on the group. Static, so it costs
          nothing after the first paint. */}
      <div
        className="absolute left-[60%] top-[-10%] h-[110%] w-[22rem] -translate-x-1/2 opacity-60 blur-2xl"
        style={{
          clipPath: 'polygon(42% 0, 58% 0, 100% 100%, 0 100%)',
          background: 'linear-gradient(to bottom, rgba(255,107,53,0.22), rgba(255,107,53,0.04) 75%, transparent)',
        }}
      />

      {/* The giant コマ, low on the right */}
      <span
        className="absolute bottom-[8%] right-[-2%] select-none leading-none text-white/[0.03]"
        style={{ fontSize: '30vw', fontFamily: '"Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", serif' }}
      >
        コマ
      </span>

      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        {/* A comic page laid out behind the group, tilted */}
        <g fill="none" stroke="#ff6b35" strokeOpacity="0.11" strokeWidth="1.2">
          <g transform="rotate(-4 1050 430)">
            <rect x="560" y="70" width="980" height="680" />
            <line x1="1170" y1="70" x2="1130" y2="750" />
            <line x1="560" y1="300" x2="1150" y2="300" />
          </g>
          <g transform="rotate(3 1300 160)" strokeOpacity="0.07">
            <rect x="1160" y="20" width="420" height="250" />
          </g>
          <g transform="rotate(-9 760 760)" strokeOpacity="0.07">
            <rect x="600" y="640" width="360" height="220" />
          </g>
        </g>
      </svg>

      {/* Speed lines, faint at rest and loud when the cursor is fast. Their
          own layer, so changing their opacity repaints nothing else. */}
      <svg
        ref={speed}
        className="speed-lines absolute inset-0 h-full w-full"
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <g stroke="#ff8352" strokeLinecap="round">
          {LINES.map((l, i) => (
            <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} strokeWidth={l.w} />
          ))}
        </g>
      </svg>
    </div>
  );
}
