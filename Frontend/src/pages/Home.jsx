import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { ArrowUp, Clapperboard, Feather, RefreshCw } from 'lucide-react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import Avatar from '../components/ui/Avatar.jsx';
import ReelShelf from '../components/feed/ReelShelf.jsx';
import { usePosts, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import { avatarMap, buildFeed } from '../lib/feed.js';
import { useCreate } from '../app/createContext.js';
import MobileTopBar from '../app/MobileTopBar.jsx';
import PostItem from '../components/feed/PostItem.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, Page, WakeNote } from '../components/ui/bits.jsx';
import useSlowLoading from '../hooks/useSlowLoading.js';
import { cn, parseDate } from '../lib/format.js';

const PAGE_SIZE = 10;

// "Today", "Yesterday", or a short date: the divider over each day's posts.
function dayLabel(value) {
  const d = parseDate(value);
  if (!d) return '';
  const now = new Date();
  const s = d.toDateString();
  if (s === now.toDateString()) return 'Today';
  if (s === new Date(now.getTime() - 864e5).toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

const todayStamp = () => new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });

function FeedSkeleton() {
  return (
    <div aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3.5 border-b border-line py-5">
          <div className="skeleton h-11 w-11 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2.5">
            <div className="skeleton h-3.5 w-40" />
            <div className="skeleton h-5 w-2/3" />
            {i === 1 ? (
              <div className="skeleton aspect-video w-full rounded-md" />
            ) : (
              <>
                <div className="skeleton h-3.5 w-full" />
                <div className="skeleton h-3.5 w-5/6" />
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// Reveals more items as you reach the bottom
function LoadMore({ onVisible }) {
  const ref = useRef(null);
  const inView = useInView(ref, { margin: '400px' });
  useEffect(() => {
    if (inView) onVisible();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView]);
  return <div ref={ref} className="h-10" />;
}

export default function Home() {
  const { user, isAuthed } = useAuth();
  const postsQuery = usePosts();
  const videosQuery = useVideos();
  const { openCreate } = useCreate();
  const [params, setParams] = useSearchParams();
  const tab = ['post', 'video'].includes(params.get('t')) ? params.get('t') : 'all';
  const setTab = (t) => setParams(t === 'all' ? {} : { t }, { replace: true });
  const [cutoff, setCutoff] = useState(0);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const posts = useMemo(() => postsQuery.data || [], [postsQuery.data]);
  const videos = useMemo(() => videosQuery.data || [], [videosQuery.data]);
  const loading = postsQuery.isLoading || videosQuery.isLoading;
  const slow = useSlowLoading(loading);
  const failed = postsQuery.isError && videosQuery.isError;

  const all = useMemo(() => buildFeed(posts, videos), [posts, videos]);
  const avatars = useMemo(() => avatarMap(videos, user), [videos, user]);

  // Freeze the feed at first load; anything newer waits behind the "Show new posts" bar
  if (cutoff === 0 && all.length > 0) setCutoff(all[0].at);
  const isMine = (item) => user?.id && item.data.user_id === user.id;
  const fresh = cutoff ? all.filter((item) => item.at > cutoff && !isMine(item)) : [];
  const shown = all.filter((item) => !cutoff || item.at <= cutoff || isMine(item));
  const filtered = tab === 'all' ? shown : shown.filter((item) => item.kind === tab);
  const visible = filtered.slice(0, limit);

  const showFresh = () => {
    setCutoff(all[0].at);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pickTab = (id) => {
    setTab(id);
    setLimit(PAGE_SIZE);
  };

  const tabs = [
    { id: 'all', label: 'Everything' },
    { id: 'post', label: 'Stories' },
  ];

  // Videos ride in a sideways shelf; the column itself is stories,
  // grouped under a divider for each day.
  const reels = shown.filter((it) => it.kind === 'video').slice(0, 12).map((it) => it.data);
  const stories = visible.filter((it) => it.kind === 'post');
  const dayOf = (item) => dayLabel(item.data.created_at);
  const stamp = todayStamp();

  // Videos live in the reels view now.
  if (params.get('t') === 'video') return <Navigate to="/videos" replace />;

  return (
    <Page className="!max-w-[48.75rem]">
      {/* Phones: compact bar with plain underline tabs */}
      <MobileTopBar>
        <div className="flex px-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => pickTab(t.id)}
              className={cn(
                '-mb-px border-b-2 px-3 py-2 text-[0.875rem]',
                tab === t.id ? 'border-ember font-semibold text-text' : 'border-transparent text-muted'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </MobileTopBar>

      {/* Chapter strip and the feed's two sections, set as type */}
      <header className="sticky top-0 z-20 -mx-4 hidden bg-bg px-4 pb-3 pt-7 sm:-mx-6 sm:px-6 md:block">
        <div className="flex items-center gap-4 text-[0.6875rem] font-semibold uppercase tracking-[0.24em]">
          <span className="text-accent">01 — Home</span>
          <span className="h-px flex-1 bg-line" />
          <span className="text-subtle">{stamp}</span>
        </div>
        <nav className="mt-4 flex items-end gap-7">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => pickTab(t.id)}
              className={cn(
                'relative pb-1.5 font-display text-[1.75rem] leading-none transition-colors',
                tab === t.id ? 'text-text' : 'text-subtle hover:text-soft'
              )}
            >
              {t.label}
              {tab === t.id && (
                <motion.span
                  layoutId="feed-tab"
                  className="absolute inset-x-0 bottom-0 h-[0.1875rem] bg-accent shadow-[0_0_10px_rgba(255,107,53,0.7)]"
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
              )}
            </button>
          ))}
          <Link to="/videos" className="pb-1.5 font-display text-[1.75rem] leading-none text-subtle transition-colors hover:text-accent">
            Reels ↗
          </Link>
        </nav>
      </header>

      {/* Where you post from: one line, not a big button */}
      {isAuthed && (
        <div className="mt-5 flex items-center gap-3 border border-line bg-panel p-3 transition-colors focus-within:border-accent/60 hover:border-line-strong sm:p-4">
          <span className="rounded-full hidden shrink-0 sm:block">
            <Avatar name={user.username} src={user.profile_pic_url} size={44} />
          </span>
          <button
            type="button"
            onClick={openCreate}
            className="min-w-0 flex-1 truncate text-left font-display text-[1.0625rem] font-medium text-subtle transition-colors hover:text-soft"
          >
            What happened today, {user.username}?
          </button>
          <Link
            to="/create-post"
            className="flex h-10 items-center gap-1.5 rounded-md border border-line px-3 text-[0.8438rem] font-semibold text-soft transition-colors hover:border-violet hover:text-violet"
          >
            <Feather size={16} /> <span className="hidden sm:inline">Write</span>
          </Link>
          <Link
            to="/upload-video"
            className="flex h-10 items-center gap-1.5 rounded-md border border-line px-3 text-[0.8438rem] font-semibold text-soft transition-colors hover:border-accent hover:text-accent"
          >
            <Clapperboard size={16} /> <span className="hidden sm:inline">Film</span>
          </Link>
        </div>
      )}

      {/* New posts bar */}
      <AnimatePresence>
        {fresh.length > 0 && (
          <motion.button
            type="button"
            onClick={showFresh}
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-ember/30 bg-ember/8 px-4 py-3 text-left transition-colors hover:bg-ember/14"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ember/20 text-ember">
              <ArrowUp size={16} />
            </span>
            <span className="flex-1 text-sm font-medium">
              Show {fresh.length} new {fresh.length === 1 ? 'post' : 'posts'}
            </span>
            <span className="rounded-xl bg-ember px-3 py-1.5 text-xs font-semibold text-white">Load</span>
          </motion.button>
        )}
      </AnimatePresence>

      <div className="mt-2">
        {slow && <WakeNote />}

        {loading ? (
          <FeedSkeleton />
        ) : failed ? (
          <EmptyState
            icon={RefreshCw}
            title="We couldn’t load the feed"
            body="Check your connection and try again."
            action={
              <Button
                onClick={() => {
                  postsQuery.refetch();
                  videosQuery.refetch();
                }}
              >
                Try again
              </Button>
            }
            className="mt-6"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={tab === 'video' ? Clapperboard : Feather}
            title={tab === 'video' ? 'No videos yet' : 'Nothing here yet'}
            body={tab === 'video' ? 'Upload the first one. Straight from your phone works.' : 'Follow someone, or post the first panel.'}
            action={
              isAuthed ? (
                <Button to={tab === 'video' ? '/upload-video' : '/create-post'}>
                  {tab === 'video' ? 'Upload a video' : 'Write a story'}
                </Button>
              ) : (
                <Button to="/signup">Join Koma</Button>
              )
            }
            className="mt-6"
          />
        ) : (
          <>
            {tab === 'all' && stories.length < 2 && <ReelShelf videos={reels} />}
            {stories.map((item, i) => {
              const day = dayOf(item);
              const newDay = i === 0 || day !== dayOf(stories[i - 1]);
              return (
                <Fragment key={item.id}>
                  {newDay && (
                    <div className="mb-5 mt-8 flex items-center gap-4 first:mt-4">
                      <span className="h-px flex-1 bg-line" />
                      <span className="font-display text-[0.875rem] font-semibold uppercase tracking-[0.12em] text-muted">{day}</span>
                      <span className="h-px flex-1 bg-line" />
                    </div>
                  )}
                  <PostItem post={item.data} avatar={avatars[item.data.user_id]} index={i} />
                  {tab === 'all' && i === 1 && <ReelShelf videos={reels} />}
                </Fragment>
              );
            })}
            {visible.length < filtered.length ? (
              <LoadMore key={limit} onVisible={() => setLimit((n) => (n < filtered.length ? n + PAGE_SIZE : n))} />
            ) : (
              <p className="py-12 text-center text-[0.8438rem] text-subtle">You’re all caught up.</p>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
