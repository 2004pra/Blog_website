import { Music2 } from 'lucide-react';
import { useMusic } from '../../music/context.js';

/* "♪ Theme song" under a profile's name. Pressing it plays the song in
   the site's music card; the bars dance while it is the one playing. */
export default function ThemeSong({ song }) {
  const music = useMusic();
  if (!song || !music) return null;
  const on = music.songId === song && music.playing;
  return (
    <button
      type="button"
      data-music
      onClick={() => (on ? music.toggle() : music.playSong(song))}
      className="inline-flex items-center gap-2 rounded-full border border-[var(--pa)]/40 px-3 py-1 text-[0.75rem] font-semibold text-[var(--pa)] transition-colors hover:bg-[var(--pa)]/10"
    >
      {on ? (
        <span className="eq is-playing !h-3 [&>span]:!bg-[var(--pa)]" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </span>
      ) : (
        <Music2 size={13} />
      )}
      {on ? 'Playing theme' : 'Theme song'}
    </button>
  );
}
