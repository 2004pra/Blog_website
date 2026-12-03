import { useId } from 'react';
import { cn } from '../../lib/format.js';

// Koma mark: gradient tile with a smile. `withWord` adds the wordmark.
export default function Logo({ size = 32, withWord = false, className = '' }) {
  const gradientId = `koma-${useId().replace(/:/g, '')}`;
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3b8cff" />
            <stop offset="100%" stopColor="#9b6bff" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="18" fill={`url(#${gradientId})`} />
        <path
          d="M20 35c3 6.2 7.4 9.2 12 9.2s9-3 12-9.2"
          fill="none"
          stroke="#fff"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="24" cy="25" r="3.6" fill="#fff" />
        <circle cx="40" cy="25" r="3.6" fill="#fff" />
      </svg>
      {withWord && (
        <span className="font-display text-[1.45rem] font-bold leading-none tracking-tight">koma</span>
      )}
    </span>
  );
}
