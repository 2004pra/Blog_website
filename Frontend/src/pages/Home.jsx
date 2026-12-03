import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { ArrowUp, Feather, RefreshCw } from 'lucide-react';
import { useLenis } from 'lenis/react';
import { usePosts, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import { avatarMap, buildFeed, creatorsFrom } from '../lib/feed.js';
import PageHeader from '../app/PageHeader.jsx';
import Composer from '../components/feed/Composer.jsx';
import StoriesRow from '../components/feed/StoriesRow.jsx';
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
              <div className="skeleton aspect-video w-full rounded-2xl" />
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
  const [tab, setTab] = useState('all');
  const [cutoff, setCutoff] = useState(0);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const posts = useMemo(() => postsQuery.data || [], [postsQuery.data]);
  const videos = useMemo(() => videosQuery.data || [], [videosQuery.data]);
  const loading = postsQuery.isLoading || videosQuery.isLoading;
  const slow = useSlowLoading(loading);
  const failed = postsQuery.isError && videosQuery.isError;

  const all = useMemo(() => buildFeed(posts, videos), [posts, videos]);
  const avatars = useMemo(() => avatarMap(videos, user), [videos, user]);
  const creators = useMemo(() => creatorsFrom(posts, videos, user?.id).slice(0, 12), [posts, videos, user]);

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

  const tabs = [
    { id: 'all', label: 'For you' },
    { id: 'post', label: 'Stories' },
    { id: 'video', label: 'Videos' },
  ];

  return (
    <Page>
      <PageHeader title={isAuthed ? 'Home' : 'Explore'} />

      {(creators.length > 0 || isAuthed) && (
        <div className="mb-5">
          <StoriesRow creators={creators} avatars={avatars} />
        </div>
      )}

      {isAuthed && (
        <div className="mb-4">
          <Composer />
        </div>
      )}

      {/* Feed tabs */}
      <div className="sticky top-[69px] z-10 -mx-4 mb-1 border-b border-line bg-bg/70 px-4 backdrop-blur-xl sm:-mx-6 sm:px-6 md:top-[77px]">
        <div className="flex">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setLimit(PAGE_SIZE);
              }}
              className={cn(
                'relative flex-1 py-3.5 text-[15px] font-semibold transition-colors',
                tab === t.id ? 'text-text' : 'text-subtle hover:text-soft'
              )}
            >
              {t.label}
              {tab === t.id && (
                <motion.span
                  layoutId="feed-tab"
                  className="absolute inset-x-[30%] bottom-0 h-[3px] rounded-full bg-brand"
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
              )}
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
            className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-line-strong bg-surface/80 px-4 py-3 text-left backdrop-blur"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand/15 text-brand">
              <ArrowUp size={16} />
            </span>
            <span className="flex-1 text-sm font-medium">
              Show {fresh.length} new {fresh.length === 1 ? 'post' : 'posts'}
            </span>
            <span className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white">Load</span>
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
            icon={Feather}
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
              <p className="py-12 text-center text-sm text-subtle">You’re all caught up ✦</p>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
