import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/format.js';

const VARIANTS = {
  primary:
    'bg-brand text-white shadow-[0_8px_24px_-8px_rgba(59,140,255,0.6)] hover:bg-brand-hover hover:shadow-[0_10px_30px_-8px_rgba(59,140,255,0.75)]',
  gradient:
    'text-white bg-[linear-gradient(110deg,#3b8cff,#9b6bff_55%,#ff4d7e)] bg-[length:200%_100%] bg-left hover:bg-right shadow-[0_10px_30px_-10px_rgba(155,107,255,0.7)]',
  secondary: 'bg-elevated text-text border border-line-strong hover:bg-hover',
  outline: 'border border-line-strong text-text hover:border-text/40 hover:bg-hover/50',
  ghost: 'text-soft hover:bg-hover hover:text-text',
  inverse: 'bg-text text-bg hover:opacity-90',
  danger: 'bg-love/10 text-love border border-love/25 hover:bg-love hover:text-white',
};

const SIZES = {
  sm: 'h-8 px-3.5 text-[13px] gap-1.5',
  md: 'h-10 px-5 text-sm gap-2',
  lg: 'h-12 px-7 text-[15px] gap-2.5',
  icon: 'h-10 w-10',
  'icon-sm': 'h-8 w-8',
};

// <Button variant="primary" size="md" to="/signup" loading>…</Button>
// Pass `to` for an internal link or `href` for an external one.
const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', className, loading = false, children, to, href, ...props },
  ref
) {
  const classes = cn(
    'relative inline-flex select-none items-center justify-center whitespace-nowrap rounded-full font-semibold',
    'transition-all duration-300 ease-[var(--ease-spring)] active:scale-[0.97]',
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
