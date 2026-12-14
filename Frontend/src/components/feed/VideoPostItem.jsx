import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Eye, Maximize2, MessageCircle, Share2, Trash2 } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import Menu from '../ui/Menu.jsx';
import VideoPlayer from '../video/VideoPlayer.jsx';
import LikeButton from '../video/LikeButton.jsx';
import { useAuth } from '../../auth/context.js';
import { useDeleteVideo, useRecordView } from '../../api/queries.js';
import { THUMB, compact, fullDate, timeAgo, videoThumbnail } from '../../lib/format.js';
import SpoilerGate, { SpoilerChip } from '../spoiler/SpoilerGate.jsx';
import { shareLink } from '../../lib/share.js';
import { CommunityTag, MobileByline } from './Byline.jsx';
import { touchScreen } from '../../lib/pointer.js';

// A video in the feed: header, caption, the clip in a paper frame,
// then a row of outlined action pills.
export default function VideoPostItem({ video, index = 0 }) {
  const { user, isAuthed } = useAuth();
  const navigate = useNavigate();
  const recordView = useRecordView();
  const deleteVideo = useDeleteVideo();

  const isMine = user?.id && user.id === video.user_id;
  const name = video.username || 'unknown';
  const profileLink = isMine ? '/profile' : user ? `/users/${video.user_id}` : '/login';
  const share = () => shareLink(`/watch/${video.id}`, video.title);
  const menu = [
    { label: 'Open video', icon: Maximize2, onSelect: () => navigate(`/watch/${video.id}`) },
    { label: 'Share', icon: Share2, onSelect: share },
    ...(isMine
      ? [
          {
            label: 'Delete video',
            icon: Trash2,
            danger: true,
            onSelect: () => {
              if (window.confirm('Delete this video for good?')) deleteVideo.mutate(video.id);
            },
          },
        ]
      : []),
  ];

  return (
    <motion.article
      initial={touchScreen ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay: Math.min(index, 4) * 0.04, ease: [0.22, 1, 0.36, 1] }}
      className="frame feed-item mb-5 p-5"
    >
      <MobileByline
        communityId={video.community_id}
        name={name}
        avatar={video.profile_pic_url}
        profileLink={profileLink}
        createdAt={video.created_at}
        menu={<Menu triggerClassName="-mr-2" items={menu} />}
      />

      <header className="hidden items-start gap-3.5 md:flex">
        <Link to={profileLink} className="shrink-0 rounded-full border-2 border-[var(--c-paper)]">
          <Avatar name={name} src={video.profile_pic_url} size={48} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={profileLink} className="text-[1.0625rem] font-bold uppercase tracking-wide hover:underline">
            {name}
          </Link>
          <p className="text-[0.875rem] text-muted">
            @{name.toLowerCase()} · <time title={fullDate(video.created_at)}>{timeAgo(video.created_at)}</time>
          </p>
          <CommunityTag communityId={video.community_id} className="mt-1.5" />
        </div>
        <Menu triggerClassName="-mr-1" items={menu} />
      </header>

      <SpoilerChip spoiler={video.spoiler} className="mt-2 md:mt-3" />
      <SpoilerGate item={video} media poster={videoThumbnail(video.video_url, THUMB.card)} className="ink-frame mt-2.5 md:mt-4">
      <Link
        to={`/watch/${video.id}`}
        className="mt-2 block text-[1.0625rem] font-semibold leading-snug text-text md:mt-3 md:text-[1.0312rem] md:font-normal md:text-soft md:hover:text-text [overflow-wrap:anywhere]"
      >
        {video.title}
      </Link>

      <VideoPlayer
        video={video}
        className="ink-frame mt-2.5 md:mt-4"
        onFirstPlay={() => isAuthed && recordView.mutate(video.id)}
      />
      </SpoilerGate>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 md:mt-4 md:gap-2.5">
        <LikeButton videoId={video.id} className="pill md:!h-9" />
        <Link to={`/watch/${video.id}#comments`} className="pill" aria-label="Comments">
          <MessageCircle size={18} /> {video.comments > 0 ? compact(video.comments) : 'Comments'}
        </Link>
        <span className="pill pointer-events-none">
          <Eye size={18} /> {compact(video.views)}
        </span>
        <button type="button" onClick={share} aria-label="Share" className="pill ml-auto">
          <Share2 size={17} /> Share
        </button>
      </div>
    </motion.article>
  );
}
