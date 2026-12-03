import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Eye, MessageCircle, Share2, Trash2, Maximize2 } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import Menu from '../ui/Menu.jsx';
import VideoPlayer from '../video/VideoPlayer.jsx';
import LikeButton from '../video/LikeButton.jsx';
import { useAuth } from '../../auth/context.js';
import { useComments, useDeleteVideo, useRecordView } from '../../api/queries.js';
import { compact, fullDate, timeAgo } from '../../lib/format.js';
import { shareLink } from '../../lib/share.js';

// A video in the feed, with the newest comment threaded underneath
export default function VideoPostItem({ video, index = 0 }) {
  const { user, isAuthed } = useAuth();
  const navigate = useNavigate();
  const recordView = useRecordView();
  const deleteVideo = useDeleteVideo();
  const { data: comments = [] } = useComments(video.id);

  const isMine = user?.id && user.id === video.user_id;
  const name = video.username || 'unknown';
  const profileLink = isMine ? '/profile' : user ? `/users/${video.user_id}` : '/login';
  const latest = comments[0];

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: Math.min(index, 4) * 0.04, ease: [0.22, 1, 0.36, 1] }}
      className="relative border-b border-line px-1 py-5"
    >
      <div className="flex gap-3.5">
        <div className="flex shrink-0 flex-col items-center">
          <Link to={profileLink} className="transition-transform hover:scale-105">
            <Avatar name={name} src={video.profile_pic_url} size={44} ring />
          </Link>
          {latest && <span className="mt-2 w-[2px] flex-1 rounded-full bg-line-strong" />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1 text-[14px] leading-5">
              <Link to={profileLink} className="font-semibold hover:underline">
                {name}
              </Link>
              <span className="text-subtle"> posted a video · </span>
              <time className="text-subtle" title={fullDate(video.created_at)}>
                {timeAgo(video.created_at)}
              </time>
            </div>
            <Menu
              triggerClassName="-mt-1.5 -mr-1"
              items={[
                { label: 'Open video', icon: Maximize2, onSelect: () => navigate(`/watch/${video.id}`) },
                { label: 'Share', icon: Share2, onSelect: () => shareLink(`/watch/${video.id}`, video.title) },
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
              ]}
            />
          </div>

          <Link to={`/watch/${video.id}`} className="mt-1 block font-display text-[17px] font-medium leading-snug hover:underline">
            {video.title}
          </Link>

          <VideoPlayer
            video={video}
            className="mt-3 border border-line"
            onFirstPlay={() => isAuthed && recordView.mutate(video.id)}
          />

          {/* Action pill */}
          <div className="mt-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[13px] text-subtle">
              <Eye size={15} /> {compact(video.views)} views
            </span>
            <div className="flex items-center rounded-full border border-line-strong bg-surface/60 p-0.5">
              <Link
                to={`/watch/${video.id}#comments`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted transition-colors hover:bg-brand/10 hover:text-brand"
                aria-label="Comments"
              >
                <MessageCircle size={18} /> {isAuthed ? compact(comments.length) : ''}
              </Link>
              <LikeButton videoId={video.id} />
              <button
                type="button"
                onClick={() => shareLink(`/watch/${video.id}`, video.title)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-text"
                aria-label="Share"
              >
                <Share2 size={17} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Threaded latest comment */}
      {latest && (
        <div className="relative ml-[21px] flex gap-3 pt-3">
          <span className="absolute -top-px left-0 h-[30px] w-[22px] rounded-bl-[14px] border-b-2 border-l-2 border-line-strong" />
          <div className="ml-[34px] flex min-w-0 gap-2.5">
            <Avatar name={latest.username} size={30} />
            <div className="min-w-0 rounded-2xl rounded-tl-md bg-elevated/70 px-3.5 py-2">
              <p className="text-[13px]">
                <span className="font-semibold">{latest.username}</span>
                <span className="text-subtle"> · {timeAgo(latest.created_at)}</span>
              </p>
              <p className="text-[14px] text-soft [overflow-wrap:anywhere]">
                <span className="text-brand">@{name}</span> {latest.comment}
              </p>
            </div>
          </div>
        </div>
      )}
      {comments.length > 1 && (
        <Link
          to={`/watch/${video.id}#comments`}
          className="ml-[90px] mt-2 inline-block text-[13px] font-semibold text-muted hover:text-text"
        >
          View all {comments.length} comments
        </Link>
      )}
    </motion.article>
  );
}
