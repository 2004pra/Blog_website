import { useEffect, useMemo, useRef, useState } from 'react';

/* ═══════════════════════════════════════════════════════════════
   The fuse. A thin line runs down the left of the chapters; as the
   page scrolls, a fireball burns along it and leaves it glowing behind.
   The fireball sits 55% down the screen, which is the same band the
   chapters catch fire in, so each one ignites as the flame reaches it.
   ═══════════════════════════════════════════════════════════════ */

const fuseX = (y) => 14 + Math.sin(y / 170) * 7;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

const TRAIL = Array.from({ length: 6 }, (_, i) => ({
  dx: `${((i * 37) % 30) - 15}px`,
  delay: `${(i * 0.17).toFixed(2)}s`,
}));

export default function Fuse({ children, className = '' }) {
  const box = useRef(null);
  const lit = useRef(null);
  const ball = useRef(null);
  const [h, setH] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el || !h) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      if (!lit.current || !ball.current) return;
      const r = el.getBoundingClientRect();
      const p = clamp01((window.innerHeight * 0.55 - r.top) / r.height);
      const y = p * h;
      lit.current.style.strokeDashoffset = String(1 - p);
      ball.current.style.transform = `translate(${fuseX(y)}px, ${y}px)`;
      ball.current.style.opacity = p > 0.002 && p < 0.998 ? '1' : '0';
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => {
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      cancelAnimationFrame(raf);
    };
  }, [h]);

  const d = useMemo(() => {
    if (!h) return '';
    let s = `M ${fuseX(0).toFixed(1)} 0`;
    for (let y = 16; y <= h; y += 16) s += ` L ${fuseX(y).toFixed(1)} ${y}`;
    return s;
  }, [h]);

  return (
    <div ref={box} className={`relative ${className}`}>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 overflow-visible"
        width="40"
        height={h}
      >
        {/* The unburnt fuse */}
        <path d={d} fill="none" stroke="#ff6b35" strokeOpacity="0.2" strokeWidth="1.5" strokeDasharray="2 6" />
        {/* What the flame has already passed along: a wide faint stroke
            for the glow and a thin hot one on top. No CSS filter, which
            would repaint the whole page-tall line on every scroll. */}
        <g ref={lit} style={{ strokeDashoffset: 1 }}>
          <path d={d} pathLength="1" fill="none" stroke="#ff6b35" strokeOpacity="0.25" strokeWidth="7" strokeDasharray="1 1" />
          <path d={d} pathLength="1" fill="none" stroke="#ff8a52" strokeWidth="2" strokeDasharray="1 1" />
        </g>
      </svg>
      <div ref={ball} aria-hidden="true" className="fireball" style={{ opacity: 0 }}>
        {TRAIL.map((t, i) => (
          <span key={i} className="fire-trail" style={{ '--dx': t.dx, animationDelay: t.delay }} />
        ))}
      </div>
      {children}
    </div>
  );
}
