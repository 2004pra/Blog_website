import { cn } from '../../lib/format.js';

// Koma mark: flat tile with a smile. `withWord` adds the wordmark.
export default function Logo({ size = 32, withWord = false, className = '' }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
        <rect x="4" y="4" width="56" height="56" rx="16" fill="var(--color-accent)" />
        <path
          d="M20 35c3 6.2 7.4 9.2 12 9.2s9-3 12-9.2"
          fill="none"
          stroke="var(--color-on-accent)"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="24" cy="25" r="3.6" fill="var(--color-on-accent)" />
        <circle cx="40" cy="25" r="3.6" fill="var(--color-on-accent)" />
      </svg>
      {withWord && (
        <span className="font-display text-[1.6rem] leading-none tracking-[-0.01em]">koma</span>
      )}
    </span>
  );
}
