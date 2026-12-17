import { Link, useSearchParams } from 'react-router-dom';
import { GitBranch, Plus } from 'lucide-react';
import { useWorks } from '../api/queries.js';
import { EmptyState, Page } from '../components/ui/bits.jsx';
import Button from '../components/ui/Button.jsx';
import { Cover } from '../components/story/Faces.jsx';
import { FORMATS, FORMAT_KEYS, storyPath } from '../lib/story.js';
import { useAuth } from '../auth/context.js';

/* The library: every story on Koma as a shelf of covers, by format. */

export function WorkCard({ work }) {
  const f = FORMATS[work.format];
  return (
    <Link to={storyPath(work.id)} className="group block">
      <div className="aspect-[2/3] overflow-hidden rounded-md shadow-[0.4rem_0.6rem_1.4rem_-0.5rem_rgba(0,0,0,0.6)] transition-transform duration-300 group-hover:-translate-y-1 group-hover:-rotate-1">
        <Cover work={work} />
      </div>
      <h3 className="mt-3 line-clamp-2 text-[1rem] leading-snug group-hover:text-accent">{work.title}</h3>
      <p className="mt-0.5 truncate text-[0.8125rem] text-muted">{work.username}</p>
      <p className="mt-1 flex items-center gap-2 text-[0.75rem] text-subtle">
        {f.label}
        {work.mode === 'open' && (
          <span className="flex items-center gap-1 text-accent">
            <GitBranch size={12} /> {work.endings} ending{work.endings === 1 ? '' : 's'}
          </span>
        )}
        {work.mode === 'solo' && work.chapters > 1 && <span>· {work.chapters} chapters</span>}
      </p>
    </Link>
  );
}

export default function Library() {
  const { isAuthed } = useAuth();
  const [params, setParams] = useSearchParams();
  const format = FORMATS[params.get('f')] ? params.get('f') : '';
  const sort = params.get('sort') === 'grown' ? 'grown' : '';
  const { data: works = [], isLoading, error } = useWorks({ format, sort });

  const pick = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const tab = (active) =>
    `shrink-0 rounded-full px-3.5 py-1.5 text-[0.875rem] font-medium transition-colors ${active ? 'bg-text text-bg' : 'text-muted hover:bg-hover hover:text-text'}`;

  return (
    <Page size="wide">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <h1 className="text-[2.25rem] leading-tight">Library</h1>
          <p className="text-muted">Books, comics and webtoons — and stories anyone can continue.</p>
        </div>
        <Button to={isAuthed ? '/create' : '/login'} className="ml-auto">
          <Plus size={17} /> Start a story
        </Button>
      </div>

      <div className="mt-6 flex items-center gap-1 overflow-x-auto pb-1">
        <button type="button" className={tab(!format)} onClick={() => pick({ f: '' })}>
          All
        </button>
        {FORMAT_KEYS.map((k) => (
          <button key={k} type="button" className={tab(format === k)} onClick={() => pick({ f: k })}>
            {FORMATS[k].label}
          </button>
        ))}
        <span className="ml-auto flex shrink-0 gap-1 pl-4 text-[0.8125rem]">
          <button type="button" className={tab(!sort)} onClick={() => pick({ sort: '' })}>
            New
          </button>
          <button type="button" className={tab(sort === 'grown')} onClick={() => pick({ sort: 'grown' })}>
            Most grown
          </button>
        </span>
      </div>

      {error ? (
        <p className="py-20 text-center text-muted">{error.message}</p>
      ) : isLoading ? (
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="skeleton aspect-[2/3] rounded-md" />
          ))}
        </div>
      ) : works.length === 0 ? (
        <EmptyState
          className="mt-8"
          title="Nothing on this shelf yet"
          body="Start the first one. Keep it yours, or leave it open for anyone to continue."
          action={<Button to={isAuthed ? '/create' : '/login'}>Start a story</Button>}
        />
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {works.map((w) => (
            <WorkCard key={w.id} work={w} />
          ))}
        </div>
      )}
    </Page>
  );
}
