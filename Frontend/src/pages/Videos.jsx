import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, Clapperboard, Eye, MessageCircle, Share2, Volume2, VolumeX } from 'lucide-react';
import { useRecordView, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import LikeButton from '../components/video/LikeButton.jsx';
import Comments from '../components/video/Comments.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, WakeNote } from '../components/ui/bits.jsx';
import useSlowLoading from '../hooks/useSlowLoading.js';
import { THUMB, compact, timeAgo, timestamp, videoStream, videoThumbnail } from '../lib/format.js';
import { shareLink } from '../lib/share.js';
import { useMusic } from '../music/context.js';
import { useProfileLink } from '../profile/cardContext.js';
import SpoilerGate, { SafeTitle, SpoilerChip, SpoilerCover } from '../components/spoiler/SpoilerGate.jsx';
import { useSpoiler } from '../components/spoiler/useSpoiler.js';

/* ═══════════════════════════════════════════════════════════════
   Videos as reels: one to a screen, scroll (or ↑ ↓, J K) to the next,
   and each one snaps into place. Only the reel on screen plays. Sound
   is one switch for all of them; turning it on pauses the site music so
   the two never play over each other.
   `?v=<id>` opens at that video (the feed's reel shelf links here).
   ═══════════════════════════════════════════════════════════════ */

// Reel width follows the screen height (9:16), capped at 495px (= 880px tall).
// Written out in full so the scroller beside the side columns can size to it.
const REEL_W = 'md:w-[min(100%,calc((100dvh-3rem)*9/16),30.9375rem)]';
const SCROLLER_W = 'xl:w-[calc(min((100dvh-3rem)*9/16,30.9375rem)+5.25rem)]';

const pad = (n) => String(n).padStart(2, '0');

// Wide enough for the talk column? Checked so phones don't fetch comments
// for a column they never show (every request costs Worker CPU).
const WIDE = '(min-width: 1280px)';
const subscribeWide = (cb) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches);

const roundBtn =
  'flex h-10 w-10 items-center justify-center rounded-full border border-line text-soft transition-colors hover:border-accent hover:text-accent disabled:opacity-30 disabled:hover:border-line disabled:hover:text-soft';

/* Left column: the reels coming after this one, like the next panels on a
   page. Click one to jump there. */
function UpNext({ videos, current, onPick }) {
  const next = videos.slice(current + 1, current + 5);
  return (
    <aside className="hidden w-[14.375rem] shrink-0 flex-col py-8 2xl:flex">
      <h2 className="mb-4 flex items-center gap-3 text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-subtle">
        Next up <span className="h-px flex-1 bg-line" />
      </h2>
      {next.length ? (
        <ol className="space-y-3">
          {next.map((v, i) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => onPick(current + 1 + i)}
                className="group flex w-full gap-3 rounded-md p-1.5 text-left transition-colors hover:bg-hover/60"
              >
                <span className="relative block aspect-[9/16] w-[4rem] rounded-md shrink-0 overflow-hidden bg-elevated">
                  <SpoilerCover item={v}>
                    <img src={videoThumbnail(v.video_url, THUMB.small)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </SpoilerCover>
                </span>
                <span className="min-w-0 pt-0.5">
                  <span className="block text-[0.6875rem] font-semibold tracking-[0.2em] text-accent">#{pad(current + 2 + i)}</span>
                  <span className="mt-1 line-clamp-2 block text-[0.9375rem] font-medium leading-snug text-text group-hover:text-accent"><SafeTitle item={v} /></span>
                  <span className="mt-1 block truncate text-[0.8125rem] text-subtle">{v.username}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[0.875rem] text-muted">That’s the last reel. Yours could be next.</p>
      )}

      <p className="mt-auto text-[0.7812rem] leading-relaxed text-subtle">
        <kbd className="rounded border border-line px-1.5 py-0.5 text-[0.6875rem]">↑</kbd>{' '}
        <kbd className="rounded border border-line px-1.5 py-0.5 text-[0.6875rem]">↓</kbd> or J K to move ·{' '}
        <kbd className="rounded border border-line px-1.5 py-0.5 text-[0.6875rem]">M</kbd> sound
      </p>
    </aside>
  );
}

/* Right column: who made the reel on screen, what it is, and the talk
   under it, so comments don't need a separate page. */
function ReelTalk({ video, index, total, onPrev, onNext }) {
  const name = video.username || 'unknown';
  const card = useProfileLink(video.user_id);
  const { locked } = useSpoiler(video);
  return (
    <aside className="hidden w-[23.75rem] shrink-0 flex-col py-6 xl:flex 2xl:w-[26.875rem]">
      <div className="flex items-center gap-2">
        <span className="text-[0.75rem] font-semibold tracking-[0.24em] text-accent">
          #{pad(index + 1)} <span className="text-subtle">/ {pad(total)}</span>
        </span>
        <span className="h-px flex-1 bg-line" />
        <button type="button" onClick={onPrev} disabled={index === 0} aria-label="Previous reel" className={roundBtn}>
          <ChevronUp size={18} />
        </button>
        <button type="button" onClick={onNext} disabled={index === total - 1} aria-label="Next reel" className={roundBtn}>
          <ChevronDown size={18} />
        </button>
      </div>

      <Link to={card.to} onClick={card.onClick} className="group mt-6 flex items-center gap-3">
        <span className="rounded-full block">
          <Avatar name={name} src={video.profile_pic_url} size={48} />
        </span>
        <span>
          <span className="block text-[1.0625rem] font-semibold group-hover:text-accent">{name}</span>
          <span className="block text-[0.8125rem] text-subtle">{timeAgo(video.created_at)}</span>
        </span>
      </Link>

      <SpoilerChip spoiler={video.spoiler} className="mt-4" />
      {locked ? (
        <p className="mt-4 text-[0.9375rem] text-muted">Title, details and talk are hidden until you’ve seen this one.</p>
      ) : (
      <>
      <Link to={`/watch/${video.id}`} className="mt-4 block font-display text-[1.625rem] font-semibold leading-tight hover:text-accent">
        {video.title}
      </Link>
      {video.description && <p className="mt-2 line-clamp-4 whitespace-pre-line text-[0.9375rem] leading-relaxed text-soft">{video.description}</p>}
      <p className="mt-3 flex items-center gap-1.5 text-[0.8438rem] text-muted">
        <Eye size={14} /> {compact(video.views)} views
      </p>

      <div className="mt-5 min-h-0 flex-1 overflow-y-auto border-t border-line pr-1 pt-5 [scrollbar-width:thin]" data-lenis-prevent>
        <Comments key={video.id} videoId={video.id} />
      </div>
      </>
      )}
    </aside>
  );
}

function Reel({ video, active, sound, onSound, index, total }) {
  const ref = useRef(null);
  const { isAuthed } = useAuth();
  const recordView = useRecordView();
  const counted = useRef(false);
  const [paused, setPaused] = useState(false);
  const name = video.username || 'unknown';
  const card = useProfileLink(video.user_id);
  const { locked } = useSpoiler(video);

  // Play only while on screen (and not behind a spoiler); rewind when it leaves.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (active && !locked) {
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
  }, [active, locked]);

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
    'flex flex-col items-center gap-1 text-[0.75rem] font-semibold text-soft [&>span:first-child]:flex [&>span:first-child]:h-12 [&>span:first-child]:w-12 [&>span:first-child]:items-center [&>span:first-child]:justify-center [&>span:first-child]:rounded-full [&>span:first-child]:bg-panel [&>span:first-child]:transition-colors hover:[&>span:first-child]:bg-hover';

  return (
    <section data-reel={index} className="flex h-[100dvh] snap-start snap-always items-center justify-center gap-4 py-4 md:py-6">
      <div className={`relative h-full max-h-[55rem] w-full overflow-hidden bg-black md:rounded-md md:border-2 md:border-text/80 md:shadow-[0.5rem_8px_0_var(--color-accent)] ${REEL_W}`}>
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

        {locked && (
          <SpoilerGate item={video} media poster={videoThumbnail(video.video_url, THUMB.full)} className="!absolute inset-0 z-10 !aspect-auto" />
        )}

        {paused && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/60 text-white">▶</span>
          </span>
        )}

        {/* Panel number and sound, top */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
          <span className="rounded-sm bg-black/60 px-2 py-1 text-[0.625rem] font-semibold tracking-[0.24em] text-accent">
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

        {/* Who and what, bottom; a flat dark band, no gradient. On wide
            screens this moves out into the talk column beside the reel. */}
        <div className="absolute inset-x-0 bottom-0 bg-black/55 p-4 text-white xl:hidden">
          <Link to={card.to} onClick={card.onClick} className="flex items-center gap-2.5">
            <span className="rounded-full block">
              <Avatar name={name} src={video.profile_pic_url} size={36} />
            </span>
            <span className="font-semibold">{name}</span>
            <span className="text-[0.75rem] text-white/60">· {timeAgo(video.created_at)}</span>
          </Link>
          <Link to={`/watch/${video.id}`} className="mt-2 block font-display text-[1.1875rem] leading-tight hover:underline">
            {locked ? 'Spoiler' : video.title}
          </Link>
          {video.description && !locked && <p className="mt-1 line-clamp-2 text-[0.8438rem] text-white/75">{video.description}</p>}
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
  const wide = useWide();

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
      <div className="mx-auto max-w-[42.5rem] px-4 pt-10">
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
    <div className="relative flex h-[100dvh] justify-center gap-8 xl:px-6">
      <UpNext videos={videos} current={current} onPick={goTo} />

      <div
        ref={scroller}
        className={`h-full w-full snap-y snap-mandatory overflow-y-auto overscroll-contain px-2 [scrollbar-width:none] xl:shrink-0 xl:px-0 ${SCROLLER_W}`}
        data-lenis-prevent
      >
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

      {wide && <ReelTalk
        video={videos[current] || videos[0]}
        index={current}
        total={videos.length}
        onPrev={() => goTo(Math.max(0, current - 1))}
        onNext={() => goTo(Math.min(videos.length - 1, current + 1))}
      />}

      {/* Up / down for the mouse on mid-size screens; wider ones have them in the talk column */}
      <div className="absolute right-5 top-1/2 hidden -translate-y-1/2 flex-col gap-2 lg:flex xl:hidden">
        <button type="button" onClick={() => goTo(Math.max(0, current - 1))} disabled={current === 0} aria-label="Previous reel" className={roundBtn}>
          <ChevronUp size={20} />
        </button>
        <button
          type="button"
          onClick={() => goTo(Math.min(videos.length - 1, current + 1))}
          disabled={current === videos.length - 1}
          aria-label="Next reel"
          className={roundBtn}
        >
          <ChevronDown size={20} />
        </button>
      </div>
    </div>
  );
}
