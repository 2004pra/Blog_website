import { useEffect, useRef } from 'react';

/* Embers trailing the cursor across the landing page. One fixed 2D
   canvas that ignores the mouse; it only animates while there are
   embers alive, so a still cursor costs nothing. Mouse screens only,
   and never for someone who has asked for less motion. */
export default function EmberCursor() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const g = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parts = [];
    let raf = 0;
    let last = 0;

    const size = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
    };
    size();

    const tick = (now) => {
      const dt = Math.min((now - (last || now)) / 1000, 0.05);
      last = now;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, window.innerWidth, window.innerHeight);
      g.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) {
          parts.splice(i, 1);
          continue;
        }
        p.vy -= 40 * dt; // embers rise
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const k = p.life / p.max;
        // A soft halo and a hot core: two plain circles, no shadowBlur,
        // which is the slow path in 2D canvas.
        const r = p.r * (0.4 + 0.6 * k);
        g.fillStyle = `rgba(255, 107, 53, ${0.18 * k})`;
        g.beginPath();
        g.arc(p.x, p.y, r * 3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = `rgba(255, ${Math.round(110 + 60 * k)}, ${Math.round(60 + 40 * k)}, ${k})`;
        g.beginPath();
        g.arc(p.x, p.y, r, 0, Math.PI * 2);
        g.fill();
      }
      raf = parts.length ? requestAnimationFrame(tick) : 0;
      if (!raf) {
        last = 0;
        g.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };

    const move = (e) => {
      if (parts.length > 80) return;
      for (let n = 0; n < 2; n++) {
        const max = 0.5 + Math.random() * 0.6;
        parts.push({
          x: e.clientX + (Math.random() - 0.5) * 6,
          y: e.clientY + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 40,
          vy: -10 - Math.random() * 30,
          r: 1 + Math.random() * 1.8,
          life: max,
          max,
        });
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('resize', size);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('resize', size);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] h-full w-full" />;
}
