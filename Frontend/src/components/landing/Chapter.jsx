import { useState } from 'react';
import { useIgnite } from './useIgnite.js';

/* ═══════════════════════════════════════════════════════════════
   The chapters below the hero. Each one is dark until the fuse's
   fireball reaches it, then it catches: the strip's line burns across,
   the drawing draws itself in from the feet up, glows, and starts
   shedding sparks.
   ═══════════════════════════════════════════════════════════════ */

/* "02 — Create ————" with the line burning across once lit */
export function ChapterStrip({ n, label, lit }) {
  return (
    <div className="flex items-center gap-5 text-[0.625rem] font-semibold uppercase tracking-[0.24em]">
      <span className={`shrink-0 transition-colors duration-700 ${lit ? 'text-accent' : 'text-subtle'}`}>
        {n} — {label}
      </span>
      <span className="relative h-px flex-1 bg-line">
        <span
          className="absolute inset-y-0 left-0 bg-accent shadow-[0_0_8px_rgba(255,107,53,0.8)] transition-[width] duration-[1600ms] ease-out"
          style={{ width: lit ? '100%' : '0%' }}
        />
      </span>
    </div>
  );
}

const SPARKS = Array.from({ length: 9 }, (_, i) => ({
  left: `${10 + ((i * 41) % 80)}%`,
  delay: `${((i * 0.97) % 4).toFixed(2)}s`,
  dur: `${(3.6 + ((i * 0.71) % 2.4)).toFixed(2)}s`,
  size: 2 + (i % 3),
}));

/* One drawing, standing on a wet floor. Nothing is ever drawn on top
   of it. */
export function SketchFigure({ file, alt, lit: near, height = 'h-[18.75rem] sm:h-[27.5rem]' }) {
  // Generating before the drawing has arrived would play to nothing.
  const [loaded, setLoaded] = useState(false);
  const lit = near && loaded;
  return (
    <div className="relative flex justify-center pb-16">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 left-1/2 h-12 w-[70%] -translate-x-1/2 rounded-full bg-accent/30 blur-2xl transition-opacity duration-[1500ms]"
        style={{ opacity: lit ? 1 : 0 }}
      />
      {/* Generates like the hero: the lines build up from the feet with a
          hot edge running ahead of them, then glow and flicker. */}
      <div className={`sketch-gen relative ${height} w-fit ${lit ? 'is-lit' : ''}`}>
        <img
          src={`/sketch/${file}.png`}
          alt={alt}
          onLoad={() => setLoaded(true)}
          className="gen-base h-full w-auto max-w-none"
        />
        <img
          src={`/sketch/${file}.png`}
          alt=""
          aria-hidden="true"
          className="gen-hot pointer-events-none absolute inset-0 h-full w-auto max-w-none"
        />
        <img
          src={`/sketch/${file}.png`}
          alt=""
          aria-hidden="true"
          className="gen-reflect sketch-reflection pointer-events-none absolute left-0 top-full h-full w-auto max-w-none"
        />
        {lit &&
          SPARKS.map((s, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="ember-spark"
              style={{
                left: s.left,
                width: s.size,
                height: s.size,
                animationDelay: `calc(${s.delay} + 2.2s)`,
                animationDuration: s.dur,
              }}
            />
          ))}
      </div>
    </div>
  );
}

/* A chapter: the strip, then the drawing on one side and the words on
   the other. */
export function Chapter({ n, label, file, alt, side = 'left', title, children }) {
  const [ref, lit] = useIgnite();
  return (
    <section ref={ref} className="relative py-16 sm:py-24">
      <ChapterStrip n={n} label={label} lit={lit} />
      <div className="mt-12 grid items-center gap-6 lg:grid-cols-2 lg:gap-16">
        <div className={side === 'right' ? 'lg:order-2' : ''}>
          <SketchFigure file={file} alt={alt} lit={lit} />
        </div>
        <div>
          <h2 className="font-display text-[clamp(2.6rem,5vw,4.5rem)] leading-[1] tracking-[-0.02em] text-[#f3e9df]">
            {title}
          </h2>
          {children}
        </div>
      </div>
    </section>
  );
}
