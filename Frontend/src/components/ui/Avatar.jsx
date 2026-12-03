import { useState } from 'react';
import { cn, paletteFor } from '../../lib/format.js';

// Round avatar. Shows the photo when there is one, otherwise the first letter on a gradient.
// `ring` draws the Instagram-style gradient ring (used for creators with fresh videos).
export default function Avatar({ name = '', src = '', size = 40, ring = false, className = '' }) {
  const [failedSrc, setFailedSrc] = useState('');
  const [from, to] = paletteFor(name);
  const showImage = Boolean(src) && failedSrc !== src;

  const face = (
    <span
      className={cn(
        'flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-display font-semibold text-white',
        !ring && className
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.42),
        background: showImage ? 'var(--c-elevated)' : `linear-gradient(135deg, ${from}, ${to})`,
      }}
      title={name}
    >
      {showImage ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        (name.trim().charAt(0) || '?').toUpperCase()
      )}
    </span>
  );

  if (!ring) return face;

  return (
    <span className={cn('ring-gradient inline-flex shrink-0 rounded-full p-[2.5px]', className)}>
      <span className="rounded-full bg-bg p-[2px]">{face}</span>
    </span>
  );
}
