// Small shared building blocks: tags, empty states, reveal-on-scroll, page wrapper.
import { motion } from 'motion/react';
import { cn } from '../../lib/format.js';
import { touchScreen } from '../../lib/pointer.js';

const TAG_STYLES = {
  VIDEO: 'bg-ember/15 text-peach border-ember/30',
  'MOST VIEWED': 'bg-amber/15 text-amber border-amber/30',
  STORY: 'bg-love/12 text-love border-love/25',
  NEW: 'bg-online/12 text-online border-online/25',
};

// Content category chip. Reads like a hashtag, stays out of the way.
export function Tag({ children, className = '' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-[0.1875rem] text-[0.6875rem] font-semibold tracking-wide',
        TAG_STYLES[children] || 'border-line-strong bg-elevated text-muted',
        className
      )}
    >
      #{String(children).toLowerCase().replace(/ /g, '')}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, body, action, className = '' }) {
  return (
    <div className={cn('panel flex flex-col items-center px-6 py-14 text-center', className)}>
      {Icon && (
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-elevated text-subtle">
          <Icon size={22} />
        </span>
      )}
      <h3 className="text-[1.125rem]">{title}</h3>
      {body && <p className="mt-1.5 max-w-sm text-[0.875rem] leading-relaxed text-muted">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

// Pops in with a little overshoot, the way drawn things should arrive.
export function Reveal({ children, delay = 0, y = 14, className = '', as = 'div' }) {
  const Component = motion[as] || motion.div;
  return (
    <Component
      className={className}
      initial={touchScreen ? false : { opacity: 0, y, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay, ease: [0.34, 1.56, 0.64, 1] }}
    >
      {children}
    </Component>
  );
}

const PAGE_WIDTHS = { narrow: 'max-w-[42.5rem]', medium: 'max-w-[51.25rem]', wide: 'max-w-[77.5rem]' };

// `wide` pages (video grids) get more room.
export function Page({ children, className = '', wide = false, size = 'narrow' }) {
  return (
    <motion.div
      className={cn('mx-auto w-full px-4 sm:px-6', PAGE_WIDTHS[wide ? 'wide' : size], className)}
      initial={touchScreen ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      {children}
    </motion.div>
  );
}

// Note shown when the first load is slow (free Render instances sleep when idle)
export function WakeNote() {
  return (
    <div
      className="mb-4 rounded-xl border border-ember/25 bg-ember/10 px-3.5 py-2.5 text-[0.8125rem] text-peach"
      role="status"
    >
      Waking the server up — the first load can take a minute.
    </div>
  );
}
