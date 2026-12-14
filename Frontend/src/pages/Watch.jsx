import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ChevronDown, Clapperboard, Share2 } from 'lucide-react';
import { useRecordView, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import PageHeader from '../app/PageHeader.jsx';
import VideoPlayer from '../components/video/VideoPlayer.jsx';
import VideoCard from '../components/video/VideoCard.jsx';
import LikeButton from '../components/video/LikeButton.jsx';
import Comments from '../components/video/Comments.jsx';
import FollowButton from '../components/FollowButton.jsx';
import { CommunityTag } from '../components/feed/Byline.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, Page } from '../components/ui/bits.jsx';
import { THUMB, cn, compact, fullDate, timeAgo, timestamp, videoThumbnail } from '../lib/format.js';
import SpoilerGate, { SpoilerChip } from '../components/spoiler/SpoilerGate.jsx';
import { useSpoiler } from '../components/spoiler/useSpoiler.js';
import { shareLink } from '../lib/share.js';

export default function Watch() {
  const { videoId } = useParams();
  const { user, isAuthed } = useAuth();
  const { data: videos = [], isLoading } = useVideos();
  const recordView = useRecordView();
  const [descOpen, setDescOpen] = useState(false);

  const video = videos.find((v) => v.id === videoId);
  const { locked } = useSpoiler(video);
  const upNext = videos
    .filter((v) => v.id !== videoId)
    .sort((a, b) => {
      // Same creator first, then newest
      const sameA = a.user_id === video?.user_id ? 1 : 0;
      const sameB = b.user_id === video?.user_id ? 1 : 0;
      return sameB - sameA || timestamp(b.created_at) - timestamp(a.created_at);
    })
    .slice(0, 12);

  if (isLoading) {
    return (
      <Page wide>
        <PageHeader title="Watch" back />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <div className="skeleton aspect-video rounded-xl" />
            <div className="skeleton mt-5 h-7 w-2/3" />
            <div className="skeleton mt-3 h-10 w-1/2" />
          </div>
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-24 rounded-md" />
            ))}
          </div>
        </div>
      </Page>
    );
  }

  if (!video) {
    return (
      <Page>
        <PageHeader title="Watch" back />
        <EmptyState
          icon={Clapperboard}
          title="This video isn’t here"
          body="It may have been deleted, or the link is wrong."
          action={<Button to="/videos">Browse videos</Button>}
        />
      </Page>
    );
  }

  const isMine = user?.id === video.user_id;
  const profileLink = isMine ? '/profile' : isAuthed ? `/users/${video.user_id}` : '/login';

  return (
    <Page wide>
      <PageHeader title={locked ? 'Spoiler' : video.title} back />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <SpoilerGate item={video} media poster={videoThumbnail(video.video_url, THUMB.full)} className="rounded-xl border border-line">
          <div className="relative">
            <VideoPlayer
              key={video.id}
              video={video}
              preload="metadata"
              rounded="rounded-xl"
              className="border border-line"
              onFirstPlay={() => isAuthed && recordView.mutate(video.id)}
            />
          </div>
          </SpoilerGate>
          <SpoilerChip spoiler={video.spoiler} className="mt-5" />

          <motion.h1
            key={video.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 font-display text-2xl font-semibold leading-tight tracking-tight sm:text-[1.75rem]"
          >
            {locked ? 'Hidden until you’ve seen it' : video.title}
          </motion.h1>
          <CommunityTag communityId={video.community_id} className="mt-2" />

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link to={profileLink} className="flex items-center gap-3">
              <Avatar name={video.username} src={video.profile_pic_url} size={44} ring />
              <span>
                <span className="block font-semibold hover:underline">{video.username}</span>
                <span className="block text-xs text-subtle">Creator</span>
              </span>
            </Link>
            {!isMine && <FollowButton userId={video.user_id} size="sm" className="ml-1" />}

            <div className="ml-auto flex items-center rounded-full border border-line-strong bg-surface p-1">
              <LikeButton videoId={video.id} size="lg" />
              <span className="h-6 w-px bg-line-strong" />
              <button
                type="button"
                onClick={() => shareLink(`/watch/${video.id}`, video.title)}
                className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-[0.9375rem] font-semibold text-muted transition-colors hover:bg-hover hover:text-text"
              >
                <Share2 size={18} /> Share
              </button>
            </div>
          </div>

          {/* Description and talk stay hidden behind a spoiler tag too */}
          <SpoilerGate item={video}>
          <button
            type="button"
            onClick={() => setDescOpen((v) => !v)}
            className="mt-5 w-full rounded-xl border border-line bg-surface p-4 text-left transition-colors hover:bg-hover/50"
          >
            <p className="text-sm font-semibold">
              {compact(video.views)} views <span className="font-normal text-subtle">· {timeAgo(video.created_at)}</span>
            </p>
            <p
              className={cn(
                'mt-1.5 whitespace-pre-line text-[0.9375rem] leading-relaxed text-soft',
                !descOpen && 'line-clamp-2'
              )}
            >
              {video.description || 'No description.'}
            </p>
            {descOpen && <p className="mt-3 text-xs text-subtle">Uploaded {fullDate(video.created_at)}</p>}
            <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-muted">
              {descOpen ? 'Show less' : 'More'}
              <ChevronDown size={15} className={cn('transition-transform', descOpen && 'rotate-180')} />
            </span>
          </button>

          <div className="mt-10">
            <Comments videoId={video.id} />
          </div>
          </SpoilerGate>
        </div>

        <aside className="min-w-0">
          <h2 className="mb-3 text-lg font-semibold">Up next</h2>
          {upNext.length === 0 ? (
            <p className="text-sm text-muted">No other videos yet.</p>
          ) : (
            <div className="space-y-1">
              {upNext.map((v) => (
                <VideoCard key={v.id} video={v} compactLayout />
              ))}
            </div>
          )}
        </aside>
      </div>
    </Page>
  );
}
