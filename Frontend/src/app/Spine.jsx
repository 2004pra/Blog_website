import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom';
import { Bell, BookOpen, Clapperboard, Home, LogOut, Moon, Plus, Search, Sun, User, Users } from 'lucide-react';
import { useAuth } from '../auth/context.js';
import { useUnreadCount } from '../api/queries.js';
import { useCreate } from './createContext.js';
import useTheme from '../hooks/useTheme.js';
import { useMusic } from '../music/context.js';
import MusicButton from '../music/MusicButton.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Logo from '../components/ui/Logo.jsx';
import { cn } from '../lib/format.js';

/* ═══════════════════════════════════════════════════════════════
   The spine: the one sidebar, bound down the left edge like the spine
   of a volume. Its places are numbered the way the landing page numbers
   its chapters, and the one you are in is lit: its number turns ember
   and a short line burns in beside it.

   Two widths: full (labels) from 1024px, and icons only between 768
   and 1024. Phones use the tab bar instead.
   ═══════════════════════════════════════════════════════════════ */

function Chapter({ n, to, label, icon: Icon, active, badge = 0 }) {
  return (
    <NavLink
      replace
      to={to}
      aria-label={label}
      className={cn(
        'group relative flex h-11 items-center gap-3 rounded-md px-3 transition-colors',
        active ? 'bg-accent/10 text-text' : 'text-muted hover:bg-hover/60 hover:text-soft'
      )}
    >
      {/* the burn line on the spine's edge */}
      <span
        className={cn(
          'absolute -left-3 top-1/2 h-6 w-[0.1875rem] -translate-y-1/2 rounded-r bg-accent transition-transform duration-300 origin-center',
          active ? 'scale-y-100 shadow-[0_0_10px_rgba(255,107,53,0.8)]' : 'scale-y-0'
        )}
      />
      <Icon size={19} className={cn('shrink-0 lg:hidden', active && 'text-accent')} />
      <span
        className={cn(
          'hidden w-6 shrink-0 text-[0.625rem] font-semibold tracking-[0.18em] tabular-nums lg:block',
          active ? 'text-accent' : 'text-subtle'
        )}
      >
        {n}
      </span>
      <span className="hidden min-w-0 flex-1 truncate text-[0.9375rem] font-medium lg:block">{label}</span>
      {badge > 0 && (
        <span className="absolute right-2 top-1/2 flex h-5 min-w-5 -translate-y-1/2 items-center justify-center rounded-full bg-accent px-1 text-[0.6875rem] font-bold text-on-accent lg:static lg:translate-y-0">
          {badge > 9 ? '9+' : badge}
        </span>
      )}
      <span className="pointer-events-none absolute left-[3.75rem] z-50 whitespace-nowrap rounded-md bg-ink px-2.5 py-1.5 text-[0.8125rem] font-semibold text-text opacity-0 transition-opacity group-hover:opacity-100 lg:hidden">
        {label}
      </span>
    </NavLink>
  );
}

/* Who you are, at the foot of the spine. Shows the song when one plays. */
function You() {
  const { user, isAuthed, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const music = useMusic();
  const [open, setOpen] = useState(false);
  const root = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !root.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (!isAuthed) {
    return (
      <Link
        to="/login"
        className="flex h-11 items-center justify-center rounded-md bg-accent text-[0.875rem] font-semibold text-on-accent transition-colors hover:bg-accent-hi"
      >
        <span className="hidden lg:inline">Log in</span>
        <User size={18} className="lg:hidden" />
      </Link>
    );
  }

  const item = 'flex w-full items-center gap-2.5 rounded px-3 py-2 text-[0.875rem] text-soft transition-colors hover:bg-hover';
  return (
    <div ref={root} className="relative">
      {open && (
        <div className="absolute bottom-full left-0 z-50 mb-2 w-[13.75rem] border-2 border-text/80 bg-surface p-1.5 shadow-[0.3125rem_5px_0_var(--color-accent)]">
          <Link to="/profile" onClick={() => setOpen(false)} className={item}>
            <User size={16} /> Your profile
          </Link>
          <button type="button" onClick={toggle} className={item}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />} {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <button type="button" onClick={logout} className={`${item} !text-love`}>
            <LogOut size={16} /> Log out
          </button>
        </div>
      )}
      <div className="flex items-center gap-1 rounded-md border border-line bg-panel p-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Your account"
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded px-1 py-0.5 text-left transition-colors hover:bg-hover"
        >
          <span className="rounded-full shrink-0 bg-accent p-[0.125rem]">
            <span className="rounded-full block">
              <Avatar name={user.username} src={user.profile_pic_url} size={34} />
            </span>
          </span>
          <span className="hidden min-w-0 flex-1 leading-tight lg:block">
            <span className="block truncate text-[0.875rem] font-semibold">{user.username}</span>
            <span className="block truncate text-[0.7188rem] text-subtle">
              {music?.playing && music.title ? `♪ ${music.title}` : `@${user.username.toLowerCase()}`}
            </span>
          </span>
        </button>
        <MusicButton className="hidden !h-8 !w-8 shrink-0 !rounded-md lg:flex" />
      </div>
    </div>
  );
}

export default function Spine() {
  const { isAuthed } = useAuth();
  const { openCreate, openSearch } = useCreate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const unread = useUnreadCount();
  const feed = isAuthed ? '/' : '/explore';
  const onFeed = pathname === feed;
  const t = params.get('t');

  const chapters = [
    { n: '01', to: feed, label: 'Home', icon: Home, active: onFeed && !t },
    { n: '02', to: '/library', label: 'Library', icon: BookOpen, active: ['/library', '/story/', '/read/', '/create'].some((p) => pathname.startsWith(p)) },
    { n: '03', to: '/videos', label: 'Videos', icon: Clapperboard, active: pathname === '/videos' || pathname.startsWith('/watch/') },
    { n: '04', to: '/communities', label: 'Communities', icon: Users, active: pathname.startsWith('/communities') },
    ...(isAuthed
      ? [{ n: '05', to: '/notifications', label: 'Activity', icon: Bell, active: pathname === '/notifications', badge: unread }]
      : []),
  ];

  return (
    <aside className="sticky top-0 z-40 hidden h-dvh w-[4.75rem] shrink-0 flex-col border-r border-line bg-bg px-3 pb-3 pt-5 md:flex lg:w-[15.25rem]">
      <Link to={feed} aria-label="Koma home" className="mb-6 flex items-center px-1.5">
        <Logo size={30} withWord={false} className="lg:hidden" />
        <span className="hidden lg:block">
          <Logo size={30} withWord />
        </span>
      </Link>

      <button
        type="button"
        onClick={openSearch}
        aria-label="Search"
        className="mb-5 flex h-10 items-center gap-2.5 rounded-md border border-line px-3 text-[0.875rem] text-subtle transition-colors hover:border-accent/50 hover:text-soft"
      >
        <Search size={17} className="shrink-0" />
        <span className="hidden flex-1 text-left lg:block">Search</span>
        <kbd className="hidden rounded border border-line px-1.5 text-[0.625rem] lg:block">Ctrl K</kbd>
      </button>

      <nav className="flex flex-col gap-1">
        {chapters.map((c) => (
          <Chapter key={c.n} {...c} />
        ))}
      </nav>

      <button
        type="button"
        onClick={openCreate}
        aria-label="New post"
        className="mt-6 flex h-11 items-center justify-center gap-2 border-2 border-text/85 bg-accent text-[0.875rem] font-semibold text-on-accent shadow-[0.25rem_4px_0_var(--c-text)] transition-transform hover:-translate-x-px hover:-translate-y-px active:translate-x-[0.125rem] active:translate-y-[0.125rem] active:shadow-[0.125rem_2px_0_var(--c-text)]"
      >
        <Plus size={18} strokeWidth={2.6} />
        <span className="hidden lg:inline">New panel</span>
      </button>

      <div className="mt-auto">
        <div className="mb-3 hidden gap-3 px-1.5 text-[0.7188rem] text-subtle lg:flex">
          <Link to="/about" className="hover:text-text">About</Link>
          <Link to="/terms-policies" className="hover:text-text">Terms</Link>
        </div>
        <You />
      </div>
    </aside>
  );
}
