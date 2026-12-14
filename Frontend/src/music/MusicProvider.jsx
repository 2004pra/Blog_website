import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Pause, Play, SkipBack, SkipForward, Volume2, X } from 'lucide-react';
import { MusicContext } from './context.js';
import { TRACKS } from './tracks.js';

/* ═══════════════════════════════════════════════════════════════
   Music for the whole site, from YouTube.

   The player lives here, above the routes, so a song keeps playing
   while the reader moves between pages.

   It starts by itself a moment after the page has loaded, muted, because
   browsers block sound until the reader has pressed something. The sound
   comes on with the first click, tap or key press anywhere. YouTube's terms want the player on screen while it
   plays, so it sits in a card in the corner (full or minimised) rather
   than hidden. Closing the card stops the music for the rest of the
   visit.
   ═══════════════════════════════════════════════════════════════ */

const OFF_KEY = 'koma-music-off'; // sessionStorage: closed during this visit
const VOLUME = 60;

let apiPromise = null;
function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        resolve(window.YT);
      };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      document.head.appendChild(s);
    });
  }
  return apiPromise;
}

const readStore = (store, key) => {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
};
const writeStore = (store, key, value) => {
  try {
    if (value == null) store.removeItem(key);
    else store.setItem(key, value);
  } catch {
    /* private mode: nothing to remember */
  }
};

export default function MusicProvider({ children }) {
  const host = useRef(null);
  const player = useRef(null);
  const ready = useRef(false);
  const wantSound = useRef(false);
  const triedSound = useRef(false);
  const index = useRef(0);
  const [open, setOpen] = useState(false);
  // Always opens as the small card; the reader can expand it.
  const [mini, setMini] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [title, setTitle] = useState('');

  // A song from outside the playlist (a profile's theme song) waiting
  // for the player to exist.
  const pending = useRef(null);
  const [songId, setSongId] = useState('');

  const play = useCallback((i) => {
    index.current = (i + TRACKS.length) % TRACKS.length;
    player.current?.loadVideoById?.(TRACKS[index.current]);
  }, []);

  // Turn the sound on. Safe to call before the player is ready: it is
  // remembered and applied once it is.
  const sound = useCallback(() => {
    wantSound.current = true;
    const p = player.current;
    if (!ready.current || !p) return;
    p.unMute();
    p.setVolume(VOLUME);
    if (p.getPlayerState() !== window.YT.PlayerState.PLAYING) p.playVideo();
    setMuted(false);
    // The browser can still refuse and pause it. Then go back to playing
    // muted and wait for the next touch, rather than sit there paused.
    setTimeout(() => {
      const { PLAYING, BUFFERING } = window.YT.PlayerState;
      const state = p.getPlayerState?.();
      if (state === PLAYING || state === BUFFERING) {
        if (p.isMuted?.()) setMuted(true);
        return;
      }
      p.mute();
      p.playVideo();
      setMuted(true);
    }, 700);
  }, []);

  // Start by itself once the page has settled, unless it was closed
  // earlier in this visit. Waiting keeps YouTube's script off the
  // critical path.
  useEffect(() => {
    if (TRACKS.length === 0 || readStore(sessionStorage, OFF_KEY)) return undefined;
    const id = setTimeout(() => setOpen(true), 1800);
    return () => clearTimeout(id);
  }, []);

  // The first touch anywhere on the page brings the sound in. Presses on
  // the music controls are left to their own handlers.
  useEffect(() => {
    if (!open || !muted) return undefined;
    const onTouch = (e) => {
      if (e.target instanceof Element && e.target.closest('[data-music]')) return;
      sound();
    };
    // On phones a touch only counts as a real press when the finger
    // lifts, so pointerup, touchend and click are listened to as well.
    const events = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
    const opts = { capture: true, passive: true };
    events.forEach((name) => window.addEventListener(name, onTouch, opts));
    return () => events.forEach((name) => window.removeEventListener(name, onTouch, opts));
  }, [open, muted, sound]);

  // Build the player the first time the card opens.
  useEffect(() => {
    if (!open || player.current || !host.current || TRACKS.length === 0) return undefined;
    let cancelled = false;
    loadYouTube().then((YT) => {
      if (cancelled || player.current) return;
      player.current = new YT.Player(host.current, {
        width: '100%',
        height: '100%',
        videoId: pending.current || TRACKS[index.current],
        // Always starts muted: that is the one kind of autoplay every
        // browser allows. Trying with sound first left the player stuck
        // on pause whenever the browser refused.
        playerVars: { autoplay: 1, mute: 1, playsinline: 1, rel: 0, modestbranding: 1 },
        events: {
          onReady: (e) => {
            ready.current = true;
            e.target.mute();
            e.target.setVolume(VOLUME);
            e.target.playVideo();
            // Already pressed something on the page: sound straight away.
            if (wantSound.current || navigator.userActivation?.hasBeenActive) sound();
          },
          onStateChange: (e) => {
            const YTState = window.YT.PlayerState;
            setPlaying(e.data === YTState.PLAYING);
            if (e.data === YTState.PLAYING) {
              setTitle(e.target.getVideoData()?.title || '');
              setSongId(e.target.getVideoData()?.video_id || '');
              setMuted(e.target.isMuted());
              // Once it is safely playing, try the sound once. Chrome allows
              // it on sites where the reader often listens with sound; where
              // it does not, sound() puts it back to playing muted.
              if (!triedSound.current) {
                triedSound.current = true;
                if (e.target.isMuted()) sound();
              }
            }
            // One song ends, the next begins; the list loops.
            if (e.data === YTState.ENDED) play(index.current + 1);
          },
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [open, play, sound]);

  const toggle = useCallback(() => {
    if (!open) {
      writeStore(sessionStorage, OFF_KEY, null);
      wantSound.current = true;
      setOpen(true);
      if (ready.current) sound();
      return;
    }
    const p = player.current;
    if (!ready.current || !p) {
      wantSound.current = true;
      return;
    }
    if (p.isMuted()) {
      sound();
      return;
    }
    if (p.getPlayerState() === window.YT.PlayerState.PLAYING) p.pauseVideo();
    else p.playVideo();
  }, [open, sound]);

  const close = useCallback(() => {
    player.current?.stopVideo?.();
    writeStore(sessionStorage, OFF_KEY, '1');
    setPlaying(false);
    setOpen(false);
  }, []);

  const toggleMini = useCallback(() => setMini((m) => !m), []);

  const next = useCallback(() => {
    play(index.current + 1);
    sound();
  }, [play, sound]);
  const prev = useCallback(() => {
    play(index.current - 1);
    sound();
  }, [play, sound]);

  // Play one particular song now (a profile's theme). When it ends the
  // site's playlist carries on. `quiet` is for starts nobody pressed for:
  // they respect a player the reader closed during this visit.
  const playSong = useCallback(
    (id, { quiet = false } = {}) => {
      if (!id) return;
      if (quiet && readStore(sessionStorage, OFF_KEY)) return;
      if (!quiet) {
        writeStore(sessionStorage, OFF_KEY, null);
        wantSound.current = true;
      }
      if (ready.current && player.current) {
        player.current.loadVideoById(id);
        if (!quiet) sound();
      } else pending.current = id;
      setOpen(true);
    },
    [sound]
  );

  const audible = playing && !muted;
  const value = useMemo(
    () => ({
      open,
      playing: audible,
      title,
      songId,
      toggle,
      close,
      next,
      prev,
      playSong,
      enabled: TRACKS.length > 0,
    }),
    [open, audible, title, songId, toggle, close, next, prev, playSong]
  );

  const btn =
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-soft transition-colors hover:bg-accent/15 hover:text-accent';
  const mainBtn =
    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition-colors hover:bg-accent-hi';
  const PlayIcon = audible ? Pause : muted && playing ? Volume2 : Play;
  const playLabel = audible ? 'Pause' : muted && playing ? 'Turn sound on' : 'Play';

  return (
    <MusicContext.Provider value={value}>
      {children}

      {/* The card. Kept mounted once used, so the player survives being
          minimised or hidden. The video box is the same element in both
          sizes (only its classes change), so the song never restarts. */}
      <div
        data-music
        className={`fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-3 z-[70] overflow-hidden border border-accent/30 bg-[#16110e]/95 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.8),0_0_40px_-16px_rgba(255,107,53,0.6)] backdrop-blur-md transition-[opacity,transform] duration-300 md:bottom-4 md:right-4 ${
          mini ? 'flex w-[264px] items-center gap-2.5 rounded-full p-1.5 pr-2' : 'flex w-[220px] flex-col rounded-[6px]'
        } ${open ? 'translate-y-0 opacity-100' : 'pointer-events-none invisible translate-y-3 opacity-0'}`}
        aria-hidden={!open}
      >
        {!mini && (
          <div className="flex items-center gap-2 px-3 pb-2 pt-3">
            <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-accent">Now playing</span>
            <button type="button" onClick={toggleMini} aria-label="Minimise player" className="ml-auto text-subtle transition-colors hover:text-text">
              <Minimize2 size={14} />
            </button>
            <button type="button" onClick={close} aria-label="Stop music" className="text-subtle transition-colors hover:text-text">
              <X size={15} />
            </button>
          </div>
        )}

        <div className={mini ? 'h-11 w-11 shrink-0 overflow-hidden rounded-full bg-black' : 'aspect-square w-full bg-black'}>
          <div ref={host} />
        </div>

        {mini ? (
          <>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium leading-tight text-soft" title={title}>
                {title || 'Loading…'}
              </p>
              <p className="truncate text-[10px] leading-tight text-subtle">
                {muted && playing ? 'Tap anywhere for sound' : 'on YouTube'}
              </p>
            </div>
            <button type="button" onClick={toggle} aria-label={playLabel} className={`${mainBtn} !h-8 !w-8`}>
              <PlayIcon size={14} className={PlayIcon === Play ? 'translate-x-px' : ''} />
            </button>
            <button type="button" onClick={toggleMini} aria-label="Expand player" className="text-subtle transition-colors hover:text-text">
              <Maximize2 size={14} />
            </button>
            <button type="button" onClick={close} aria-label="Stop music" className="text-subtle transition-colors hover:text-text">
              <X size={15} />
            </button>
          </>
        ) : (
          <>
            <p className="truncate px-3 pt-2.5 text-[13px] font-medium text-soft" title={title}>
              {title || 'Loading…'}
            </p>
            {muted && playing && <p className="px-3 text-[11px] text-accent">Tap anywhere for sound</p>}
            <div className="flex items-center justify-center gap-2 pb-3 pt-1.5">
              <button type="button" onClick={prev} aria-label="Previous song" className={btn}>
                <SkipBack size={15} />
              </button>
              <button type="button" onClick={toggle} aria-label={playLabel} className={mainBtn}>
                <PlayIcon size={16} className={PlayIcon === Play ? 'translate-x-px' : ''} />
              </button>
              <button type="button" onClick={next} aria-label="Next song" className={btn}>
                <SkipForward size={15} />
              </button>
            </div>
          </>
        )}
      </div>
    </MusicContext.Provider>
  );
}
