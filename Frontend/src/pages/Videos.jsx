import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, Clapperboard, Eye, MessageCircle, Share2, Volume2, VolumeX } from 'lucide-react';
import { useRecordView, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import LikeButton from '../components/video/LikeButton.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, WakeNote } from '../components/ui/bits.jsx';
import useSlowLoading from '../hooks/useSlowLoading.js';
import { THUMB, compact, timeAgo, timestamp, videoStream, videoThumbnail } from '../lib/format.js';
import { shareLink } from '../lib/share.js';
import { useMusic } from '../music/context.js';
import { useProfileLink } from '../profile/cardContext.js';

/* ═══════════════════════════════════════════════════════════════
   Videos as reels: one to a screen, scroll (or ↑ ↓, J K) to the next,
   and each one snaps into place. Only the reel on screen plays. Sound
   is one switch for all of them; turning it on pauses the site music so
   the two never play over each other.
   `?v=<id>` opens at that video (the feed's reel shelf links here).
   ═══════════════════════════════════════════════════════════════ */

function Reel({ video, active, sound, onSound, index, total }) {
  const ref = useRef(null);
  const { isAuthed } = useAuth();
  const recordView = useRecordView();
  const counted = useRef(false);
  const [paused, setPaused] = useState(false);
  const name = video.username || 'unknown';
  const card = useProfileLink(video.user_id);

  // Play only while on screen; rewind when it leaves.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (active) {
      el.play().catch(() => {});
      if (!counted.current && isAuthed) {
        counted.current = true;
        recordView.mutate(video.id);
      }
    } else {
      el.pause();
      el.currentTime = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const togglePlay = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPaused(false);
    } else {
      el.pause();
      setPaused(true);
    }
  };

  const side =
    'flex flex-col items-center gap-1 text-[12px] font-semibold text-soft [&>span:first-child]:flex [&>span:first-child]:h-12 [&>span:first-child]:w-12 [&>span:first-child]:items-center [&>span:first-child]:justify-center [&>span:first-child]:rounded-full [&>span:first-child]:bg-panel [&>span:first-child]:transition-colors hover:[&>span:first-child]:bg-hover';

  return (
    <section data-reel={index} className="flex h-[100dvh] snap-start snap-always items-center justify-center gap-4 py-4 md:py-6">
      <div className="relative h-full max-h-[880px] w-full max-w-[min(100%,calc((100dvh-3rem)*9/16))] overflow-hidden bg-black md:rounded-md md:border-2 md:border-text/80 md:shadow-[8px_8px_0_var(--color-accent)]">
        <video
          ref={ref}
          src={videoStream(video.video_url)}
          poster={videoThumbnail(video.video_url, THUMB.full)}
          muted={!sound}
          loop
          playsInline
          preload={active ? 'auto' : 'metadata'}
          onClick={togglePlay}
          className="h-full w-full cursor-pointer object-contain"
        />

        {paused && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/60 text-white">▶</span>
          </span>
        )}

        {/* Panel number and sound, top */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
          <span className="rounded-sm bg-black/60 px-2 py-1 text-[10px] font-semibold tracking-[0.24em] text-accent">
            #{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={onSound}
            aria-label={sound ? 'Mute' : 'Sound on'}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
          >
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>

        {/* Who and what, bottom; a flat dark band, no gradient */}
        <div className="absolute inset-x-0 bottom-0 bg-black/55 p-4 text-white">
          <Link to={card.to} onClick={card.onClick} className="flex items-center gap-2.5">
            <span className="cut block">
              <Avatar name={name} src={video.profile_pic_url} size={36} className="!rounded-none" />
            </span>
            <span className="font-semibold">{name}</span>
            <span className="text-[12px] text-white/60">· {timeAgo(video.created_at)}</span>
          </Link>
          <Link to={`/watch/${video.id}`} className="mt-2 block font-display text-[19px] leading-tight hover:underline">
            {video.title}
          </Link>
          {video.description && <p className="mt-1 line-clamp-2 text-[13.5px] text-white/75">{video.description}</p>}
        </div>

        {/* Actions sit inside the frame on phones */}
        <div className="absolute bottom-36 right-3 flex flex-col gap-4 md:hidden">
          <LikeButton videoId={video.id} className="!h-12 !w-12 !justify-center !rounded-full !bg-black/60 !px-0 !text-white" />
          <Link to={`/watch/${video.id}#comments`} aria-label="Comments" className="flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-white">
            <MessageCircle size={20} />
          </Link>
        </div>
      </div>

      {/* Actions beside the frame on wider screens */}
      <div className="hidden flex-col gap-5 self-end pb-8 md:flex">
        <LikeButton videoId={video.id} size="lg" className="!flex-col !gap-1 !h-auto !px-0 !bg-transparent hover:!bg-transparent [&>span:first-child]:flex [&>span:first-child]:h-12 [&>span:first-child]:w-12 [&>span:first-child]:items-center [&>span:first-child]:justify-center [&>span:first-child]:rounded-full [&>span:first-child]:bg-panel" />
        <Link to={`/watch/${video.id}#comments`} className={side}>
          <span>
            <MessageCircle size={21} />
          </span>
          <span>{video.comments > 0 ? compact(video.comments) : 'Talk'}</span>
        </Link>
        <span className={side}>
          <span>
            <Eye size={21} />
          </span>
          <span>{compact(video.views)}</span>
        </span>
        <button type="button" onClick={() => shareLink(`/watch/${video.id}`, video.title)} className={side}>
          <span>
            <Share2 size={20} />
          </span>
          <span>Share</span>
        </button>
      </div>
    </section>
  );
}

export default function Videos() {
  const { isAuthed } = useAuth();
  const { data = [], isLoading, isError, refetch } = useVideos();
  const slow = useSlowLoading(isLoading);
  const [params] = useSearchParams();
  const music = useMusic();
  const scroller = useRef(null);
  const [current, setCurrent] = useState(0);
  const [sound, setSound] = useState(false);

  const videos = useMemo(() => [...data].sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at)), [data]);
  const startId = params.get('v');

  // Which reel is on screen.
  useEffect(() => {
    const root = scroller.current;
    if (!root || !videos.length) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setCurrent(Number(e.target.dataset.reel));
        });
      },
      { root, threshold: 0.6 }
    );
    root.querySelectorAll('[data-reel]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [videos.length]);

  // Opened from the feed's shelf: start at that video.
  useEffect(() => {
    if (!startId || !videos.length) return;
    const i = videos.findIndex((v) => v.id === startId);
    if (i > 0) scroller.current?.querySelector(`[data-reel="${i}"]`)?.scrollIntoView({ block: 'start' });
  }, [startId, videos]);

  const goTo = useCallback((i) => {
    scroller.current?.querySelector(`[data-reel="${i}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable]')) return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        goTo(Math.min(videos.length - 1, current + 1));
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        goTo(Math.max(0, current - 1));
      } else if (e.key === 'm') setSound((s) => !s);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, videos.length, goTo]);

  const toggleSound = () => {
    setSound((s) => {
      // Reels with sound and the site's music never play together.
      if (!s && music?.playing) music.toggle();
      return !s;
    });
  };

  if (isLoading || isError || !videos.length) {
    return (
      <div className="mx-auto max-w-[680px] px-4 pt-10">
        {slow && <WakeNote />}
        {isLoading ? (
          <div className="skeleton mx-auto aspect-[9/16] h-[80dvh] rounded-md" />
        ) : isError ? (
          <EmptyState icon={Clapperboard} title="Videos didn’t load" body="Check your connection and try again." action={<Button onClick={() => refetch()}>Try again</Button>} />
        ) : (
          <EmptyState
            icon={Clapperboard}
            title="No reels yet"
            body="Upload the first one. Straight from your phone works."
            action={isAuthed ? <Button to="/upload-video">Upload a video</Button> : null}
          />
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <div ref={scroller} className="h-[100dvh] snap-y snap-mandatory overflow-y-auto overscroll-contain px-2 [scrollbar-width:none]" data-lenis-prevent>
        {videos.map((v, i) => (
          <Reel
            key={v.id}
            video={v}
            index={i}
            total={videos.length}
            active={i === current}
            sound={sound}
            onSound={toggleSound}
          />
        ))}
      </div>

      {/* Up / down, for the mouse */}
      <div className="absolute right-5 top-1/2 hidden -translate-y-1/2 flex-col gap-2 lg:flex">
        <button
          type="button"
          onClick={() => goTo(Math.max(0, current - 1))}
          disabled={current === 0}
          aria-label="Previous reel"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-soft transition-colors hover:border-accent hover:text-accent disabled:opacity-30"
        >
          <ChevronUp size={20} />
        </button>
        <button
          type="button"
          onClick={() => goTo(Math.min(videos.length - 1, current + 1))}
          disabled={current === videos.length - 1}
          aria-label="Next reel"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-soft transition-colors hover:border-accent hover:text-accent disabled:opacity-30"
        >
          <ChevronDown size={20} />
        </button>
      </div>
    </div>
  );
}
