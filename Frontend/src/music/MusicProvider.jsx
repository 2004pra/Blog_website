import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ListMusic, Maximize2, Minimize2, Pause, Play, Plus, SkipBack, SkipForward, Volume2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../auth/context.js';
import { MusicContext } from './context.js';
import { TRACKS, youtubeId } from './tracks.js';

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
// localStorage, per account: songs the reader added, and the one to start with.
const mineKey = (uid) => `koma-music-mine:${uid}`;
const pickKey = (uid) => `koma-music-pick:${uid}`;
const readList = (key) => {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(list) ? list.filter((t) => t && typeof t.id === 'string') : [];
  } catch {
    return [];
  }
};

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
  const { user } = useAuth();
  const uid = user?.id || '';
  // Bumped after every write to localStorage so the lists below re-read it.
  const [saved, setSaved] = useState(0);
  const mine = useMemo(() => (uid ? readList(mineKey(uid)) : []), [uid, saved]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = useMemo(() => (uid ? readStore(localStorage, pickKey(uid)) : null), [uid, saved]); // eslint-disable-line react-hooks/exhaustive-deps
  // Signed out (the landing page): the site's list. Signed in: the site's
  // list plus the reader's own songs, starting from the one they picked.
  const list = useMemo(
    () => [...TRACKS, ...mine.filter((m) => !TRACKS.some((t) => t.id === m.id)).map((m) => ({ ...m, mine: true }))],
    [mine]
  );
  const listRef = useRef(list);
  const pickRef = useRef(pick);
  const namedRef = useRef(null);
  useEffect(() => {
    listRef.current = list;
    pickRef.current = pick;
  }, [list, pick]);
  const [showList, setShowList] = useState(false);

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
    const songs = listRef.current;
    index.current = (i + songs.length) % songs.length;
    player.current?.loadVideoById?.(songs[index.current].id);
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
      const songs = listRef.current;
      index.current = Math.max(0, songs.findIndex((t) => t.id === pickRef.current));
      player.current = new YT.Player(host.current, {
        width: '100%',
        height: '100%',
        videoId: pending.current || songs[index.current].id,
        // Always starts muted: that is the one kind of autoplay every
        // browser allows. Trying with sound first left the player stuck
        // on pause whenever the browser refused.
        // No YouTube controls: our buttons drive it. Their settings and
        // account menus would show the viewer's own Google account.
        playerVars: { autoplay: 1, mute: 1, playsinline: 1, rel: 0, modestbranding: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3 },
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
              const data = e.target.getVideoData() || {};
              setTitle(data.title || '');
              setSongId(data.video_id || '');
              namedRef.current?.(data.video_id, data.title);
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

  // Keep the playlist position in step with whatever is playing.
  useEffect(() => {
    const at = list.findIndex((t) => t.id === songId);
    if (at >= 0) index.current = at;
  }, [songId, list]);

  // Songs the reader added get their YouTube title the first time they play.
  useEffect(() => {
    namedRef.current = (id, name) => {
      if (!uid || !id || !name) return;
      const songs = readList(mineKey(uid));
      const song = songs.find((t) => t.id === id);
      if (!song || song.title) return;
      song.title = name;
      writeStore(localStorage, mineKey(uid), JSON.stringify(songs));
      setSaved((n) => n + 1);
    };
  }, [uid]);

  // Play a song from the list now; it also starts the next visit.
  const choose = useCallback(
    (id) => {
      if (uid) {
        writeStore(localStorage, pickKey(uid), id);
        setSaved((n) => n + 1);
      }
      wantSound.current = true;
      if (ready.current && player.current) {
        player.current.loadVideoById(id);
        sound();
      } else pending.current = id;
    },
    [uid, sound]
  );

  const addSong = useCallback(
    (link) => {
      const id = youtubeId(link);
      if (!id) {
        toast.error('That is not a YouTube link');
        return false;
      }
      const songs = readList(mineKey(uid));
      if (!TRACKS.some((t) => t.id === id) && !songs.some((t) => t.id === id)) {
        writeStore(localStorage, mineKey(uid), JSON.stringify([...songs, { id, title: '' }].slice(-50)));
      }
      choose(id);
      return true;
    },
    [uid, choose]
  );

  const removeSong = useCallback(
    (id) => {
      writeStore(localStorage, mineKey(uid), JSON.stringify(readList(mineKey(uid)).filter((t) => t.id !== id)));
      if (pickRef.current === id) writeStore(localStorage, pickKey(uid), null);
      setSaved((n) => n + 1);
    },
    [uid]
  );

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
        className={`fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3 z-[70] overflow-hidden border border-accent/30 bg-[#16110e]/95 shadow-[0_18px_50px_-0.75rem_rgba(0,0,0,0.8),0_0_40px_-1rem_rgba(255,107,53,0.6)] backdrop-blur-md transition-[opacity,transform] duration-300 md:bottom-4 md:right-4 ${
          mini ? 'flex w-[16.5rem] items-center gap-2.5 rounded-full p-1.5 pr-2' : `flex flex-col rounded-[0.375rem] ${showList ? 'w-[16.25rem]' : 'w-[13.75rem]'}`
        } ${open ? 'translate-y-0 opacity-100' : 'pointer-events-none invisible translate-y-3 opacity-0'}`}
        aria-hidden={!open}
      >
        {!mini && (
          <div className="flex items-center gap-2 px-3 pb-2 pt-3">
            <span className="text-[0.625rem] font-semibold uppercase tracking-[0.24em] text-accent">Now playing</span>
            {uid && (
              <button
                type="button"
                onClick={() => setShowList((v) => !v)}
                aria-label="Choose a song"
                aria-pressed={showList}
                className={`ml-auto transition-colors hover:text-text ${showList ? 'text-accent' : 'text-subtle'}`}
              >
                <ListMusic size={15} />
              </button>
            )}
            <button type="button" onClick={toggleMini} aria-label="Minimise player" className={`${uid ? '' : 'ml-auto '}text-subtle transition-colors hover:text-text`}>
              <Minimize2 size={14} />
            </button>
            <button type="button" onClick={close} aria-label="Stop music" className="text-subtle transition-colors hover:text-text">
              <X size={15} />
            </button>
          </div>
        )}

        <div className={`pointer-events-none select-none ${mini ? 'h-11 w-11 shrink-0 overflow-hidden rounded-full bg-black' : 'aspect-square w-full bg-black'}`}>
          <div ref={host} />
        </div>

        {mini ? (
          <>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.75rem] font-medium leading-tight text-soft" title={title}>
                {title || 'Loading…'}
              </p>
              <p className="truncate text-[0.625rem] leading-tight text-subtle">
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
            <p className="truncate px-3 pt-2.5 text-[0.8125rem] font-medium text-soft" title={title}>
              {title || 'Loading…'}
            </p>
            {muted && playing && <p className="px-3 text-[0.6875rem] text-accent">Tap anywhere for sound</p>}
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
            {uid && showList && (
              <SongList songs={list} current={songId} pick={pick} onChoose={choose} onAdd={addSong} onRemove={removeSong} btn={btn} />
            )}
          </>
        )}
      </div>
    </MusicContext.Provider>
  );
}

/* The signed-in reader's songs: the site's list plus their own, with a
   box to paste a YouTube link. */
function SongList({ songs, current, pick, onChoose, onAdd, onRemove, btn }) {
  const [link, setLink] = useState('');
  return (
    <div className="border-t border-accent/20 px-2 pb-2.5 pt-2">
      <ul className="max-h-44 overflow-y-auto">
        {songs.map((t) => (
          <li key={t.id} className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChoose(t.id)}
              className={`min-w-0 flex-1 truncate rounded px-2 py-1.5 text-left text-[0.75rem] transition-colors hover:bg-accent/10 ${
                t.id === current ? 'text-accent' : 'text-soft'
              }`}
              title={t.title || 'YouTube song'}
            >
              {t.title || 'YouTube song'}
              {t.id === pick && <span className="ml-1.5 text-[0.625rem] text-subtle">· starts first</span>}
            </button>
            {t.mine && (
              <button type="button" onClick={() => onRemove(t.id)} aria-label="Remove song" className="shrink-0 p-1 text-subtle hover:text-text">
                <X size={12} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="mt-2 flex items-center gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (link.trim() && onAdd(link)) setLink('');
        }}
      >
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Paste a YouTube link"
          aria-label="YouTube link"
          className="min-w-0 flex-1 rounded bg-black/40 px-2 py-1.5 text-[0.75rem] text-text outline-none placeholder:text-subtle focus:ring-1 focus:ring-accent"
        />
        <button type="submit" aria-label="Add song" className={btn}>
          <Plus size={14} />
        </button>
      </form>
    </div>
  );
}
