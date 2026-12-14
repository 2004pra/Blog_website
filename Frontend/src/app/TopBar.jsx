import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Moon, Search, Sun, Users } from 'lucide-react';
import { useAuth } from '../auth/context.js';
import useTheme from '../hooks/useTheme.js';
import MusicButton from '../music/MusicButton.jsx';

// Channel header, Discord-style: the channel you're in on the left, its
// topic after a divider, and tool icons + a compact search on the right.
// Ctrl/Cmd + K focuses search.
const TITLES = {
  '/videos': { name: 'Videos', topic: 'Every video blog on Koma' },
  '/search': { name: 'Search', topic: 'Stories, videos and people' },
  '/about': { name: 'About', topic: 'What Koma is, and what is coming' },
  '/terms-policies': { name: 'Terms', topic: 'The ground rules' },
  '/profile': { name: 'Your profile', topic: 'Everything you have posted' },
  '/create-post': { name: 'New story', topic: '' },
  '/upload-video': { name: 'New video', topic: '' },
};

export default function TopBar({ panelCollapsed, onOpenPanel }) {
  const { isAuthed } = useAuth();
  const { theme, toggle } = useTheme();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
    inputRef.current?.blur();
  };

  const tab = params.get('t');
  const feedName = tab === 'post' ? 'Stories' : tab === 'video' ? 'Videos' : 'Home';
  const current =
    TITLES[pathname] ||
    (pathname.startsWith('/watch/')
      ? { name: 'Watching', topic: '' }
      : pathname.startsWith('/users/')
        ? { name: 'Profile', topic: '' }
        : { name: feedName, topic: 'Stories and video blogs, newest first' });

  const iconBtn =
    'flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-text';

  return (
    <header className="sticky top-0 z-30 hidden h-[52px] shrink-0 items-center gap-3 border-b border-ink/60 bg-surface px-4 shadow-sm md:flex">
      <h1 className="shrink-0 text-[16px] font-bold">{current.name}</h1>
      {current.topic && (
        <>
          <span className="hidden h-5 w-px shrink-0 bg-line-strong lg:block" />
          <p className="hidden min-w-0 flex-1 truncate text-[14px] text-muted lg:block">{current.topic}</p>
        </>
      )}

      <div className="ml-auto flex shrink-0 items-center gap-1 lg:ml-0">
        {panelCollapsed && (
          <button type="button" onClick={onOpenPanel} aria-label="Show people" className={`${iconBtn} hidden xl:flex`}>
            <Users size={20} />
          </button>
        )}

        <form onSubmit={submit} className="mx-1 hidden sm:block">
          <label className="flex h-7 items-center gap-1.5 rounded-md bg-bg px-2 text-muted transition-all focus-within:w-[240px] focus-within:ring-1 focus-within:ring-ember/60 sm:w-[150px]">
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search Koma"
              className="w-full bg-transparent text-[13px] text-text placeholder:text-subtle focus:outline-none"
            />
            <Search size={15} className="shrink-0" />
          </label>
        </form>

        <MusicButton className="!h-8 !w-8 !rounded-md" />

        <button
          type="button"
          onClick={toggle}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className={iconBtn}
        >
          {theme === 'dark' ? <Moon size={20} /> : <Sun size={20} />}
        </button>

        {!isAuthed && (
          <Link
            to="/login"
            className="ml-1.5 rounded-md bg-ember px-3.5 py-1.5 text-[13px] font-bold text-white transition-colors hover:bg-ember-hi"
          >
            Log in
          </Link>
        )}
      </div>
    </header>
  );
}
