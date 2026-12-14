import { useEffect, useRef } from 'react';
import { SketchFigure } from './Chapter.jsx';
import { useIgnite } from './useIgnite.js';

/* One paragraph, nothing else. The words catch fire one by one as the
   page scrolls: --p is how far through the section the reader is, and
   each word lights when --p passes its own place in the sentence. The
   last sentence burns ember. */

const LINES = [
  ['Koma', 'means', 'one', 'panel', 'of', 'a', 'comic.'],
  ['Every', 'post', 'is', 'a', 'panel.'],
  ['Nobody', 'decides', 'who', 'sees', 'yours.'],
  ['You', 'post.', 'Your', 'people', 'see', 'it.', "That's", 'it.'],
]
const HOT = 3; // the line that burns ember
// Where each line starts in the sentence as a whole
const STARTS = LINES.map((_, li) => LINES.slice(0, li).flat().length);
const TOTAL = LINES.flat().length;

export default function Manifesto() {
  const ref = useRef(null);
  const [figure, lit] = useIgnite();

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.2)));
      el.style.setProperty('--p', p.toFixed(4));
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
  }, []);

  return (
    <section
      id="manifesto"
      className="mx-auto grid w-[min(73.75rem,100%)] scroll-mt-10 items-center gap-10 px-5 py-24 sm:py-36 lg:grid-cols-[1.25fr_1fr]"
    >
      <p
        ref={ref}
        className="max-w-[26ch] font-display text-[clamp(1.9rem,4vw,3.6rem)] leading-[1.16] tracking-[-0.015em]"
        style={{ '--n': TOTAL }}
      >
        {LINES.map((words, li) => (
          <span key={li} className={li > 0 ? 'mt-[0.35em] block' : 'block'}>
            {words.map((w, wi) => {
              const idx = STARTS[li] + wi;
              return (
                <span key={idx} className={li === HOT ? 'burn-word is-hot' : 'burn-word'} style={{ '--i': idx }}>
                  {w}{' '}
                </span>
              );
            })}
          </span>
        ))}
      </p>
      {/* Sitting still, sword across the back: the calm before the story */}
      <div ref={figure}>
        <SketchFigure
          file="pose-sit"
          alt="Figure study, sitting cross-legged with a sword across the back"
          lit={lit}
          height="h-[17.5rem] sm:h-[25rem]"
        />
      </div>
    </section>
  );
}
