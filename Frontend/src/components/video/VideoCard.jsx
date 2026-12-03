import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { Play } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import { compact, timeAgo, videoStream, videoThumbnail } from '../../lib/format.js';

// Grid card: tilts toward the pointer and starts a silent preview on hover
export default function VideoCard({ video, index = 0, compactLayout = false }) {
  const ref = useRef(null);
  const [previewing, setPreviewing] = useState(false);
  const hoverTimer = useRef(null);

  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(py, [0, 1], [6, -6]), { stiffness: 200, damping: 20 });
  const rotateY = useSpring(useTransform(px, [0, 1], [-8, 8]), { stiffness: 200, damping: 20 });

  const onMove = (e) => {
    const rect = ref.current.getBoundingClientRect();
    px.set((e.clientX - rect.left) / rect.width);
    py.set((e.clientY - rect.top) / rect.height);
  };

  const onEnter = () => {
    hoverTimer.current = setTimeout(() => setPreviewing(true), 450);
  };

  const onLeave = () => {
    clearTimeout(hoverTimer.current);
    setPreviewing(false);
    px.set(0.5);
    py.set(0.5);
  };

  if (compactLayout) {
    return (
      <Link to={`/watch/${video.id}`} className="group flex gap-3 rounded-2xl p-1.5 transition-colors hover:bg-hover/60">
        <span className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-xl bg-elevated">
          <img
            src={videoThumbnail(video.video_url, 320)}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </span>
        <span className="min-w-0 py-0.5">
          <span className="line-clamp-2 font-display text-[14.5px] font-medium leading-snug">{video.title}</span>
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
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.55, delay: (index % 3) * 0.06, ease: [0.22, 1, 0.36, 1] }}
      style={{ perspective: 900 }}
    >
      <Link to={`/watch/${video.id}`} className="group block">
        <motion.div
          ref={ref}
          onPointerMove={onMove}
          onPointerEnter={onEnter}
          onPointerLeave={onLeave}
          style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
          className="relative aspect-video overflow-hidden rounded-[22px] border border-line bg-elevated shadow-lg shadow-black/20 transition-shadow duration-500 group-hover:shadow-2xl group-hover:shadow-brand/10"
        >
          <img
            src={videoThumbnail(video.video_url, 720)}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-spring)] group-hover:scale-[1.06]"
          />
          {previewing && (
            <video
              src={videoStream(video.video_url, 'saver')}
              muted
              autoPlay
              loop
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <span className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          {!previewing && (
            <span className="absolute inset-0 m-auto flex h-14 w-14 scale-75 items-center justify-center rounded-full bg-white/90 text-black opacity-0 shadow-xl transition-all duration-300 group-hover:scale-100 group-hover:opacity-100">
              <Play size={22} fill="currentColor" className="ml-0.5" />
            </span>
          )}
          <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
            {compact(video.views)} views
          </span>
        </motion.div>

        <div className="mt-3.5 flex gap-3 px-0.5">
          <Avatar name={video.username} src={video.profile_pic_url} size={38} />
          <div className="min-w-0">
            <h3 className="line-clamp-2 font-display text-[16px] font-semibold leading-snug transition-colors group-hover:text-brand">
              {video.title}
            </h3>
            <p className="mt-0.5 text-[13px] text-muted">
              {video.username} · {timeAgo(video.created_at)}
            </p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
