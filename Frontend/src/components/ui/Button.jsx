import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/format.js';

const VARIANTS = {
  primary:
    'bg-ember text-white shadow-[0_6px_20px_-0.5rem_var(--c-glow)] hover:bg-ember-hi hover:shadow-[0_8px_26px_-0.5rem_var(--c-glow)]',
  secondary: 'bg-elevated text-text border border-line-strong hover:bg-hover',
  outline: 'border border-line-strong text-soft hover:border-ember/60 hover:text-text',
  ghost: 'text-soft hover:bg-hover hover:text-text',
  inverse: 'bg-text text-bg hover:opacity-90',
  danger: 'bg-love/12 text-love border border-love/30 hover:bg-love hover:text-white',
};
// `gradient` was an alias for the old blue→pink button; keep the prop working.
VARIANTS.gradient = VARIANTS.primary;

const SIZES = {
  sm: 'h-9 px-3.5 text-[0.8125rem] gap-1.5 rounded-[0.6875rem]',
  md: 'h-11 px-5 text-sm gap-2 rounded-[0.8125rem]',
  lg: 'h-12 px-6 text-[0.9375rem] gap-2 rounded-[0.875rem]',
  icon: 'h-10 w-10 rounded-[0.75rem]',
  'icon-sm': 'h-9 w-9 rounded-[0.625rem]',
};

// <Button variant="primary" size="md" to="/signup" loading>…</Button>
// Pass `to` for an internal link or `href` for an external one.
const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', className, loading = false, children, to, href, ...props },
  ref
) {
  const classes = cn(
    'relative inline-flex select-none items-center justify-center whitespace-nowrap font-semibold',
    'transition-all duration-200 ease-[var(--ease-out-soft)] active:scale-[0.97]',
    'disabled:opacity-50 disabled:active:scale-100',
    VARIANTS[variant],
    SIZES[size],
    className
  );

  const content = (
    <>
      {loading && <Loader2 className="absolute animate-spin" size={18} aria-hidden="true" />}
      <span className={cn('inline-flex items-center gap-[inherit]', loading && 'invisible')}>
        {children}
      </span>
    </>
  );

  if (to) {
    return (
      <Link ref={ref} to={to} className={classes} {...props}>
        {content}
      </Link>
    );
  }
  if (href) {
    return (
      <a ref={ref} href={href} className={classes} {...props}>
        {content}
      </a>
    );
  }
  return (
    <button ref={ref} type="button" className={classes} {...props} disabled={loading || props.disabled}>
      {content}
    </button>
  );
});

export default Button;
