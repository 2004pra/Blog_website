import { useState } from 'react';
import { cn, paletteFor } from '../../lib/format.js';
import { cropStyle, parseCrop } from '../../lib/crop.js';

// Round avatar. Shows the photo when there is one, otherwise the first letter on a flat colour.
// `ring` draws a thin accent ring (used for creators with fresh videos).
export default function Avatar({ name = '', src = '', size = 40, ring = false, className = '' }) {
  const [failedSrc, setFailedSrc] = useState('');
  const [from] = paletteFor(name);
  const showImage = Boolean(src) && failedSrc !== src;
  // GIF photos keep their crop in the URL (lib/crop.js).
  const { src: clean, crop } = parseCrop(src || '');

  const face = (
    <span
      className={cn(
        'relative flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-sans font-medium text-white',
        !ring && className
      )}
      style={{
        // rem, so avatars scale with the rest of the page (see html in index.css)
        width: `${size / 16}rem`,
        height: `${size / 16}rem`,
        fontSize: `${(size * 0.42) / 16}rem`,
        background: showImage ? 'var(--c-elevated)' : from,
      }}
      title={name}
    >
      {showImage ? (
        <img
          src={clean}
          alt={name}
          loading="lazy"
          className={crop ? undefined : 'h-full w-full object-cover'}
          style={crop ? cropStyle(crop) : undefined}
          onError={() => setFailedSrc(src)}
        />
      ) : (
        (name.trim().charAt(0) || '?').toUpperCase()
      )}
    </span>
  );

  if (!ring) return face;

  return (
    <span className={cn('inline-flex shrink-0 rounded-full bg-ember p-[0.0938rem]', className)}>
      <span className="rounded-full bg-bg p-[0.125rem]">{face}</span>
    </span>
  );
}
