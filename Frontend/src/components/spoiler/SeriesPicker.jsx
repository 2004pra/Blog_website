import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Tv, BookOpen, X, EyeOff } from 'lucide-react';
import { searchSeries, toTag, unitLong } from '../../lib/anime.js';

/* "Spoilers for…" on the editors: pick the anime or manga (from AniList, by
   MyAnimeList id) and the episode or chapter. People who haven't got that far see
   the post blurred. value / onChange: { type, mal_id, title, image, n } or null. */

export default function SeriesPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('anime');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(t);
  }, [text]);

  const { data: results = [], isFetching, isError, error } = useQuery({
    queryKey: ['anilist', type, q],
    queryFn: () => searchSeries(type, q),
    enabled: open && q.length >= 2,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-md border border-accent/50 bg-accent/5 p-2.5">
        {value.image && <img src={value.image} alt="" className="h-14 w-10 rounded-md shrink-0 object-cover" />}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-accent">
            <EyeOff size={12} /> Spoilers for
          </p>
          <p className="truncate text-[0.9375rem] font-semibold">{value.title}</p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-[0.8125rem] text-muted">
          <span className="capitalize">{unitLong(value.type)}</span>
          <input
            type="number"
            min={1}
            max={value.total || 10000}
            value={value.n || ''}
            onChange={(e) => onChange({ ...value, n: Math.max(1, Math.min(value.total || 10000, Number(e.target.value) || 1)) })}
            className="h-9 w-20 rounded-md border border-line bg-bg px-2 text-center text-[0.9375rem] font-semibold text-text focus:border-accent focus:outline-none"
          />
          {value.total ? <span className="text-subtle">/ {value.total}</span> : null}
        </label>
        <button type="button" onClick={() => onChange(null)} aria-label="Remove spoiler tag" className="rounded-full p-1.5 text-muted hover:bg-hover hover:text-text">
          <X size={16} />
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-2.5 rounded-md border border-dashed border-line-strong px-3.5 py-2.5 text-left text-[0.875rem] text-muted transition-colors hover:border-accent hover:text-text"
      >
        <EyeOff size={16} />
        <span>
          <span className="font-semibold text-soft">Talks about an episode or chapter?</span> Tag it, so people who aren’t there yet see it blurred.
        </span>
      </button>
    );
  }

  return (
    <div className="rounded-md border border-line bg-elevated p-3">
      <div className="flex items-center gap-2">
        {[
          ['anime', 'Anime', Tv],
          ['manga', 'Manga', BookOpen],
        ].map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setType(id)}
            className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-[0.8438rem] font-semibold transition-colors ${type === id ? 'bg-accent text-[#0c0a09]' : 'text-muted hover:bg-hover hover:text-text'}`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
        <span className="flex-1" />
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-1.5 text-muted hover:bg-hover hover:text-text">
          <X size={16} />
        </button>
      </div>
      <label className="mt-2.5 flex items-center gap-2 rounded-md border border-line bg-bg px-3 py-2 focus-within:border-accent">
        <Search size={15} className="text-subtle" />
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={type === 'anime' ? 'Which anime? e.g. Jujutsu Kaisen' : 'Which manga? e.g. One Piece'}
          className="flex-1 bg-transparent text-[0.9062rem] placeholder:text-subtle focus:outline-none"
        />
        {isFetching && <span className="text-[0.75rem] text-subtle">…</span>}
      </label>

      {isError && <p className="mt-2 text-[0.8125rem] text-muted">{error.message}</p>}
      {results.length > 0 && (
        <ul className="mt-2 max-h-[18.75rem] space-y-1 overflow-y-auto" data-lenis-prevent>
          {results.map((s) => (
            <li key={s.mal_id}>
              <button
                type="button"
                onClick={() => {
                  onChange({ ...toTag(s), total: s.total, n: 1 });
                  setOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-md p-1.5 text-left transition-colors hover:bg-hover"
              >
                {s.image ? <img src={s.image} alt="" loading="lazy" className="h-12 w-9 shrink-0 rounded-[0.125rem] object-cover" /> : <span className="h-12 w-9 shrink-0 bg-line" />}
                <span className="min-w-0">
                  <span className="block truncate text-[0.9062rem] font-semibold">{s.title}</span>
                  <span className="block truncate text-[0.7812rem] text-subtle">
                    {[s.year, s.total ? `${s.total} ${unitLong(s.type)}${s.total === 1 ? "" : "s"}` : s.status].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.length >= 2 && !isFetching && !isError && results.length === 0 && <p className="mt-2 text-[0.8125rem] text-muted">Nothing found. Try the Japanese or English title.</p>}
      <p className="mt-2 text-right text-[0.6562rem] tracking-[0.18em] text-subtle">DATA FROM ANILIST</p>
    </div>
  );
}
