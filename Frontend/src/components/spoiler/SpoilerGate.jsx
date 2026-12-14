import { Link } from 'react-router-dom';
import { EyeOff } from 'lucide-react';
import { useSpoiler } from './useSpoiler.js';
import { seriesPath, unitLong, unitShort } from '../../lib/anime.js';

// The tag on a post: which series and episode/chapter it talks about.
export function SpoilerChip({ spoiler, className = '' }) {
  if (!spoiler) return null;
  return (
    <Link
      to={`${seriesPath(spoiler)}?n=${spoiler.n}`}
      className={`inline-flex max-w-full items-center gap-2 rounded-sm border border-line bg-elevated py-1 pl-1 pr-2.5 text-[0.8125rem] font-semibold text-soft transition-colors hover:border-accent hover:text-text ${className}`}
    >
      {spoiler.image ? (
        <img src={spoiler.image} alt="" className="h-6 w-[1.125rem] shrink-0 rounded-[0.125rem] object-cover" />
      ) : (
        <span className="h-6 w-[1.125rem] shrink-0 rounded-[0.125rem] bg-line" />
      )}
      <span className="truncate">{spoiler.title}</span>
      <span className="shrink-0 text-accent">
        {unitShort(spoiler.type)} {spoiler.n}
      </span>
    </Link>
  );
}

// What a hidden post shows instead: which episode it's about, and two ways in.
function Notice({ gate, compact = false }) {
  const { spoiler: s, progress, markSeen, reveal } = gate;
  return (
    <div className={`relative z-10 w-full max-w-[25rem] border-2 border-text/80 bg-panel shadow-[0.3125rem_5px_0_var(--color-accent)] ${compact ? 'p-3.5' : 'p-4'}`}>
      <div className="flex items-start gap-3">
        {s.image && <img src={s.image} alt="" className="h-[3.625rem] w-[2.625rem] rounded-md shrink-0 object-cover" />}
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-accent">
            <EyeOff size={13} /> Spoiler
          </p>
          <p className="mt-1 truncate text-[1rem] font-semibold leading-tight">{s.title}</p>
          <p className="text-[0.8438rem] text-muted">
            About {unitLong(s.type)} {s.n}
            {progress ? ` · you’re on ${unitShort(s.type)} ${progress.n}` : ''}
          </p>
        </div>
      </div>
      <div className="mt-3.5 flex flex-wrap gap-2">
        {markSeen && (
          <button
            type="button"
            onClick={markSeen}
            className="rounded-sm bg-accent px-3 py-1.5 text-[0.8438rem] font-semibold text-[#0c0a09] transition-opacity hover:opacity-90"
          >
            I’ve seen {unitShort(s.type)} {s.n}
          </button>
        )}
        <button
          type="button"
          onClick={reveal}
          className="rounded-sm border border-line px-3 py-1.5 text-[0.8438rem] font-semibold text-soft transition-colors hover:bg-hover hover:text-text"
        >
          Show anyway
        </button>
      </div>
    </div>
  );
}

// Wraps whatever a post shows. Locked text is blurred underneath (so the
// feed keeps its shape); locked media isn't loaded at all — pass `poster`
// to show a blurred still in its place.
export default function SpoilerGate({ item, children, media = false, poster = '', className = '' }) {
  const gate = useSpoiler(item);
  if (!gate.locked) return children;

  if (media) {
    return (
      <div className={`relative flex aspect-video items-center justify-center overflow-hidden bg-[#0c0a09] p-4 ${className}`}>
        {poster && <img src={poster} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl" />}
        <Notice gate={gate} compact />
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <div inert aria-hidden="true" className="pointer-events-none max-h-[15rem] select-none overflow-hidden opacity-50 blur-[0.625rem]">
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center p-2">
        <Notice gate={gate} />
      </div>
    </div>
  );
}

// A thumbnail that might give it away: blurred, with a small label, while locked.
// Wraps an <img> (or anything) that fills its parent.
export function SpoilerCover({ item, children }) {
  const { locked, spoiler: s } = useSpoiler(item);
  if (!locked) return children;
  return (
    <>
      <span inert aria-hidden="true" className="pointer-events-none absolute inset-0 block overflow-hidden blur-xl [&>*]:h-full [&>*]:w-full">
        {children}
      </span>
      <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/40 p-2 text-center text-white">
        <EyeOff size={18} />
        <span className="text-[0.625rem] font-semibold uppercase tracking-[0.22em]">Spoiler</span>
        <span className="text-[0.6875rem] text-white/80">
          {unitShort(s.type)} {s.n}
        </span>
      </span>
    </>
  );
}

// A title that might give it away: swapped for "Spoiler · Series Ep N" while locked.
export function SafeTitle({ item }) {
  const { locked, spoiler: s } = useSpoiler(item);
  if (!locked) return item.title;
  return `Spoiler · ${s.title} ${unitShort(s.type)} ${s.n}`;
}
