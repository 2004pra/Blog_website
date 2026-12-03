import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Clapperboard, Play, Search } from 'lucide-react';
import { useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import PageHeader from '../app/PageHeader.jsx';
import VideoCard from '../components/video/VideoCard.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, Page, WakeNote } from '../components/ui/bits.jsx';
import useSlowLoading from '../hooks/useSlowLoading.js';
import { THUMB, cn, compact, timeAgo, timestamp, videoThumbnail } from '../lib/format.js';
import { matchesQuery } from '../lib/feed.js';

const SORTS = [
  { id: 'new', label: 'Latest' },
  { id: 'views', label: 'Most viewed' },
];

// Big banner for the most-watched video
function Featured({ video }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <Link
        to={`/watch/${video.id}`}
        className="group relative mb-8 block overflow-hidden rounded-[32px] border border-line"
      >
        <img
          src={videoThumbnail(video.video_url, THUMB.full)}
          alt=""
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl"
        />
        <div className="relative grid items-center gap-6 bg-gradient-to-r from-black/80 via-black/50 to-black/10 p-5 sm:p-8 lg:grid-cols-[1fr_1.15fr]">
          <div className="order-2 text-white lg:order-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-love" /> Most watched on Koma
            </span>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              {video.title}
            </h2>
            {video.description && (
              <p className="mt-2 line-clamp-2 max-w-md text-white/70">{video.description}</p>
            )}
            <div className="mt-5 flex items-center gap-3">
              <Avatar name={video.username} src={video.profile_pic_url} size={34} />
              <span className="text-sm">
                <span className="font-semibold">{video.username}</span>
                <span className="text-white/60"> · {compact(video.views)} views · {timeAgo(video.created_at)}</span>
              </span>
            </div>
            <span className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-black transition-transform group-hover:scale-105">
              <Play size={16} fill="currentColor" /> Watch now
            </span>
          </div>
          <div className="order-1 overflow-hidden rounded-3xl border border-white/10 shadow-2xl lg:order-2">
            <img
              src={videoThumbnail(video.video_url, THUMB.full)}
              alt=""
              className="aspect-video w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export default function Videos() {
  const { isAuthed } = useAuth();
  const { data: videos = [], isLoading, isError, refetch } = useVideos();
  const slow = useSlowLoading(isLoading);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('new');

  const featured = useMemo(
    () => [...videos].sort((a, b) => Number(b.views || 0) - Number(a.views || 0))[0],
    [videos]
  );

  const list = useMemo(() => {
    const filtered = videos.filter(
      (v) => !query || matchesQuery(`${v.title} ${v.description} ${v.username}`, query)
    );
    return filtered.sort((a, b) =>
      sort === 'views'
        ? Number(b.views || 0) - Number(a.views || 0)
        : timestamp(b.created_at) - timestamp(a.created_at)
    );
  }, [videos, query, sort]);

  return (
    <Page wide>
      <PageHeader title="Videos" subtitle={videos.length ? `${videos.length} video blogs` : undefined} />

      {slow && <WakeNote />}

      {!isLoading && featured && !query && <Featured video={featured} />}

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex h-11 flex-1 items-center gap-2.5 rounded-full border border-line bg-surface/70 px-4 text-muted transition-colors focus-within:border-brand/60 sm:max-w-md">
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search videos, creators…"
            className="w-full bg-transparent text-sm text-text placeholder:text-subtle focus:outline-none"
            aria-label="Search videos"
          />
        </label>
        <div className="flex gap-2">
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSort(s.id)}
              className={cn(
                'relative h-10 rounded-full px-4 text-sm font-semibold transition-colors',
                sort === s.id ? 'text-bg' : 'text-muted hover:text-text'
              )}
            >
              {sort === s.id && (
                <motion.span layoutId="video-sort" className="absolute inset-0 rounded-full bg-text" />
              )}
              <span className="relative">{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i}>
              <div className="skeleton aspect-video rounded-[22px]" />
              <div className="mt-3.5 flex gap-3">
                <div className="skeleton h-9 w-9 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-4 w-4/5" />
                  <div className="skeleton h-3 w-1/2" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <EmptyState icon={Clapperboard} title="Videos didn’t load" body="Check your connection and try again." action={<Button onClick={() => refetch()}>Try again</Button>} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={Clapperboard}
          title={query ? 'No matches' : 'No videos yet'}
          body={query ? `Nothing matches “${query}”.` : 'Be the first to upload a video blog.'}
          action={isAuthed && !query ? <Button to="/upload-video">Upload a video</Button> : null}
        />
      ) : (
        <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((video, i) => (
            <VideoCard key={video.id} video={video} index={i} />
          ))}
        </div>
      )}
    </Page>
  );
}
