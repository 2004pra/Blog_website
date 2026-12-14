import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ChapterStrip } from './Chapter.jsx';
import { useIgnite } from './useIgnite.js';

/* ═══════════════════════════════════════════════════════════════
   Aakhri panel tumhara. A manga page that has not been drawn yet:
   three empty frames with nothing but speed lines waiting in them,
   and a last one with a dashed border. That one is the reader's.
   When the fuse reaches it, the lines rush in and it bursts.
   ═══════════════════════════════════════════════════════════════ */

// Speed lines for an empty frame, rushing toward a point in it
function speedLines(seed, cx, cy) {
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 26 }, () => {
    const a = rnd() * Math.PI * 2;
    const r0 = 18 + rnd() * 22;
    const r1 = 90 + rnd() * 80;
    return {
      x1: cx + Math.cos(a) * r0,
      y1: cy + Math.sin(a) * r0,
      x2: cx + Math.cos(a) * r1,
      y2: cy + Math.sin(a) * r1,
      w: 0.4 + rnd() * 1.2,
    };
  });
}

const FRAMES = [
  { seed: 11, lines: speedLines(11, 50, 60) },
  { seed: 23, lines: speedLines(23, 62, 48) },
  { seed: 37, lines: speedLines(37, 44, 56) },
];

const BURST = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2;
  const r = 90 + ((i * 53) % 120);
  return {
    dx: `${Math.round(Math.cos(a) * r)}px`,
    dy: `${Math.round(Math.sin(a) * r * 0.8)}px`,
    delay: `${((i % 5) * 0.04).toFixed(2)}s`,
  };
});

export default function LastPanel() {
  const [ref, lit] = useIgnite();

  return (
    <section ref={ref} className="relative py-16 sm:py-24">
      <ChapterStrip n="05" label="Your turn" lit={lit} />

      <h2 className="mt-12 max-w-[14ch] font-display text-[clamp(2.6rem,5vw,4.5rem)] leading-[1] tracking-[-0.02em] text-[#f3e9df]">
        The last panel is <span className="text-accent">yours.</span>
      </h2>
      <p className="mt-5 text-[1rem] leading-[1.6] text-soft">Sign in with Google. Ten seconds, no forms.</p>

      <div className="mt-12 grid -rotate-1 grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-[1fr_1.3fr_1fr_1.6fr]">
        {FRAMES.map((f, i) => (
          <div
            key={f.seed}
            aria-hidden="true"
            className="relative h-[9.375rem] overflow-hidden border border-accent/20 sm:h-[21.25rem]"
          >
            <svg viewBox="0 0 100 120" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
              <g
                stroke="#ff7a45"
                strokeLinecap="round"
                className="transition-opacity duration-1000"
                style={{ opacity: lit ? 0.45 : 0.08, transitionDelay: `${i * 0.25}s` }}
              >
                {f.lines.map((l, k) => (
                  <line
                    key={k}
                    x1={l.x1}
                    y1={l.y1}
                    x2={l.x2}
                    y2={l.y2}
                    strokeWidth={l.w}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </g>
            </svg>
          </div>
        ))}

        {/* The empty one, and it is the reader's */}
        <div className="relative col-span-3 flex h-[16.25rem] flex-col items-center justify-center border-2 border-dashed border-accent/70 px-6 text-center sm:h-[21.25rem] lg:col-span-1">
          {lit &&
            BURST.map((b, i) => (
              <span
                key={i}
                aria-hidden="true"
                className="burst-spark left-1/2 top-1/2"
                style={{ '--dx': b.dx, '--dy': b.dy, animationDelay: b.delay }}
              />
            ))}
          <p className="font-display text-[clamp(1.5rem,2.2vw,2rem)] italic leading-tight text-[#f3e9df]">
            Aakhri panel tumhara.<span className="caret-blink text-accent">|</span>
          </p>
          <Link
            to="/signup"
            className="group mt-7 inline-flex h-12 items-center gap-2.5 rounded-full bg-accent px-7 text-[0.9375rem] font-medium text-on-accent shadow-[0_12px_40px_-0.75rem_var(--c-glow)] transition-colors duration-200 hover:bg-accent-hi"
          >
            Draw your first panel
            <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
