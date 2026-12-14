import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Logo from '../ui/Logo.jsx';
import { cn } from '../../lib/format.js';
import MusicButton from '../../music/MusicButton.jsx';

/* ═══════════════════════════════════════════════════════════════
   Landing navbar.

   At the very top it is invisible — no bar, no line — so the hero
   starts at the edge of the screen and the page feels taller than
   it is. Once you scroll it fades in a blurred bar with a hairline
   under it, which is the only cue you need that it is pinned.
   ═══════════════════════════════════════════════════════════════ */

const LINKS = [
  ['Stories', '/explore'],
  ['Videos', '/videos'],
  ['Communities', '/communities'],
  ['About', '/about'],
];

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // The menu covers the page, so the page behind it must not scroll.
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300 ease-[var(--ease-out-soft)]',
        scrolled || open
          ? 'border-b border-line bg-bg/80 backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent'
      )}
    >
      <div className="mx-auto flex h-16 w-[min(73.75rem,100%)] items-center gap-8 px-5">
        <Link to="/" aria-label="Koma home" onClick={() => setOpen(false)}>
          <Logo size={26} withWord />
        </Link>

        <nav className="hidden items-center gap-7 text-[0.875rem] font-semibold md:flex">
          {LINKS.map(([label, to]) => (
            <Link
              key={to}
              to={to}
              className="text-muted transition-colors duration-150 hover:text-text"
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <MusicButton />
          <Link
            to="/login"
            className="hidden px-3 py-2 text-[0.875rem] font-medium text-muted transition-colors hover:text-text sm:block"
          >
            Log in
          </Link>
          <Link
            to="/signup"
            className="inline-flex h-10 items-center rounded-[0.25rem] bg-accent px-4 text-[0.875rem] font-semibold text-on-accent transition-colors duration-150 hover:bg-accent-hi"
          >
            Sign up
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            className="-mr-2 ml-1 grid h-10 w-10 place-items-center rounded-[0.25rem] text-soft transition-colors hover:bg-hover md:hidden"
          >
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {/* Mobile sheet */}
      {open && (
        <nav className="border-t border-line bg-bg px-5 pb-6 pt-2 md:hidden">
          {LINKS.map(([label, to]) => (
            <Link
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className="block border-b border-line py-3.5 text-[0.9375rem] font-semibold text-soft"
            >
              {label}
            </Link>
          ))}
          <Link
            to="/login"
            onClick={() => setOpen(false)}
            className="block py-3.5 text-[0.9375rem] font-semibold text-soft"
          >
            Log in
          </Link>
        </nav>
      )}
    </header>
  );
}
