import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/* A book you turn the pages of.

   `count` faces are drawn by `renderFace(i)`, each filling one page box of
   `pageW` × `pageH`. Face 0 is usually the cover.

   Two pages side by side (`spread`): like a real book, the closed cover sits
   alone on the right, then each spread shows faces (2k-1, 2k). Turning
   lifts the right page and lays it on the left — the leaf has the current
   right face on its front and the next left face on its back.
   One page (`spread` off, phones): the page swings away to show the next.

   `rtl` mirrors the whole book (manga order) and un-mirrors each page, so
   the same code turns pages leftwards. */

const EASE = [0.645, 0.045, 0.355, 1];
const interactive = (el) => el instanceof Element && el.closest('a,button,input,textarea,select,label');

export default function Book({ count, renderFace, pageW, pageH, spread = true, rtl = false, start = 0, onPosition }) {
  const reduce = useReducedMotion();
  const last = spread ? Math.floor(count / 2) : count - 1;
  const [pos, setPos] = useState(() => Math.min(start, Math.max(0, last)));
  const [flip, setFlip] = useState(null); // { dir, id }
  const at = Math.min(pos, Math.max(0, last));
  const swipe = useRef(null);

  const go = useCallback(
    (dir) => {
      if (flip) return;
      if (dir === 'next' && at >= last) return;
      if (dir === 'prev' && at <= 0) return;
      if (reduce) {
        setPos(at + (dir === 'next' ? 1 : -1));
        return;
      }
      setFlip({ dir, id: Date.now() });
    },
    [flip, at, last, reduce]
  );

  const done = () => {
    setPos(at + (flip.dir === 'next' ? 1 : -1));
    setFlip(null);
  };

  useEffect(() => {
    onPosition?.(at, last);
  }, [at, last, onPosition]);

  useEffect(() => {
    const onKey = (e) => {
      if (interactive(e.target) || e.metaKey || e.ctrlKey) return;
      const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
      const back = rtl ? 'ArrowRight' : 'ArrowLeft';
      if (e.key === forward || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        go('next');
      } else if (e.key === back || e.key === 'PageUp') {
        e.preventDefault();
        go('prev');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, rtl]);

  const face = (i, key) => (
    <div key={key} className="absolute inset-0 overflow-hidden" style={rtl ? { transform: 'scaleX(-1)' } : undefined}>
      {i >= 0 && i < count ? renderFace(i) : null}
    </div>
  );

  // What lies still under the turning leaf, and what the leaf shows.
  let left;
  let right;
  let leaf = null;
  if (spread) {
    left = 2 * at - 1;
    right = 2 * at;
    if (flip?.dir === 'next') {
      right = 2 * at + 2;
      leaf = { x: pageW, origin: 'left center', from: 0, to: -180, front: 2 * at, back: 2 * at + 1 };
    } else if (flip?.dir === 'prev') {
      left = 2 * at - 3;
      leaf = { x: 0, origin: 'right center', from: 0, to: 180, front: 2 * at - 1, back: 2 * at - 2 };
    }
  } else {
    right = at;
    if (flip?.dir === 'next') {
      right = at + 1;
      leaf = { x: 0, origin: 'left center', from: 0, to: -180, front: at, back: -1 };
    } else if (flip?.dir === 'prev') {
      leaf = { x: 0, origin: 'left center', from: -180, to: 0, front: at - 1, back: -1 };
    }
  }

  const slot = (i, x, key) =>
    i >= 0 && i < count ? (
      <div key={key} className="book-page absolute top-0" style={{ left: x, width: pageW, height: pageH }}>
        {face(i, 'f')}
      </div>
    ) : null;

  const onClickPage = (e, side) => {
    if (interactive(e.target)) return;
    go(side);
  };

  const width = spread ? pageW * 2 : pageW;

  return (
    <div className="flex flex-col items-center">
      <div
        className="relative select-none"
        style={{ width, height: pageH, perspective: 2400, transform: rtl ? 'scaleX(-1)' : undefined }}
        onPointerDown={(e) => {
          swipe.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const s = swipe.current;
          swipe.current = null;
          if (!s || e.pointerType === 'mouse') return;
          const dx = e.clientX - s.x;
          if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(e.clientY - s.y)) return;
          go((rtl ? dx > 0 : dx < 0) ? 'next' : 'prev');
        }}
      >
        {spread ? (
          <>
            <div className="absolute inset-y-0 left-0" style={{ width: pageW }} onClick={(e) => onClickPage(e, 'prev')}>
              {slot(left, 0, 'l')}
            </div>
            <div className="absolute inset-y-0" style={{ left: pageW, width: pageW }} onClick={(e) => onClickPage(e, 'next')}>
              {slot(right, 0, 'r')}
            </div>
            {/* the spine */}
            {left >= 0 && right < count && <div className="pointer-events-none absolute inset-y-0 z-[1] w-px bg-black/25" style={{ left: pageW }} />}
          </>
        ) : (
          <div
            className="absolute inset-0"
            onClick={(e) => {
              if (interactive(e.target)) return;
              const box = e.currentTarget.getBoundingClientRect();
              const x = rtl ? box.right - e.clientX : e.clientX - box.left;
              go(x > box.width * 0.35 ? 'next' : 'prev');
            }}
          >
            {slot(right, 0, 'r')}
          </div>
        )}

        {leaf && (
          <motion.div
            key={flip.id}
            className="pointer-events-none absolute top-0 z-10"
            style={{ left: leaf.x, width: pageW, height: pageH, transformStyle: 'preserve-3d', transformOrigin: leaf.origin }}
            initial={{ rotateY: leaf.from }}
            animate={{ rotateY: leaf.to }}
            transition={{ duration: 0.8, ease: EASE }}
            onAnimationComplete={done}
          >
            <div className="book-page absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
              {face(leaf.front, 'front')}
            </div>
            <div className="book-page absolute inset-0" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
              {face(leaf.back, 'back')}
            </div>
          </motion.div>
        )}
      </div>

      {/* In manga order the left arrow goes forward. */}
      <div className="mt-4 flex items-center gap-3 text-[0.8125rem] text-muted">
        <button
          type="button"
          onClick={() => go(rtl ? 'next' : 'prev')}
          disabled={rtl ? at >= last : at <= 0}
          aria-label={rtl ? 'Next page' : 'Previous page'}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line hover:bg-hover disabled:opacity-30"
        >
          <ChevronLeft size={18} />
        </button>
        <span className="min-w-[6rem] text-center tabular-nums">
          {at + 1} / {last + 1}
        </span>
        <button
          type="button"
          onClick={() => go(rtl ? 'prev' : 'next')}
          disabled={rtl ? at <= 0 : at >= last}
          aria-label={rtl ? 'Previous page' : 'Next page'}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line hover:bg-hover disabled:opacity-30"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
