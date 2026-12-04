import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { ArrowUp, Clapperboard, Feather, Pencil, RefreshCw } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useLenis } from 'lenis/react';
import { usePosts, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import { avatarMap, buildFeed } from '../lib/feed.js';
import { useCreate } from '../app/createContext.js';
import MobileTopBar from '../app/MobileTopBar.jsx';
import PostItem from '../components/feed/PostItem.jsx';
import VideoPostItem from '../components/feed/VideoPostItem.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, Page, WakeNote } from '../components/ui/bits.jsx';
import useSlowLoading from '../hooks/useSlowLoading.js';
import { cn } from '../lib/format.js';

const PAGE_SIZE = 10;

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
  const lenis = useLenis();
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
    lenis ? lenis.scrollTo(0) : window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pickTab = (id) => {
    setTab(id);
    setLimit(PAGE_SIZE);
  };

  const tabs = [
    { id: 'all', label: 'For you' },
    { id: 'post', label: 'Stories' },
    { id: 'video', label: 'Videos' },
  ];

  return (
    <Page size="medium">
      {/* Phones: compact bar with plain underline tabs */}
      <MobileTopBar>
        <div className="flex px-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => pickTab(t.id)}
              className={cn(
                '-mb-px border-b-2 px-3 py-2 text-[14px]',
                tab === t.id ? 'border-ember font-semibold text-text' : 'border-transparent text-muted'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </MobileTopBar>

      {/* Masthead */}
      <header className="relative hidden items-center gap-4 pb-6 pt-8 md:flex">
        <div className="relative min-w-0 flex-1 select-none">
          <h1 className="brush -rotate-[3deg] text-[44px] leading-none text-text sm:text-[64px]">
            The
            <span className="ml-3 text-ember">Feed</span>
          </h1>
          <div className="mt-1 flex items-center gap-3 pl-24 sm:pl-32">
            <p className="text-[15px] font-medium italic text-soft">Share • Discuss • Belong</p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="flex shrink-0 items-center gap-2.5 rounded-2xl bg-ember px-4 py-3 text-[16px] font-bold text-white shadow-[0_10px_30px_-10px_rgba(255,107,53,0.75)] transition-colors hover:bg-ember-hi sm:px-7 sm:py-3.5 sm:text-[18px]"
        >
          <Pencil size={19} strokeWidth={2.6} />
          <span className="hidden sm:inline">Create Post</span>
        </button>
      </header>

      {/* Feed tabs */}
      <div className="sticky top-0 z-10 -mx-4 mb-2 hidden bg-bg px-4 py-2 sm:-mx-6 sm:px-6 md:top-[76px] md:block lg:hidden">
        <div className="flex gap-1 rounded-2xl border-[1.5px] border-[var(--c-frame)] bg-panel p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => pickTab(t.id)}
              className={cn(
                'relative flex-1 rounded-xl py-2.5 text-[14px] font-semibold transition-colors',
                tab === t.id ? 'text-white' : 'text-subtle hover:text-soft'
              )}
            >
              {tab === t.id && (
                <motion.span
                  layoutId="feed-tab"
                  className="nav-active absolute inset-0 rounded-xl"
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
              )}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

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
            title={tab === 'video' ? 'No videos yet' : 'Start the conversation'}
            body={tab === 'video' ? 'Be the first to upload a video blog.' : 'Nothing here yet. Share the first story.'}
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
            {visible.map((item, i) =>
              item.kind === 'post' ? (
                <PostItem key={item.id} post={item.data} avatar={avatars[item.data.user_id]} index={i} />
              ) : (
                <VideoPostItem key={item.id} video={item.data} index={i} />
              )
            )}
            {visible.length < filtered.length ? (
              <LoadMore key={limit} onVisible={() => setLimit((n) => (n < filtered.length ? n + PAGE_SIZE : n))} />
            ) : (
              <p className="py-12 text-center text-[13.5px] text-subtle">You’re all caught up.</p>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
