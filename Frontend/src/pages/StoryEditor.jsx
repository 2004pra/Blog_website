import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookLock, GitBranch, ImagePlus, Loader2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { uploadMedia } from '../api/client.js';
import { useChapter, useContinueChapter, useCreateWork, useUpdateChapter } from '../api/queries.js';
import { Page } from '../components/ui/bits.jsx';
import Button from '../components/ui/Button.jsx';
import TextEditor from '../components/story/TextEditor.jsx';
import PageUploader from '../components/story/PageUploader.jsx';
import PanelComposer from '../components/story/PanelComposer.jsx';
import { Cover } from '../components/story/Faces.jsx';
import SeriesPicker from '../components/spoiler/SeriesPicker.jsx';
import { DEFAULT_FONT, FONTS, FORMATS, FORMAT_KEYS, newPanels, readPath } from '../lib/story.js';

/* One editor for every way of making a chapter:
     /create              pick a format
     /create/:format      start a new story (its first chapter)
     /read/:id/continue   write what happens after chapter :id
     /read/:id/edit       change your own chapter                      */

const field = 'block w-full rounded-md border border-line bg-bg px-3.5 py-2.5 text-[0.9375rem] focus:border-accent focus:outline-none';
const label = 'mb-1.5 block text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-subtle';

function FormatPicker() {
  return (
    <Page size="wide">
      <h1 className="text-[2rem]">What are you making?</h1>
      <p className="mt-1 text-muted">Every story can be yours alone, or open for anyone to continue.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FORMAT_KEYS.map((key) => {
          const f = FORMATS[key];
          return (
            <Link
              key={key}
              to={`/create/${key}`}
              className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-accent/60 hover:bg-hover"
            >
              <f.icon size={26} className="text-accent" />
              <h2 className="mt-4 text-[1.25rem]">{f.long}</h2>
              <p className="mt-1 text-[0.875rem] leading-relaxed text-muted">{f.body}</p>
            </Link>
          );
        })}
      </div>
    </Page>
  );
}

// The body of a chapter, whatever the format. `body` is { content | pages | panels }.
function BodyEditor({ format, body, setBody, font }) {
  if (format === 'text') {
    return <TextEditor value={body.content} onChange={(content) => setBody((b) => ({ ...b, content }))} font={font} />;
  }
  if (format === 'panels') {
    return <PanelComposer panels={body.panels} onChange={(panels) => setBody((b) => ({ ...b, panels }))} />;
  }
  return (
    <PageUploader
      format={format}
      pages={body.pages}
      onChange={(next) => setBody((b) => ({ ...b, pages: typeof next === 'function' ? next(b.pages) : next }))}
    />
  );
}

const emptyBody = (format) => (format === 'text' ? { content: null } : format === 'panels' ? { panels: newPanels() } : { pages: [] });

function ChapterForm({ format, font, initial, intro, submitLabel, onSubmit, busy }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [body, setBody] = useState(initial?.body || emptyBody(format));
  return (
    <>
      {intro}
      <label className="mt-6 block">
        <span className={label}>Chapter title</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Chapter title" className={field} />
      </label>
      <div className="mt-5">
        <BodyEditor format={format} body={body} setBody={setBody} font={font} />
      </div>
      <div className="mt-6 flex justify-end">
        <Button onClick={() => onSubmit({ title, ...body })} loading={busy}>
          {submitLabel}
        </Button>
      </div>
    </>
  );
}

function NewWork({ format }) {
  const navigate = useNavigate();
  const create = useCreateWork();
  const coverRef = useRef(null);
  const [meta, setMeta] = useState({
    title: '',
    blurb: '',
    cover_url: null,
    mode: 'solo',
    open_to: 'anyone',
    rtl: false,
    font: DEFAULT_FONT,
    series: null,
    tags: '',
    note: '',
    back_blurb: '',
  });
  const [coverBusy, setCoverBusy] = useState(false);
  const set = (patch) => setMeta((m) => ({ ...m, ...patch }));
  const f = FORMATS[format];

  const onCover = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCoverBusy(true);
    try {
      set({ cover_url: await uploadMedia(file, 'image') });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCoverBusy(false);
    }
  };

  const publish = (chapter) => {
    if (!meta.title.trim()) return toast.error('Give your story a title');
    return create.mutate(
      {
        title: meta.title,
        blurb: meta.blurb,
        cover_url: meta.cover_url,
        format,
        mode: meta.mode,
        open_to: meta.open_to,
        rtl: meta.rtl,
        font: format === 'text' ? meta.font : null,
        series: meta.series,
        tags: meta.tags.split(/[,\s]+/).filter(Boolean),
        end_page: meta.mode === 'solo' ? { note: meta.note, back_blurb: meta.back_blurb } : null,
        chapter: { ...chapter, title: chapter.title || 'Chapter 1' },
      },
      {
        onSuccess: (res) => {
          toast.success('Published');
          navigate(readPath(res.chapter_id));
        },
      }
    );
  };

  const modes = [
    { id: 'solo', icon: BookLock, title: 'My book', body: 'Only you write it. Everyone can read it. It has an end page.' },
    { id: 'open', icon: GitBranch, title: 'Open story', body: 'Anyone can continue it from any chapter, so it grows many endings.' },
  ];

  return (
    <Page size="wide">
      <Link to="/create" className="mb-4 inline-flex items-center gap-1.5 text-[0.875rem] text-muted hover:text-text">
        <ArrowLeft size={15} /> Formats
      </Link>
      <h1 className="text-[2rem]">New {f.long.toLowerCase()}</h1>

      <div className="mt-6 grid gap-8 lg:grid-cols-[12rem_1fr]">
        {/* Cover */}
        <div>
          <span className={label}>Cover</span>
          <button
            type="button"
            onClick={() => coverRef.current?.click()}
            className="group relative block aspect-[2/3] w-40 overflow-hidden rounded-md shadow-lg lg:w-full"
          >
            <Cover work={{ ...meta, title: meta.title || 'Untitled', username: 'you', format }} />
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
              {coverBusy ? <Loader2 className="animate-spin" /> : <ImagePlus />}
            </span>
          </button>
          <p className="mt-2 text-[0.75rem] text-subtle">Tall picture, 2 : 3. Without one, the title is set on a plain cover.</p>
          <input ref={coverRef} type="file" accept="image/*" hidden onChange={onCover} />
        </div>

        <div className="space-y-5">
          <label className="block">
            <span className={label}>Title</span>
            <input value={meta.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} className={`${field} text-[1.125rem] font-semibold`} />
          </label>
          <label className="block">
            <span className={label}>What it’s about</span>
            <textarea value={meta.blurb} onChange={(e) => set({ blurb: e.target.value })} maxLength={600} rows={3} className={`${field} resize-none`} />
          </label>

          <div>
            <span className={label}>Who writes it</span>
            <div className="grid gap-3 sm:grid-cols-2">
              {modes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => set({ mode: m.id })}
                  className={`rounded-lg border p-4 text-left transition-colors ${meta.mode === m.id ? 'border-accent bg-accent/10' : 'border-line hover:bg-hover'}`}
                >
                  <m.icon size={20} className={meta.mode === m.id ? 'text-accent' : 'text-subtle'} />
                  <span className="mt-2 block font-semibold">{m.title}</span>
                  <span className="block text-[0.8125rem] text-muted">{m.body}</span>
                </button>
              ))}
            </div>
            {meta.mode === 'open' && (
              <label className="mt-3 flex items-center gap-2 text-[0.875rem] text-muted">
                <Users size={15} /> Who can continue:
                <select value={meta.open_to} onChange={(e) => set({ open_to: e.target.value })} className="rounded-md border border-line bg-bg px-2 py-1">
                  <option value="anyone">Anyone</option>
                  <option value="followers">My followers</option>
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-wrap gap-5">
            {format === 'text' && (
              <label className="block">
                <span className={label}>Book font</span>
                <select value={meta.font} onChange={(e) => set({ font: e.target.value })} className={field} style={{ fontFamily: meta.font }}>
                  {FONTS.map((x) => (
                    <option key={x.css} value={x.css}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {(format === 'comic' || format === 'panels') && (
              <label className="flex items-center gap-2 self-end pb-2.5 text-[0.9375rem]">
                <input type="checkbox" checked={meta.rtl} onChange={(e) => set({ rtl: e.target.checked })} />
                Read right to left (manga)
              </label>
            )}
            <label className="block min-w-[14rem] flex-1">
              <span className={label}>Tags</span>
              <input value={meta.tags} onChange={(e) => set({ tags: e.target.value })} placeholder="fantasy, slice-of-life" className={field} />
            </label>
          </div>

          <div>
            <span className={label}>Fan story? Tag the series (optional)</span>
            <SeriesPicker value={meta.series} onChange={(series) => set({ series })} />
          </div>

          {meta.mode === 'solo' && (
            <details className="rounded-lg border border-line p-4">
              <summary className="cursor-pointer font-semibold">End page</summary>
              <p className="mt-1 text-[0.8125rem] text-muted">Shown after “The End” when the book is finished.</p>
              <label className="mt-3 block">
                <span className={label}>Author’s note</span>
                <textarea value={meta.note} onChange={(e) => set({ note: e.target.value })} maxLength={1200} rows={3} className={`${field} resize-none`} />
              </label>
              <label className="mt-3 block">
                <span className={label}>Back cover</span>
                <textarea value={meta.back_blurb} onChange={(e) => set({ back_blurb: e.target.value })} maxLength={600} rows={2} className={`${field} resize-none`} />
              </label>
            </details>
          )}
        </div>
      </div>

      <div className="mt-10 border-t border-line pt-6">
        <ChapterForm format={format} font={meta.font} submitLabel="Publish" onSubmit={publish} busy={create.isPending} />
      </div>
    </Page>
  );
}

function ContinueOrEdit({ chapterId, edit }) {
  const navigate = useNavigate();
  const { data, isLoading, error } = useChapter(chapterId);
  const cont = useContinueChapter();
  const update = useUpdateChapter();

  if (isLoading) return <Page><div className="skeleton h-96 rounded-xl" /></Page>;
  if (error) return <Page><p className="py-24 text-center text-muted">{error.message}</p></Page>;

  const { work, chapter, can_continue: canContinue } = data;
  if (edit ? !chapter.is_author : !canContinue) {
    return (
      <Page>
        <p className="py-24 text-center text-muted">
          {edit ? 'Only the writer of this chapter can change it.' : work.mode === 'solo' ? 'Only the author writes this book.' : 'You can’t continue from here.'}
        </p>
      </Page>
    );
  }

  const submit = (body) => {
    if (edit) {
      update.mutate({ id: chapter.id, body }, { onSuccess: () => navigate(readPath(chapter.id)) });
    } else {
      cont.mutate({ id: chapter.id, body }, { onSuccess: (res) => navigate(readPath(res.id)) });
    }
  };

  const initial = edit
    ? {
        title: chapter.title,
        body: work.format === 'text' ? { content: chapter.content } : work.format === 'panels' ? { panels: chapter.panels } : { pages: chapter.pages },
      }
    : { title: `Chapter ${chapter.depth + 2}` };

  return (
    <Page size="wide">
      <Link to={readPath(chapter.id)} className="mb-4 inline-flex items-center gap-1.5 text-[0.875rem] text-muted hover:text-text">
        <ArrowLeft size={15} /> Back to the chapter
      </Link>
      <ChapterForm
        format={work.format}
        font={work.font}
        initial={initial}
        submitLabel={edit ? 'Save' : 'Publish'}
        busy={cont.isPending || update.isPending}
        onSubmit={submit}
        intro={
          <div className="flex items-center gap-4">
            <span className="h-20 w-14 shrink-0 overflow-hidden rounded-sm shadow">
              <Cover work={work} />
            </span>
            <div>
              <p className="text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-accent">
                {edit ? 'Editing' : work.mode === 'open' ? 'Continuing' : 'Next chapter of'}
              </p>
              <h1 className="text-[1.75rem] leading-tight">{work.title}</h1>
              {!edit && <p className="text-[0.875rem] text-muted">after “{chapter.title}” by {chapter.username}</p>}
            </div>
          </div>
        }
      />
    </Page>
  );
}

export default function StoryEditor({ mode }) {
  const { format, chapterId } = useParams();
  if (mode === 'continue') return <ContinueOrEdit key={chapterId} chapterId={chapterId} />;
  if (mode === 'edit') return <ContinueOrEdit key={chapterId} chapterId={chapterId} edit />;
  if (!FORMATS[format]) return <FormatPicker />;
  return <NewWork key={format} format={format} />;
}
