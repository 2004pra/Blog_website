import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Clapperboard, EyeOff, Feather, Minus, Plus, Star } from 'lucide-react';
import { usePosts, useSaveProgress, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import PageHeader from '../app/PageHeader.jsx';
import PostItem from '../components/feed/PostItem.jsx';
import VideoPostItem from '../components/feed/VideoPostItem.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, Page } from '../components/ui/bits.jsx';
import { useProgressFor } from '../components/spoiler/useSpoiler.js';
import { getSeries, toTag, unitLong, unitShort } from '../lib/anime.js';
import { timestamp } from '../lib/format.js';

/* ═══════════════════════════════════════════════════════════════
   One anime or manga on Koma: every post and video tagged with it,
   threaded by episode / chapter, newest episode first. Threads past
   where you are stay folded, and anything inside is blurred anyway.
   Your progress lives here too — move it and threads open up.
   ═══════════════════════════════════════════════════════════════ */

const STATUS = {
  anime: [
    ['current', 'Watching'],
    ['done', 'Finished'],
    ['planned', 'Plan to watch'],
    ['dropped', 'Dropped'],
  ],
  manga: [
    ['current', 'Reading'],
    ['done', 'Finished'],
    ['planned', 'Plan to read'],
    ['dropped', 'Dropped'],
  ],
};

// Your place in the series. Number changes save after a short pause so a
// few taps on + don't each cost a request.
function ProgressCard({ series }) {
  const { isAuthed } = useAuth();
  const row = useProgressFor(series);
  const save = useSaveProgress();
  const [draft, setDraft] = useState(null);
  const n = draft ?? Number(row?.n || 0);
  const max = series.total || 10000;
  const unit = unitShort(series.type);

  useEffect(() => {
    if (draft == null || draft === Number(row?.n || 0)) return undefined;
    const t = setTimeout(() => {
      save.mutate({ ...toTag(series), n: draft, ...(series.total && draft >= series.total ? { status: 'done' } : {}) });
      setDraft(null);
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  if (!isAuthed) {
    return (
      <div className="border-2 border-line p-4">
        <p className="text-[0.875rem] text-muted">Log in to keep track of where you are, and spoilers past that stay hidden.</p>
        <Button to="/login" size="sm" className="mt-3">
          Log in
        </Button>
      </div>
    );
  }

  return (
    <div className="border-2 border-text/80 bg-panel p-4 shadow-[0.3125rem_5px_0_var(--color-accent)]">
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-accent">Where you are</p>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setDraft(Math.max(0, n - 1))}
          aria-label={`Back one ${unitLong(series.type)}`}
          className="flex h-10 w-10 items-center justify-center rounded-sm border border-line text-soft hover:border-accent hover:text-accent"
        >
          <Minus size={16} />
        </button>
        <label className="flex flex-1 items-baseline justify-center gap-1.5">
          <span className="text-[0.875rem] text-muted">{unit}</span>
          <input
            type="number"
            min={0}
            max={max}
            value={n}
            onChange={(e) => setDraft(Math.max(0, Math.min(max, Number(e.target.value) || 0)))}
            className="w-20 bg-transparent text-center font-display text-[2.125rem] font-semibold leading-none focus:outline-none"
          />
          {series.total ? <span className="text-[0.875rem] text-subtle">/ {series.total}</span> : null}
        </label>
        <button
          type="button"
          onClick={() => setDraft(Math.min(max, n + 1))}
          aria-label={`Forward one ${unitLong(series.type)}`}
          className="flex h-10 w-10 items-center justify-center rounded-sm bg-accent text-[#0c0a09] hover:opacity-90"
        >
          <Plus size={16} />
        </button>
      </div>
      <select
        value={row?.status || ''}
        onChange={(e) => save.mutate({ ...toTag(series), status: e.target.value || 'current' })}
        className="mt-3 h-10 w-full rounded-sm border border-line bg-bg px-3 text-[0.875rem] focus:border-accent focus:outline-none"
      >
        {!row && <option value="">Add to your shelf…</option>}
        {STATUS[series.type].map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <p className="mt-2 text-[0.7812rem] text-subtle">Talk about anything past {unit} {n} stays hidden for you.</p>
    </div>
  );
}

function Thread({ n, type, items, locked, open, onToggle, highlight }) {
  return (
    <section id={`n-${n}`} className={`scroll-mt-24 ${highlight ? 'rounded-md ring-2 ring-accent/60 ring-offset-4 ring-offset-bg' : ''}`}>
      <button type="button" onClick={onToggle} className="group mb-3 flex w-full items-center gap-3 text-left">
        <span className="font-display text-[1.375rem] font-semibold">
          {unitLong(type).replace(/^./, (c) => c.toUpperCase())} {n}
        </span>
        <span className="text-[0.8125rem] text-subtle">
          {items.length} {items.length === 1 ? 'post' : 'posts'}
        </span>
        {locked && (
          <span className="flex items-center gap-1 rounded-sm bg-accent/10 px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-accent">
            <EyeOff size={12} /> Ahead of you
          </span>
        )}
        <span className="h-px flex-1 bg-line" />
        <ChevronDown size={18} className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open &&
        items.map((item, i) => (item.video_url ? <VideoPostItem key={`v${item.id}`} video={item} index={i} /> : <PostItem key={`p${item.id}`} post={item} index={i} />))}
    </section>
  );
}

export default function Series() {
  const { type: rawType, malId } = useParams();
  const type = rawType === 'manga' ? 'manga' : 'anime';
  const id = Number(malId);
  const [params] = useSearchParams();
  const focus = Number(params.get('n')) || null;
  const { data: posts = [] } = usePosts();
  const { data: videos = [] } = useVideos();
  const [toggled, setToggled] = useState({});

  const { data: info, isError } = useQuery({
    queryKey: ['anilist-series', type, id],
    queryFn: () => getSeries(type, id),
    staleTime: 24 * 60 * 60 * 1000,
    retry: 1,
  });

  const tagged = useMemo(
    () =>
      [...posts, ...videos]
        .filter((x) => x.spoiler && x.spoiler.type === type && Number(x.spoiler.mal_id) === id)
        .sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at)),
    [posts, videos, type, id]
  );

  // Title and cover even if AniList is slow: the tags carry both.
  const series = info || (tagged[0] ? { ...tagged[0].spoiler, total: null, synopsis: '' } : { type, mal_id: id, title: 'Series', image: null, total: null, synopsis: '' });
  const row = useProgressFor(series);
  const reached = row?.status === 'done' ? Infinity : Number(row?.n || 0);

  const threads = useMemo(() => {
    const byN = new Map();
    for (const item of tagged) {
      const n = Number(item.spoiler.n);
      if (!byN.has(n)) byN.set(n, []);
      byN.get(n).push(item);
    }
    return [...byN.entries()].sort((a, b) => b[0] - a[0]);
  }, [tagged]);

  // Bring a linked episode into view once it's on the page.
  useEffect(() => {
    if (!focus || !threads.length) return;
    document.getElementById(`n-${focus}`)?.scrollIntoView({ block: 'start' });
  }, [focus, threads.length]);

  const next = Math.min(series.total || 10000, Number(row?.n || 0) + (row ? 0 : 1)) || 1;
  const draft = { spoiler: { ...toTag(series), total: series.total, n: next } };
  const unit = unitShort(type);

  return (
    <Page className="!max-w-[61.25rem]">
      <PageHeader title={series.title} subtitle={type === 'anime' ? 'Anime' : 'Manga'} back />

      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex gap-5">
          {series.image ? (
            <img src={series.image} alt="" className="h-[11.875rem] w-[8.375rem] shrink-0 rounded-xl object-cover sm:h-[14.25rem] sm:w-[10rem]" />
          ) : (
            <span className="h-[11.875rem] w-[8.375rem] shrink-0 rounded-xl bg-elevated" />
          )}
          <div className="min-w-0">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-accent">{type === 'anime' ? 'Anime' : 'Manga'}</p>
            <h1 className="mt-1 font-display text-[1.75rem] font-semibold leading-tight sm:text-[2.125rem]">{series.title}</h1>
            {series.alt_title && <p className="mt-0.5 text-[0.875rem] text-subtle">{series.alt_title}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.875rem] text-muted">
              {series.year && <span>{series.year}</span>}
              {series.total && (
                <span>
                  {series.total} {unitLong(type)}s
                </span>
              )}
              {series.score && (
                <span className="flex items-center gap-1">
                  <Star size={13} className="text-accent" fill="currentColor" /> {series.score}
                </span>
              )}
              <span>
                {tagged.length} {tagged.length === 1 ? 'post' : 'posts'} on Koma
              </span>
            </p>
            {series.synopsis && <p className="mt-3 line-clamp-4 text-[0.9375rem] leading-relaxed text-soft">{series.synopsis}</p>}
            {isError && !series.synopsis && <p className="mt-3 text-[0.8438rem] text-subtle">Details from AniList didn’t load.</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button to="/create-post" state={draft} size="sm">
                <Feather size={15} /> Write about {unit} {next}
              </Button>
              <Button to="/upload-video" state={draft} size="sm" variant="ghost">
                <Clapperboard size={15} /> Film
              </Button>
            </div>
          </div>
        </div>

        <ProgressCard series={series} />
      </div>

      <div className="mt-10 space-y-8">
        {threads.length === 0 ? (
          <EmptyState
            icon={Feather}
            title="No threads yet"
            body={`Nobody on Koma has talked about ${series.title} yet. Start the first thread.`}
          />
        ) : (
          threads.map(([n, items]) => {
            const locked = n > reached;
            const open = toggled[n] ?? (!locked || n === focus);
            return (
              <Thread
                key={n}
                n={n}
                type={type}
                items={items}
                locked={locked}
                open={open}
                highlight={n === focus}
                onToggle={() => setToggled((t) => ({ ...t, [n]: !open }))}
              />
            );
          })
        )}
      </div>
    </Page>
  );
}
