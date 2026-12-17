import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, GitBranch, Heart, PenLine, Trash2, Unlock } from 'lucide-react';
import { useDeleteWork, useUpdateWork, useWork } from '../api/queries.js';
import { Page } from '../components/ui/bits.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import { Cover } from '../components/story/Faces.jsx';
import { useProfileLink } from '../profile/cardContext.js';
import { FORMATS, readPath } from '../lib/story.js';
import { timeAgo } from '../lib/format.js';

/* A story's own page: the cover, what it is, and the whole tree of
   chapters — every place someone continued it, and every ending. */

function Tree({ nodes, byParent, depth = 0 }) {
  return (
    <ol className={depth ? 'ml-3 border-l border-line pl-3' : ''}>
      {nodes.map((n) => {
        const kids = byParent[n.id] || [];
        return (
          <li key={n.id} className="py-0.5">
            <Link to={readPath(n.id)} className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-hover">
              <span className={`h-2 w-2 shrink-0 rounded-full ${kids.length ? 'bg-subtle' : 'bg-accent'}`} title={kids.length ? '' : 'An ending'} />
              <span className={`min-w-0 flex-1 truncate ${n.removed ? 'italic text-subtle' : 'font-medium group-hover:text-accent'}`}>{n.title}</span>
              <span className="hidden shrink-0 text-[0.8125rem] text-subtle sm:block">{n.username}</span>
              {n.likes > 0 && (
                <span className="flex shrink-0 items-center gap-1 text-[0.75rem] text-subtle">
                  <Heart size={12} /> {n.likes}
                </span>
              )}
              {kids.length > 1 && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-accent">
                  <GitBranch size={11} /> {kids.length}
                </span>
              )}
            </Link>
            {/* A single next chapter continues the same line; only splits indent. */}
            {kids.length === 1 ? (
              <Tree nodes={kids} byParent={byParent} depth={depth} />
            ) : kids.length > 1 ? (
              <Tree nodes={kids} byParent={byParent} depth={depth + 1} />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export default function Story() {
  const { workId } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, error } = useWork(workId);
  const update = useUpdateWork();
  const remove = useDeleteWork();
  const author = useProfileLink(data?.work.user_id);

  if (isLoading) return <Page size="wide"><div className="skeleton h-80 rounded-xl" /></Page>;
  if (error) return <Page><p className="py-24 text-center text-muted">{error.message}</p></Page>;

  const { work, tree } = data;
  const byParent = {};
  tree.forEach((c) => {
    if (c.parent_id) (byParent[c.parent_id] ||= []).push(c);
  });
  const roots = tree.filter((c) => !c.parent_id);
  const writers = new Set(tree.map((c) => c.user_id)).size;
  const f = FORMATS[work.format];

  return (
    <Page size="wide">
      <div className="grid gap-8 md:grid-cols-[15rem_1fr]">
        <Link to={readPath(work.root_chapter_id)} className="mx-auto block aspect-[2/3] w-52 overflow-hidden rounded-md shadow-[0.6rem_0.8rem_2rem_-0.5rem_rgba(0,0,0,0.6)] transition-transform hover:-rotate-1 md:w-full">
          <Cover work={work} />
        </Link>

        <div>
          <p className="flex flex-wrap items-center gap-2 text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-accent">
            <f.icon size={14} /> {f.long}
            <span className="text-subtle">·</span>
            <span className="text-subtle">{work.mode === 'open' ? 'Open story' : 'Book'}</span>
            {work.rtl && <span className="text-subtle">· right to left</span>}
          </p>
          <h1 className="mt-2 text-[2.25rem] leading-tight">{work.title}</h1>
          <Link to={author.to} onClick={author.onClick} className="mt-3 inline-flex items-center gap-2.5">
            <Avatar name={work.username} src={work.profile_pic_url} size={32} />
            <span className="font-medium">{work.username}</span>
            <span className="text-[0.875rem] text-subtle">· {timeAgo(work.created_at)}</span>
          </Link>
          {work.blurb && <p className="mt-4 max-w-2xl whitespace-pre-line leading-relaxed text-soft">{work.blurb}</p>}

          <dl className="mt-5 flex flex-wrap gap-6 text-[0.875rem]">
            <div>
              <dt className="text-subtle">Chapters</dt>
              <dd className="text-[1.25rem] font-semibold">{work.chapters}</dd>
            </div>
            {work.mode === 'open' && (
              <>
                <div>
                  <dt className="text-subtle">Endings</dt>
                  <dd className="text-[1.25rem] font-semibold">{work.endings}</dd>
                </div>
                <div>
                  <dt className="text-subtle">Writers</dt>
                  <dd className="text-[1.25rem] font-semibold">{writers}</dd>
                </div>
              </>
            )}
          </dl>
          {work.tags.length > 0 && (
            <p className="mt-4 flex flex-wrap gap-2">
              {work.tags.map((t) => (
                <span key={t} className="rounded-full border border-line px-2.5 py-0.5 text-[0.75rem] text-muted">
                  #{t}
                </span>
              ))}
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Button to={readPath(work.root_chapter_id)}>
              <BookOpen size={17} /> Start reading
            </Button>
            {work.is_owner && work.mode === 'solo' && (
              <Button
                variant="secondary"
                loading={update.isPending}
                onClick={() => {
                  if (window.confirm('Open this book so anyone can continue it? Its end page goes, and once others write in it, it stays open.')) {
                    update.mutate({ id: work.id, patch: { mode: 'open' } });
                  }
                }}
              >
                <Unlock size={16} /> Open it up
              </Button>
            )}
            {work.is_owner && (
              <Button
                variant="ghost"
                loading={remove.isPending}
                onClick={() => {
                  if (window.confirm(`Delete “${work.title}” and every chapter in it? This can’t be undone.`)) {
                    remove.mutate(work.id, { onSuccess: () => navigate('/library', { replace: true }) });
                  }
                }}
              >
                <Trash2 size={16} /> Delete
              </Button>
            )}
          </div>
        </div>
      </div>

      <section className="mt-12">
        <h2 className="mb-3 flex items-center gap-2 text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-subtle">
          {work.mode === 'open' ? <GitBranch size={14} /> : <PenLine size={14} />}
          {work.mode === 'open' ? 'Every path' : 'Chapters'}
        </h2>
        <div className="rounded-xl border border-line bg-surface p-3">
          <Tree nodes={roots} byParent={byParent} />
        </div>
        {work.mode === 'open' && (
          <p className="mt-2 text-[0.8125rem] text-subtle">
            <span className="mr-1 inline-block h-2 w-2 rounded-full bg-accent" /> marks an ending. Open any chapter and press “Continue from here” to start a new path.
          </p>
        )}
      </section>
    </Page>
  );
}
