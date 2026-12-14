import { useMusic } from './context.js';

/* The music button for the navbars: four bars that dance while a song
   plays and lie low when it is paused. First press starts the music;
   after that it plays and pauses. */
export default function MusicButton({ className = '' }) {
  const music = useMusic();
  if (!music?.enabled) return null;
  const { playing, toggle } = music;

  return (
    <button
      type="button"
      data-music
      onClick={toggle}
      aria-label={playing ? 'Pause music' : 'Play music'}
      aria-pressed={playing}
      className={`group flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-accent/15 ${className}`}
    >
      <span className={`eq ${playing ? 'is-playing' : ''}`} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </span>
    </button>
  );
}
