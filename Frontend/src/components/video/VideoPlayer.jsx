import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  THUMB,
  cn,
  formatDuration,
  isCompressedUpload,
  videoStream,
  videoThumbnail,
} from '../../lib/format.js';
import { touchScreen } from '../../lib/pointer.js';

// Only one video plays at a time across the whole app
let activeVideo = null;

const QUALITIES = [
  { id: 'auto', label: 'Auto' },
  { id: 'high', label: 'HD' },
  { id: 'saver', label: 'Data saver' },
];

const CONTROLS_HIDE_MS = 2800;

// `preload` defaults to "none" so a feed full of players costs nothing until
// someone presses play. The watch page passes "metadata" — one video, and the
// duration is worth the few KB.
export default function VideoPlayer({
  video,
  onFirstPlay,
  className = '',
  rounded = 'rounded-md',
  autoPlay = false,
  preload = 'none',
}) {
  const wrapRef = useRef(null);
  const videoRef = useRef(null);
  const firedRef = useRef(false);
  const startingRef = useRef(false); // a play() is in flight
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [quality, setQuality] = useState('auto');
  const [menuOpen, setMenuOpen] = useState(false);
  const [flash, setFlash] = useState(null); // little feedback bubble: "+5s", "Paused"…
  // Between asking to play and the first frame actually moving. On a phone
  // with preload="none" that can take a second or two; without a spinner it
  // looks like the tap did nothing, and the next tap paused it again.
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  // Cloudinary makes each stream version on first request and answers
  // 423 Locked until it is ready. Then play the original upload instead.
  const [useOriginal, setUseOriginal] = useState(false);
  const resumeRef = useRef(false);
  // Phones have no hover, so controls show on tap and fade after a moment.
  const [controlsShown, setControlsShown] = useState(false);
  const hideTimer = useRef(null);

  const src = useOriginal ? video.video_url : videoStream(video.video_url, quality);

  // Pause when scrolled out of view
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting && videoRef.current && !videoRef.current.paused) videoRef.current.pause();
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onChange = () => {
      const current = document.fullscreenElement || document.webkitFullscreenElement;
      setFullscreen(Boolean(current) && current === wrapRef.current);
      if (!current) window.screen?.orientation?.unlock?.();
    };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const showControls = () => {
    setControlsShown(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsShown(false), CONTROLS_HIDE_MS);
  };

  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(() => setFlash(null), 650);
    return () => clearTimeout(t);
  }, [flash]);

  const toggle = async () => {
    const el = videoRef.current;
    if (!el) return;
    // Still starting up: a second tap must not cancel the first.
    if (startingRef.current) return;
    if (el.paused) {
      if (failed) {
        setFailed(false);
        el.load(); // try the source again from scratch
      }
      setLoading(true);
      startingRef.current = true;
      try {
        await el.play();
      } catch (err) {
        setLoading(false);
        startingRef.current = false;
        // AbortError just means a pause/source swap interrupted it.
        if (err?.name !== 'AbortError') setFailed(true);
      }
    } else {
      el.pause();
      setFlash({ icon: Pause, label: 'Paused' });
    }
  };

  const skip = (seconds) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.min(Math.max(0, el.currentTime + seconds), el.duration || 0);
    setFlash({ icon: seconds > 0 ? RotateCw : RotateCcw, label: `${seconds > 0 ? '+' : ''}${seconds}s` });
  };

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
  };

  // Android and desktop can make the whole player (with our controls)
  // fullscreen. iPhone Safari only allows the <video> itself, with its own
  // native controls — so that is the fallback.
  const toggleFullscreen = async () => {
    const wrap = wrapRef.current;
    const el = videoRef.current;
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        await (document.exitFullscreen?.() ?? document.webkitExitFullscreen?.());
        return;
      }
      if (wrap?.requestFullscreen) {
        await wrap.requestFullscreen();
        // Phones: turn sideways for a widescreen video. Fails quietly where unsupported.
        await window.screen?.orientation?.lock?.('landscape').catch(() => {});
      } else if (wrap?.webkitRequestFullscreen) {
        wrap.webkitRequestFullscreen();
      } else if (el?.webkitEnterFullscreen) {
        el.webkitEnterFullscreen();
      }
    } catch {
      /* not supported */
    }
  };

  const changeQuality = (id) => {
    const el = videoRef.current;
    const resumeAt = el?.currentTime || 0;
    const wasPlaying = el && !el.paused;
    setQuality(id);
    setUseOriginal(false);
    setMenuOpen(false);
    // Keep position after the source swaps
    requestAnimationFrame(() => {
      const next = videoRef.current;
      if (!next) return;
      const restore = () => {
        next.currentTime = resumeAt;
        if (wasPlaying) next.play().catch(() => {});
        next.removeEventListener('loadedmetadata', restore);
      };
      next.addEventListener('loadedmetadata', restore);
    });
  };

  const onKeyDown = (e) => {
    const keys = {
      ' ': toggle,
      k: toggle,
      ArrowRight: () => skip(5),
      ArrowLeft: () => skip(-5),
      m: toggleMute,
      f: toggleFullscreen,
    };
    const action = keys[e.key];
    if (action) {
      e.preventDefault();
      action();
    }
  };

  const progress = duration ? (time / duration) * 100 : 0;

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className={cn(
        'group/player relative aspect-video w-full overflow-hidden bg-black outline-none',
        fullscreen ? 'rounded-none' : rounded,
        className
      )}
    >
      <video
        ref={videoRef}
        src={src}
        poster={videoThumbnail(video.video_url, THUMB.full)}
        preload={preload}
        playsInline
        autoPlay={autoPlay}
        controlsList="nodownload noplaybackrate"
        disablePictureInPicture
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => {
          // On a phone the first tap on a playing video brings the controls
          // back instead of pausing — like every other video app.
          if (touchScreen && playing && !controlsShown) showControls();
          else toggle();
        }}
        onDoubleClick={toggleFullscreen}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration || 0);
          if (resumeRef.current) {
            resumeRef.current = false;
            setLoading(true);
            startingRef.current = true;
            e.currentTarget.play().catch(() => {
              startingRef.current = false;
              setLoading(false);
            });
          }
        }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime || 0)}
        onPlay={(e) => {
          if (activeVideo && activeVideo !== e.currentTarget) activeVideo.pause();
          activeVideo = e.currentTarget;
          setPlaying(true);
          setStarted(true);
          if (!firedRef.current) {
            firedRef.current = true;
            onFirstPlay?.();
          }
        }}
        onPlaying={() => {
          startingRef.current = false;
          setLoading(false);
        }}
        onWaiting={() => setLoading(true)}
        onError={() => {
          // A stream version that isn't ready yet (423) or failed: fall back
          // to the original upload once, and carry on playing if we were.
          if (!useOriginal && src !== video.video_url) {
            resumeRef.current = startingRef.current || playing;
            startingRef.current = false;
            setUseOriginal(true);
            return;
          }
          startingRef.current = false;
          setLoading(false);
          setPlaying(false);
          setFailed(true);
        }}
        onPause={() => {
          startingRef.current = false;
          setLoading(false);
          setPlaying(false);
        }}
        onEnded={() => setPlaying(false)}
        className="h-full w-full object-contain"
      />

      {/* Starting up or buffering */}
      {loading && (
        <span className="pointer-events-none absolute inset-0 m-auto h-12 w-12 animate-spin rounded-full border-[3px] border-white/25 border-t-white" />
      )}

      {failed && !loading && (
        <span className="pointer-events-none absolute inset-x-0 top-4 mx-auto w-fit rounded-full bg-black/75 px-3 py-1.5 text-[13px] text-white">
          Couldn’t load the video. Tap to try again.
        </span>
      )}

      {/* Big play button before the first play / when paused */}
      <AnimatePresence>
        {!playing && !loading && (
          <motion.button
            type="button"
            onClick={toggle}
            aria-label="Play video"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.3 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            className={cn(
              'absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-black shadow-2xl backdrop-blur transition-transform hover:scale-110',
              started && 'h-14 w-14 bg-white/80'
            )}
          >
            <Play size={26} fill="currentColor" className="ml-1" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Feedback bubble */}
      <AnimatePresence>
        {flash && (
          <motion.div
            key={flash.label}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute left-1/2 top-6 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/70 px-3.5 py-1.5 text-sm font-semibold text-white backdrop-blur"
          >
            <flash.icon size={15} /> {flash.label}
          </motion.div>
        )}
      </AnimatePresence>

      {!started && duration > 0 && (
        <span className="pointer-events-none absolute bottom-3 right-3 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-semibold text-white">
          {formatDuration(duration)}
        </span>
      )}

      {/* Controls */}
      {started && (
        <div
          onPointerDownCapture={touchScreen ? showControls : undefined}
          className={cn(
            'absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 pb-2.5 pt-10 transition-opacity duration-300',
            !playing || menuOpen || controlsShown
              ? 'opacity-100'
              : touchScreen
                ? 'pointer-events-none opacity-0'
                : 'opacity-0 group-hover/player:opacity-100 group-focus-within/player:opacity-100'
          )}
        >
          <input
            type="range"
            min="0"
            max="100"
            step="0.1"
            value={progress}
            onChange={(e) => {
              const el = videoRef.current;
              if (el && duration) el.currentTime = (Number(e.target.value) / 100) * duration;
            }}
            aria-label="Seek"
            className="scrubber mb-2 w-full"
            style={{ '--progress': `${progress}%` }}
          />
          <div className="flex items-center gap-1 text-white">
            <button type="button" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15">
              {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
            </button>
            <button type="button" onClick={() => skip(-5)} aria-label="Back 5 seconds" className="hidden h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 sm:flex">
              <RotateCcw size={17} />
            </button>
            <button type="button" onClick={() => skip(5)} aria-label="Forward 5 seconds" className="hidden h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 sm:flex">
              <RotateCw size={17} />
            </button>
            <button type="button" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15">
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <span className="ml-1 text-xs tabular-nums text-white/85">
              {formatDuration(time)} / {formatDuration(duration)}
            </span>

            {/* Compressed uploads exist in one version only — nothing to pick. */}
            <div className={cn('relative ml-auto', isCompressedUpload(video.video_url) && 'invisible')}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Quality"
                aria-expanded={menuOpen}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15"
              >
                <Settings2 size={18} className={cn('transition-transform duration-300', menuOpen && 'rotate-90')} />
              </button>
              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.95 }}
                    className="absolute bottom-11 right-0 w-40 origin-bottom-right rounded-md border border-white/10 bg-black/85 p-1.5 backdrop-blur-xl"
                  >
                    <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">Quality</p>
                    {QUALITIES.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => changeQuality(q.id)}
                        className={cn(
                          'flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-sm hover:bg-white/10',
                          quality === q.id ? 'text-white' : 'text-white/70'
                        )}
                      >
                        {q.label}
                        {quality === q.id && <span className="h-1.5 w-1.5 rounded-full bg-ember" />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15">
              {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
