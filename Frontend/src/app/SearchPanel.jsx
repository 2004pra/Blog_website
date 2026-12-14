import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Clapperboard, CornerDownLeft, Feather, Search, X } from 'lucide-react';
import { usePosts, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import { avatarMap, creatorsFrom, matchesQuery } from '../lib/feed.js';
import { timeAgo } from '../lib/format.js';
import Avatar from '../components/ui/Avatar.jsx';

/* ═══════════════════════════════════════════════════════════════
   Search, as a panel dropped over whatever you are reading. Opens from
   the sidebar or with Ctrl/Cmd + K. Results come from the lists already
   in memory, so typing is instant and costs the server nothing.
   Arrow keys move, Enter opens, Esc closes.
   ═══════════════════════════════════════════════════════════════ */

const RECENT_KEY = 'koma-recent-search';
const readRecent = () => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY)) || [];
  } catch {
    return [];
  }
};
const remember = (q) => {
  const list = [q, ...readRecent().filter((x) => x !== q)].slice(0, 5);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* nothing to keep it in */
  }
};

function Section({ label, children }) {
  return (
    <div className="pt-3">
      <p className="px-5 pb-1.5 text-[0.625rem] font-semibold uppercase tracking-[0.24em] text-subtle">{label}</p>
      {children}
    </div>
  );
}

export default function SearchPanel({ open, onClose }) {
  // The body mounts fresh on every open, so it always starts empty.
  return createPortal(<AnimatePresence>{open && <SearchBody onClose={onClose} />}</AnimatePresence>, document.body);
}

function SearchBody({ onClose }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: posts = [] } = usePosts();
  const { data: videos = [] } = useVideos();
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const [recent] = useState(readRecent);
  const input = useRef(null);
  const list = useRef(null);

  const avatars = useMemo(() => avatarMap(videos, user), [videos, user]);
  const q = query.trim();

  // One flat list of everything that can be opened, so the arrow keys
  // walk across sections.
  const results = useMemo(() => {
    const people = creatorsFrom(posts, videos).filter((c) => !q || matchesQuery(c.username, q));
    if (!q) return { people: people.slice(0, 5), stories: [], videos: [] };
    return {
      people: people.slice(0, 4),
      stories: posts.filter((p) => matchesQuery(`${p.title} ${p.content} ${p.username}`, q)).slice(0, 4),
      videos: videos.filter((v) => matchesQuery(`${v.title} ${v.description} ${v.username}`, q)).slice(0, 4),
    };
  }, [q, posts, videos]);

  const items = useMemo(() => {
    const out = [];
    const profile = (id) => (user ? (id === user.id ? '/profile' : `/users/${id}`) : '/login');
    results.people.forEach((c) => out.push({ kind: 'person', key: `u${c.id}`, to: profile(c.id), data: c }));
    results.stories.forEach((p) =>
      out.push({ kind: 'story', key: `p${p.id}`, to: `/search?q=${encodeURIComponent(p.title)}`, data: p })
    );
    results.videos.forEach((v) => out.push({ kind: 'video', key: `v${v.id}`, to: `/watch/${v.id}`, data: v }));
    if (q) out.push({ kind: 'all', key: 'all', to: `/search?q=${encodeURIComponent(q)}` });
    return out;
  }, [results, q, user]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const id = requestAnimationFrame(() => input.current?.focus());
    return () => {
      cancelAnimationFrame(id);
      document.body.style.overflow = prev;
    };
  }, []);

  // Keep the highlighted row in view while arrowing through.
  useEffect(() => {
    list.current?.querySelector(`[data-i="${cursor}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const go = (item) => {
    if (!item) return;
    if (q) remember(q);
    onClose();
    navigate(item.to);
  };

  const onKey = (e) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(items.length - 1, c + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(items[cursor] || (q && { to: `/search?q=${encodeURIComponent(q)}` }));
    }
  };

  const row = (i) =>
    `flex w-full items-center gap-3 px-5 py-2.5 text-left transition-colors ${
      cursor === i ? 'bg-accent/12 text-text' : 'text-soft hover:bg-hover/60'
    }`;
  const indexOf = (key) => items.findIndex((it) => it.key === key);
  const nothing = q && items.length === 1;

  return (
        <div className="fixed inset-0 z-[80] flex items-start justify-center px-3 pt-[10vh] sm:px-6">
          <motion.button
            type="button"
            aria-label="Close search"
            onClick={onClose}
            className="absolute inset-0 bg-black/65"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search Koma"
            onKeyDown={onKey}
            initial={{ opacity: 0, y: -14, rotate: -0.6 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="relative z-10 mr-2 flex max-h-[72dvh] w-full max-w-[38.75rem] flex-col border-2 border-text/80 bg-surface shadow-[0.5rem_8px_0_var(--color-accent)] sm:mr-0"
          >
            <label className="flex h-16 shrink-0 items-center gap-3 border-b-2 border-dashed border-line px-5">
              <Search size={20} className="shrink-0 text-accent" />
              <input
                ref={input}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCursor(0);
                }}
                placeholder="Find a story, a video or a person"
                aria-label="Search"
                className="w-full bg-transparent font-display text-[1.1875rem] text-text placeholder:font-sans placeholder:text-[0.9375rem] placeholder:text-subtle focus:outline-none"
              />
              {query ? (
                <button type="button" onClick={() => setQuery('')} aria-label="Clear" className="text-subtle hover:text-text">
                  <X size={18} />
                </button>
              ) : (
                <kbd className="hidden shrink-0 rounded border border-line px-1.5 py-0.5 text-[0.6875rem] text-subtle sm:block">Esc</kbd>
              )}
            </label>

            <div ref={list} className="min-h-0 flex-1 overflow-y-auto pb-3" data-lenis-prevent>
              {!q && recent.length > 0 && (
                <Section label="Recent">
                  <div className="flex flex-wrap gap-2 px-5 pb-1">
                    {recent.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setQuery(r)}
                        className="rounded-full border border-line px-3 py-1 text-[0.8125rem] text-muted transition-colors hover:border-accent/50 hover:text-accent"
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </Section>
              )}

              {results.people.length > 0 && (
                <Section label={q ? 'People' : 'People posting lately'}>
                  {results.people.map((c) => {
                    const i = indexOf(`u${c.id}`);
                    return (
                      <button key={c.id} type="button" data-i={i} onMouseEnter={() => setCursor(i)} onClick={() => go(items[i])} className={row(i)}>
                        <Avatar name={c.username} src={avatars[c.id]} size={32} />
                        <span className="min-w-0 flex-1 truncate font-semibold">{c.username}</span>
                        <span className="text-[0.75rem] text-subtle">
                          {c.posts} {c.posts === 1 ? 'story' : 'stories'} · {c.videos} {c.videos === 1 ? 'video' : 'videos'}
                        </span>
                      </button>
                    );
                  })}
                </Section>
              )}

              {results.stories.length > 0 && (
                <Section label="Stories">
                  {results.stories.map((p) => {
                    const i = indexOf(`p${p.id}`);
                    return (
                      <button key={p.id} type="button" data-i={i} onMouseEnter={() => setCursor(i)} onClick={() => go(items[i])} className={row(i)}>
                        <Feather size={16} className="shrink-0 text-violet" />
                        <span className="min-w-0 flex-1 truncate font-display text-[1rem] font-medium">{p.title}</span>
                        <span className="shrink-0 text-[0.75rem] text-subtle">
                          {p.username} · {timeAgo(p.created_at)}
                        </span>
                      </button>
                    );
                  })}
                </Section>
              )}

              {results.videos.length > 0 && (
                <Section label="Videos">
                  {results.videos.map((v) => {
                    const i = indexOf(`v${v.id}`);
                    return (
                      <button key={v.id} type="button" data-i={i} onMouseEnter={() => setCursor(i)} onClick={() => go(items[i])} className={row(i)}>
                        <Clapperboard size={16} className="shrink-0 text-accent" />
                        <span className="min-w-0 flex-1 truncate">{v.title}</span>
                        <span className="shrink-0 text-[0.75rem] text-subtle">{v.username}</span>
                      </button>
                    );
                  })}
                </Section>
              )}

              {nothing && <p className="px-5 pt-8 text-center text-[0.875rem] text-muted">Nothing on Koma matches “{q}” yet.</p>}

              {q && (
                <button
                  type="button"
                  data-i={items.length - 1}
                  onMouseEnter={() => setCursor(items.length - 1)}
                  onClick={() => go(items[items.length - 1])}
                  className={`${row(items.length - 1)} mt-2 border-t border-line !py-3 text-[0.8438rem] font-semibold`}
                >
                  <ArrowRight size={16} className="text-accent" /> All results for “{q}”
                </button>
              )}
            </div>

            <div className="hidden shrink-0 items-center gap-4 border-t border-line px-5 py-2 text-[0.6875rem] text-subtle sm:flex">
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-line px-1">↑</kbd>
                <kbd className="rounded border border-line px-1">↓</kbd> move
              </span>
              <span className="flex items-center gap-1">
                <CornerDownLeft size={12} /> open
              </span>
              <span className="ml-auto">Ctrl K opens this anywhere</span>
            </div>
          </motion.div>
        </div>
  );
}
