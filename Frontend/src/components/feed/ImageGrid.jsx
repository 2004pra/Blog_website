import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

// Photos attached to a story. One image runs full width; two split; three or
// more pack into a grid where the first is wide. Clicking opens a lightbox.
const LAYOUT = {
  1: ['col-span-2 aspect-[16/10]'],
  2: ['aspect-square', 'aspect-square'],
  3: ['col-span-2 aspect-[16/9]', 'aspect-square', 'aspect-square'],
};

export default function ImageGrid({ images = [], alt = '' }) {
  const [open, setOpen] = useState(null);
  if (!images.length) return null;

  const spans = LAYOUT[images.length] || images.map((_, i) => (i === 0 ? 'col-span-2 aspect-[16/9]' : 'aspect-square'));

  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-1.5 overflow-hidden rounded-xl">
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            onClick={() => setOpen(i)}
            className={`group relative overflow-hidden bg-elevated ${spans[i] || 'aspect-square'}`}
            aria-label={`Open image ${i + 1}`}
          >
            <img
              src={src}
              alt={alt ? `${alt} — ${i + 1}` : ''}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </button>
        ))}
      </div>

      <AnimatePresence>
        {open !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/92 p-4"
            onClick={() => setOpen(null)}
            role="dialog"
            aria-modal="true"
          >
            <button
              type="button"
              onClick={() => setOpen(null)}
              aria-label="Close"
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-elevated text-text"
            >
              <X size={20} />
            </button>
            <motion.img
              key={open}
              initial={{ scale: 0.96 }}
              animate={{ scale: 1 }}
              src={images[open]}
              alt=""
              className="max-h-[88vh] max-w-full rounded-xl object-contain"
              onClick={(e) => e.stopPropagation()}
            />
            {images.length > 1 && (
              <div className="absolute bottom-5 flex gap-1.5">
                {images.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    aria-label={`Image ${i + 1}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpen(i);
                    }}
                    className={`h-1.5 rounded-full transition-all ${
                      i === open ? 'w-6 bg-ember' : 'w-1.5 bg-text/40'
                    }`}
                  />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
