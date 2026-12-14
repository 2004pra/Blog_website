import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { FLOOR, POSES as LAYOUT, SPAN } from './figureLayout.js';

const FigureRelief = lazy(() => import('./FigureRelief.jsx'));

/* Two ways of drawing the same row. The flat one is always in the
   markup: it is what a phone gets, what someone who has asked for less
   motion gets, and what stands in if WebGL is missing. The relief is
   lazily loaded on top of it only where it will actually pay off.

   The heights below are the same proportions the 3D scene uses, so the
   row keeps its shape whichever version is on screen. */
const POSES = [
  { file: 'pose-reach', alt: 'Figure study, reaching toward the viewer', h: '78%' },
  { file: 'pose-pair', alt: 'Two figure studies: one crouching, one standing with a bat', h: '73%' },
  { file: 'pose-arms', alt: 'Figure study, standing with arms crossed', h: '78%' },
];

/* Sparks for the flat version: plain CSS, so phones get them too. */
const SPARKS = Array.from({ length: 18 }, (_, i) => ({
  left: `${14 + ((i * 37) % 72)}%`,
  delay: `${((i * 1.37) % 6).toFixed(2)}s`,
  dur: `${(4.5 + ((i * 0.83) % 3)).toFixed(2)}s`,
  size: 2 + (i % 3),
}));

/* three plus the renderer is about 245 KB gzipped, so it is never in
   the main bundle and never loads at all unless the row is actually
   reached on a machine that will benefit: a pointer-driven screen,
   motion allowed, WebGL present. */
function wantsWebGL() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (!window.matchMedia('(min-width: 1024px) and (hover: hover)').matches) return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// No position utility of its own: the caller supplies one, and two
// position classes on one element resolve by stylesheet order, not by
// the order they are written here.
export default function FigureStage({ className = 'relative' }) {
  const host = useRef(null);
  const [live, setLive] = useState(false);
  const [visible, setVisible] = useState(true);
  const [hover, setHover] = useState(-1);

  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    const want = wantsWebGL();
    const io = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting);
        if (entry.isIntersecting && want) setLive(true);
      },
      { rootMargin: '200px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={host} className={className}>
      <div
        className={`absolute inset-x-0 top-0 bottom-[20%] flex items-end justify-center transition-opacity duration-700 ${
          live ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {POSES.map((p, i) => (
          <img
            key={p.file}
            src={`/sketch/${p.file}.png`}
            alt={p.alt}
            style={{ height: p.h, animationDelay: `${i * 2.3}s` }}
            className="drift-slow -mx-[2%] w-auto max-w-none object-contain"
          />
        ))}
        {!live &&
          SPARKS.map((s, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="ember-spark"
              style={{ left: s.left, width: s.size, height: s.size, animationDelay: s.delay, animationDuration: s.dur }}
            />
          ))}
      </div>

      {live && (
        <div className="absolute inset-0">
          <Suspense fallback={null}>
            <FigureRelief active={visible} onHover={setHover} />
          </Suspense>
        </div>
      )}

      {/* Under each figure, what it stands for; shown while it is hovered */}
      {live &&
        LAYOUT.map((p, i) => (
          <span
            key={p.file}
            aria-hidden="true"
            className={`pointer-events-none absolute -translate-x-1/2 text-[0.625rem] font-semibold uppercase tracking-[0.3em] text-accent transition-all duration-300 ${
              hover === i ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
            }`}
            style={{ left: `${(0.5 + p.x / SPAN) * 100}%`, bottom: `calc(${FLOOR * 100}% - 2.4rem)` }}
          >
            {p.label}
          </span>
        ))}
    </div>
  );
}
