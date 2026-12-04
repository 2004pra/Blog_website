import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, Clapperboard, FileText, Home, LogOut, Users } from 'lucide-react';
import { usePosts, useVideos } from '../api/queries.js';
import { avatarMap, creatorsFrom } from '../lib/feed.js';
import { useAuth } from '../auth/context.js';
import Avatar from '../components/ui/Avatar.jsx';
import { cn, compact, plural } from '../lib/format.js';

// Second column: grouped navigation and the people who post here.
// Dense and dark like a chat app's sidebar, but every row goes somewhere
// real — these are routes and feed filters Koma actually has.

function Category({ label, children, action }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="mt-4">
      <div className="flex items-center gap-0.5 px-1">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex flex-1 items-center gap-0.5 py-1 text-[12px] font-bold uppercase tracking-[0.04em] text-subtle transition-colors hover:text-text"
        >
          <ChevronDown size={13} className={cn('transition-transform', !open && '-rotate-90')} />
          {label}
        </button>
        {action}
      </div>
      {open && <div className="mt-0.5 space-y-[1px]">{children}</div>}
    </div>
  );
}

function Row({ to, label, icon: Icon, active, count }) {
  return (
    <Link
      to={to}
      className={cn(
        'group mx-1 flex items-center gap-1.5 rounded-[5px] px-2 py-[7px] text-[15px] font-medium transition-colors',
        active ? 'bg-hover text-text' : 'text-muted hover:bg-hover/60 hover:text-soft'
      )}
    >
      <Icon size={19} className={cn('shrink-0', active ? 'text-soft' : 'text-subtle')} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count > 0 && <span className="shrink-0 text-[12.5px] tabular-nums text-subtle">{count}</span>}
    </Link>
  );
}

export default function WorldsSidebar() {
  const { user, isAuthed, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { data: posts = [], isLoading: lp } = usePosts({ feed: true });
  const { data: videos = [], isLoading: lv } = useVideos({ feed: true });

  const loading = lp || lv;
  const creators = creatorsFrom(posts, videos, user?.id).slice(0, 6);
  const avatars = avatarMap(videos, user);
  const feed = isAuthed ? '/' : '/explore';
  const tab = params.get('t') || 'all';
  const onFeed = pathname === feed;

  return (
    <aside className="sticky top-0 z-30 hidden h-dvh w-[252px] shrink-0 flex-col bg-panel lg:flex">
      {/* Server header */}
      <button
        type="button"
        onClick={() => navigate(feed)}
        className="flex h-[52px] shrink-0 items-center gap-2 border-b border-ink/60 px-4 text-left shadow-sm transition-colors hover:bg-hover/50"
      >
        <span className="min-w-0 flex-1 truncate text-[16px] font-bold">Koma</span>
      </button>

      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-3" data-lenis-prevent>
        <Category label="Feed">
          <Row to={feed} label="Everything" icon={Home} active={onFeed && tab === 'all'} />
          <Row to={`${feed}?t=post`} label="Stories" icon={FileText} active={onFeed && tab === 'post'} count={posts.length} />
          <Row to={`${feed}?t=video`} label="Videos" icon={Clapperboard} active={onFeed && tab === 'video'} count={videos.length} />
          <Row
            to="/communities"
            label="Communities"
            icon={Users}
            active={pathname.startsWith('/communities')}
          />
        </Category>

        <Category label={`People — ${creators.length}`}>
          {loading
            ? [0, 1, 2, 3].map((i) => (
                <div key={i} className="mx-1 flex items-center gap-2 px-2 py-1.5">
                  <div className="skeleton h-8 w-8 rounded-full" />
                  <div className="skeleton h-3 w-24" />
                </div>
              ))
            : creators.map((c) => (
                <Link
                  key={c.id}
                  to={isAuthed ? `/users/${c.id}` : '/login'}
                  className="group mx-1 flex items-center gap-2 rounded-[5px] px-2 py-1.5 transition-colors hover:bg-hover/60"
                  title={[
                    c.posts && plural(c.posts, 'story', 'stories'),
                    c.videos && plural(c.videos, 'video'),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                >
                  <Avatar name={c.username} src={avatars[c.id]} size={32} />
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-muted group-hover:text-soft">
                    {c.username}
                  </span>
                  <span className="shrink-0 text-[12px] tabular-nums text-subtle">
                    {compact(c.posts + c.videos)}
                  </span>
                </Link>
              ))}

          <Link
            to="/search"
            className="mx-1 flex items-center gap-1.5 rounded-[5px] px-2 py-[7px] text-[15px] font-medium text-subtle transition-colors hover:bg-hover/60 hover:text-soft"
          >
            <Users size={19} className="shrink-0" />
            Find more people
          </Link>
        </Category>
      </div>

      <div className="flex shrink-0 gap-3 px-4 pb-2 text-[12px] text-subtle">
        <Link to="/about" className="hover:text-text">About</Link>
        <Link to="/terms-policies" className="hover:text-text">Terms</Link>
      </div>

      {/* Who you are signed in as */}
      <div className="flex h-[54px] shrink-0 items-center gap-1.5 bg-bg px-2">
        {isAuthed ? (
          <>
            <Link
              to="/profile"
              className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 transition-colors hover:bg-hover"
            >
              <Avatar name={user.username} src={user.profile_pic_url} size={32} className="shrink-0" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[14px] font-bold">{user.username}</span>
                <span className="block truncate text-[12px] text-muted">View profile</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={logout}
              aria-label="Log out"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-love"
            >
              <LogOut size={18} />
            </button>
          </>
        ) : (
          <>
            <span className="min-w-0 flex-1 pl-2 text-[13px] text-muted">Not signed in</span>
            <Link
              to="/login"
              className="shrink-0 rounded-md bg-ember px-3 py-1.5 text-[13px] font-bold text-white transition-colors hover:bg-ember-hi"
            >
              Log in
            </Link>
          </>
        )}
      </div>
    </aside>
  );
}
