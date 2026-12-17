import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { uploadMedia } from '../../api/client.js';

/* Pages drawn anywhere, uploaded here: comics, webtoons, picture books.
   `pages` is [{ url, caption, spread }]. Files are uploaded in name order
   (page01, page02…), three at a time. */

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });

export default function PageUploader({ format, pages, onChange }) {
  const fileRef = useRef(null);
  const [pending, setPending] = useState(0);
  const tall = format === 'webtoon';

  const update = (i, patch) => onChange(pages.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const move = (i, d) => {
    const next = [...pages];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };

  const onFiles = async (e) => {
    const files = [...(e.target.files || [])].filter((f) => f.type.startsWith('image/')).sort(byName);
    e.target.value = '';
    if (!files.length) return;
    setPending((n) => n + files.length);
    const urls = new Array(files.length).fill(null);
    let next = 0;
    const worker = async () => {
      while (next < files.length) {
        const i = next;
        next += 1;
        try {
          urls[i] = await uploadMedia(files[i], 'image', null, tall ? { maxWidth: 900 } : {});
        } catch (err) {
          toast.error(`${files[i].name}: ${err.message}`);
        } finally {
          setPending((n) => n - 1);
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    const added = urls.filter(Boolean).map((url) => ({ url, caption: '', spread: false }));
    // Read the latest list through the callback's caller: append in order.
    onChange((current) => [...current, ...added]);
  };

  return (
    <div>
      {pages.length > 0 && (
        <ol className={tall ? 'mx-auto max-w-md space-y-3' : 'grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4'}>
          {pages.map((p, i) => (
            <li key={p.url} className="overflow-hidden rounded-lg border border-line bg-surface">
              <div className={`relative bg-black ${tall ? '' : 'aspect-[2/3]'}`}>
                <img src={p.url} alt={`Page ${i + 1}`} className={tall ? 'block w-full' : 'h-full w-full object-contain'} />
                <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-white">
                  {i + 1}
                </span>
              </div>
              <div className="flex items-center gap-1 p-1.5">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up" className="rounded p-1.5 text-soft hover:bg-hover disabled:opacity-30">
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  disabled={i === pages.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label="Move down"
                  className="rounded p-1.5 text-soft hover:bg-hover disabled:opacity-30"
                >
                  <ArrowDown size={14} />
                </button>
                {format === 'comic' && (
                  <label className="ml-1 flex items-center gap-1 text-[0.75rem] text-muted" title="Double-page art">
                    <input type="checkbox" checked={p.spread} onChange={(e) => update(i, { spread: e.target.checked })} />
                    Spread
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => onChange(pages.filter((_, j) => j !== i))}
                  aria-label="Remove page"
                  className="ml-auto rounded p-1.5 text-subtle hover:bg-love/10 hover:text-love"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {format === 'picture' && (
                <textarea
                  value={p.caption}
                  onChange={(e) => update(i, { caption: e.target.value })}
                  placeholder="The words on this page…"
                  rows={3}
                  maxLength={400}
                  className="block w-full resize-none border-t border-line bg-bg px-3 py-2 text-[0.875rem] focus:outline-none"
                />
              )}
            </li>
          ))}
        </ol>
      )}

      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="mt-4 flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong px-6 py-10 text-center transition-colors hover:border-accent/60 hover:bg-accent/5"
      >
        {pending > 0 ? <Loader2 className="animate-spin text-accent" size={24} /> : <ImagePlus className="text-accent" size={24} />}
        <span className="font-semibold">{pending > 0 ? `Uploading ${pending} page${pending > 1 ? 's' : ''}…` : 'Add pages'}</span>
        <span className="text-[0.8125rem] text-muted">
          {tall
            ? 'Tall strips, top to bottom. Pick several at once — they go in file-name order.'
            : 'Pick several at once — they go in file-name order (page01, page02…).'}
        </span>
      </button>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={onFiles} />
    </div>
  );
}
