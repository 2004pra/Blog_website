import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { Play } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import { CommunityTag } from '../feed/Byline.jsx';
import { THUMB, compact, timeAgo, videoThumbnail } from '../../lib/format.js';
import { touchScreen } from '../../lib/pointer.js';
import { SafeTitle, SpoilerCover } from '../spoiler/SpoilerGate.jsx';

// Grid card: tilts toward the pointer.
// Deliberately no hover video preview — that streamed the real file on every
// hover and was the single biggest drain on the Cloudinary bandwidth quota.
export default function VideoCard({ video, index = 0, compactLayout = false }) {
  const ref = useRef(null);

  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(py, [0, 1], [6, -6]), { stiffness: 200, damping: 20 });
  const rotateY = useSpring(useTransform(px, [0, 1], [-8, 8]), { stiffness: 200, damping: 20 });

  const onMove = (e) => {
    if (e.pointerType !== 'mouse') return; // a finger dragging past would make it wobble
    const rect = ref.current.getBoundingClientRect();
    px.set((e.clientX - rect.left) / rect.width);
    py.set((e.clientY - rect.top) / rect.height);
  };

  const onLeave = () => {
    px.set(0.5);
    py.set(0.5);
  };

  if (compactLayout) {
    return (
      <Link replace to={`/watch/${video.id}`} className="group flex gap-3 rounded-md p-1.5 transition-colors hover:bg-hover/60">
        <span className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-xl bg-elevated">
          <SpoilerCover item={video}>
            <img
              src={videoThumbnail(video.video_url, THUMB.small)}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </SpoilerCover>
        </span>
        <span className="min-w-0 py-0.5">
          <span className="line-clamp-2 font-display text-[0.9062rem] font-medium leading-snug"><SafeTitle item={video} /></span>
          <span className="mt-1 block text-xs text-subtle">{video.username}</span>
          <span className="block text-xs text-subtle">
            {compact(video.views)} views · {timeAgo(video.created_at)}
          </span>
        </span>
      </Link>
    );
  }

  return (
    <motion.div
      initial={touchScreen ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.55, delay: (index % 3) * 0.06, ease: [0.22, 1, 0.36, 1] }}
      style={{ perspective: 900 }}
    >
      <Link to={`/watch/${video.id}`} className="group block">
        <motion.div
          ref={ref}
          onPointerMove={onMove}
          onPointerLeave={onLeave}
          style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
          className="relative aspect-video overflow-hidden rounded-xl border border-line bg-elevated transition-colors duration-200 group-hover:border-line-strong"
        >
          <SpoilerCover item={video}>
            <img
              src={videoThumbnail(video.video_url, THUMB.card)}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-spring)] group-hover:scale-[1.06]"
            />
          </SpoilerCover>
          <span className="absolute inset-0 m-auto flex h-14 w-14 scale-75 items-center justify-center rounded-full bg-white/90 text-black opacity-0 shadow-xl transition-all duration-300 group-hover:scale-100 group-hover:opacity-100">
            <Play size={22} fill="currentColor" className="ml-0.5" />
          </span>
          <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[0.6875rem] font-semibold text-white">
            {compact(video.views)} views
          </span>
        </motion.div>

        <div className="mt-3.5 flex gap-3 px-0.5">
          <Link
            to={`/users/${video.user_id}`}
            onClick={(e) => e.stopPropagation()}
            className="shrink-0"
          >
            <Avatar name={video.username} src={video.profile_pic_url} size={38} />
          </Link>
          <div className="min-w-0">
            <h3 className="line-clamp-2 font-display text-[1rem] font-semibold leading-snug transition-colors group-hover:text-ember">
              <SafeTitle item={video} />
            </h3>
            <p className="mt-0.5 text-[0.8125rem] text-muted">
              {video.username} · {timeAgo(video.created_at)}
            </p>
            <CommunityTag communityId={video.community_id} className="mt-1.5" />
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
