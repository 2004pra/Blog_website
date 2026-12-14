import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Heart } from 'lucide-react';
import { useLikeCount, useLikeStatus, useToggleLike } from '../../api/queries.js';
import { useAuth } from '../../auth/context.js';
import { cn, compact } from '../../lib/format.js';

const PARTICLES = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);

// Heart that pops with a little burst of particles when you like a video
export default function LikeButton({ videoId, size = 'md', className = '' }) {
  const { isAuthed } = useAuth();
  const navigate = useNavigate();
  const { data: count = 0 } = useLikeCount(videoId);
  const { data: liked = false } = useLikeStatus(videoId);
  const toggle = useToggleLike(videoId);
  const [burst, setBurst] = useState(0);

  const onClick = (e) => {
    e.stopPropagation();
    if (!isAuthed) {
      navigate('/login');
      return;
    }
    if (toggle.isPending) return;
    if (!liked) setBurst((n) => n + 1);
    toggle.mutate(!liked);
  };

  const iconSize = size === 'lg' ? 22 : 18;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={liked}
      aria-label={liked ? 'Unlike' : 'Like'}
      className={cn(
        'group relative inline-flex items-center gap-1.5 rounded-full font-semibold tabular-nums transition-colors',
        size === 'lg' ? 'h-11 px-4 text-[0.9375rem]' : 'h-9 px-3 text-sm',
        liked ? 'text-love' : 'text-muted hover:text-love',
        'hover:bg-love/10',
        className
      )}
    >
      <span className="relative flex">
        <motion.span
          key={liked ? 'on' : 'off'}
          initial={{ scale: liked ? 0.4 : 1 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 600, damping: 12 }}
          className="flex"
        >
          <Heart size={iconSize} fill={liked ? 'currentColor' : 'none'} strokeWidth={liked ? 0 : 2} />
        </motion.span>
        <AnimatePresence>
          {burst > 0 && (
            <motion.span key={burst} className="pointer-events-none absolute inset-0" initial="start" animate="end" exit={{ opacity: 0 }}>
              {PARTICLES.map((angle, i) => (
                <motion.span
                  key={i}
                  className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full"
                  style={{ background: i % 2 ? '#f2436b' : '#ffc247' }}
                  variants={{
                    start: { x: '-50%', y: '-50%', scale: 1, opacity: 1 },
                    end: {
                      x: `calc(-50% + ${Math.cos(angle) * 18}px)`,
                      y: `calc(-50% + ${Math.sin(angle) * 18}px)`,
                      scale: 0,
                      opacity: 0,
                    },
                  }}
                  transition={{ duration: 0.55, ease: 'easeOut' }}
                />
              ))}
              <motion.span
                className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-love"
                variants={{ start: { scale: 0.2, opacity: 1 }, end: { scale: 1.4, opacity: 0 } }}
                transition={{ duration: 0.45 }}
              />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span>{compact(count)}</span>
    </button>
  );
}
