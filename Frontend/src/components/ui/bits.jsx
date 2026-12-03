// Small shared building blocks: tags, empty states, reveal-on-scroll, page wrapper.
import { motion } from 'motion/react';
import { cn } from '../../lib/format.js';

const TAG_STYLES = {
  VIDEO: 'bg-brand/15 text-[#8cbcff]',
  'MOST VIEWED': 'bg-sun/15 text-sun',
  STORY: 'bg-violet/15 text-[#c3a8ff]',
  NEW: 'bg-mint/15 text-mint',
};

export function Tag({ children, className = '' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider',
        TAG_STYLES[children] || 'bg-elevated text-muted',
        className
      )}
    >
      # {children}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, body, action, className = '' }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-3xl border border-dashed border-line-strong px-6 py-14 text-center',
        className
      )}
    >
      {Icon && (
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-elevated text-muted">
          <Icon size={26} />
        </span>
      )}
      <h3 className="text-lg font-semibold">{title}</h3>
      {body && <p className="mt-1.5 max-w-sm text-[15px] text-muted">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

// Fades + lifts children into view as you scroll to them
export function Reveal({ children, delay = 0, y = 24, className = '', as = 'div' }) {
  const Component = motion[as] || motion.div;
  return (
    <Component
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Component>
  );
}

const PAGE_WIDTHS = { narrow: 'max-w-[720px]', medium: 'max-w-[880px]', wide: 'max-w-[1400px]' };

// Every page enters with a soft rise. `wide` pages (video grids) get more room.
export function Page({ children, className = '', wide = false, size = 'narrow' }) {
  return (
    <motion.div
      className={cn('mx-auto w-full px-4 sm:px-6', PAGE_WIDTHS[wide ? 'wide' : size], className)}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

// Note shown when the first load is slow (free Render instances sleep when idle)
export function WakeNote() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-4 flex items-center gap-3 rounded-2xl border border-brand/25 bg-brand/10 px-4 py-3 text-sm text-[#bcd8ff]"
      role="status"
    >
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand" />
      </span>
      Waking up the server — the first load can take up to a minute.
    </motion.div>
  );
}
