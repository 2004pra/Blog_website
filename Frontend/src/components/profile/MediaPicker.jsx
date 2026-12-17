import { useEffect, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ArrowLeft, Loader2, Search, Sparkles, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../ui/Modal.jsx';
import ImageCropper from './ImageCropper.jsx';
import { api } from '../../api/endpoints.js';
import { uploadMedia } from '../../api/client.js';
import { withCrop } from '../../lib/crop.js';

/* ═══════════════════════════════════════════════════════════════
   New profile photo or cover: upload an image or pick a GIF, then
   crop it. Three steps in one dialog:  choose → (gifs) → crop.
   Still images are cropped for real and uploaded small; uploaded
   animated ones are stored whole with the crop kept in the URL
   (lib/crop.js). GIFs picked from Klipy aren't stored at all: the
   profile keeps Klipy's own link, plus the crop.
   onDone(url) saves it; the dialog closes once that resolves.
   ═══════════════════════════════════════════════════════════════ */

const MAX_MB = 10;
const OUT = { avatar: [512, 512], banner: [1600, 400] };
const TITLES = {
  avatar: { choose: 'Change profile photo', gif: 'Pick a GIF', crop: 'Crop your photo' },
  banner: { choose: 'Change cover', gif: 'Pick a GIF', crop: 'Crop your cover' },
};

// GIFs always; WebP and PNG only when they carry animation chunks.
async function isAnimated(file) {
  if (file.type === 'image/gif') return true;
  if (file.type !== 'image/webp' && file.type !== 'image/png') return false;
  const head = new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer());
  const text = String.fromCharCode(...head.subarray(0, Math.min(head.length, 64 * 1024)));
  return file.type === 'image/webp' ? text.includes('ANIM') : text.includes('acTL');
}

// Cut the crop out of a still image, at most the output size, as WebP.
async function cropStill(file, crop, [W, H]) {
  const bitmap = await createImageBitmap(file);
  const sx = crop.x * bitmap.width;
  const sy = crop.y * bitmap.height;
  const sw = crop.w * bitmap.width;
  const sh = crop.h * bitmap.height;
  const scale = Math.min(1, W / sw, H / sh);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  canvas.getContext('2d').drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.9));
  if (!blob) throw new Error('Couldn’t crop that image');
  return new File([blob], 'photo.webp', { type: blob.type });
}

export function GifGrid({ onPick }) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 350);
    return () => clearTimeout(t);
  }, [text]);

  const { data, isLoading, isError, error, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['gifs', q],
    queryFn: ({ pageParam }) => api.searchGifs(q, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.has_next ? last.page + 1 : undefined),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  const gifs = data?.pages.flatMap((p) => p.gifs) || [];

  return (
    <div>
      <label className="flex items-center gap-2.5 rounded-md border border-line bg-bg px-3.5 py-2.5 focus-within:border-[var(--pa,var(--color-accent))]">
        <Search size={16} className="text-subtle" />
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search GIFs — try “gojo”, “one piece”, “sleepy”"
          className="flex-1 bg-transparent text-[0.9375rem] placeholder:text-subtle focus:outline-none"
        />
      </label>
      <p className="mb-3 mt-4 text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-subtle">{q ? `Results for “${q}”` : 'Trending'}</p>

      {isError ? (
        <p className="py-10 text-center text-[0.875rem] text-muted">{error.message}</p>
      ) : isLoading ? (
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="skeleton aspect-square rounded-sm" />
          ))}
        </div>
      ) : gifs.length === 0 ? (
        <p className="py-10 text-center text-[0.875rem] text-muted">No GIFs for that. Try another word.</p>
      ) : (
        <>
          <div className="columns-2 gap-2 sm:columns-3 [&>*]:mb-2">
            {gifs.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onPick(g)}
                title={g.title}
                className="block w-full overflow-hidden rounded-sm bg-elevated outline-offset-2 transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-[var(--pa,var(--color-accent))]"
              >
                <img src={g.preview} alt={g.title} loading="lazy" className="block w-full" style={g.width ? { aspectRatio: `${g.width}/${g.height}` } : undefined} />
              </button>
            ))}
          </div>
          {hasNextPage && (
            <button
              type="button"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="mt-2 w-full rounded-md border border-line py-2.5 text-[0.875rem] font-semibold text-soft hover:bg-hover disabled:opacity-50"
            >
              {isFetchingNextPage ? 'Loading…' : 'More GIFs'}
            </button>
          )}
        </>
      )}
      <p className="mt-4 text-center text-[0.6875rem] tracking-[0.2em] text-subtle">POWERED BY KLIPY</p>
    </div>
  );
}

export default function MediaPicker({ open, shape = 'avatar', accent, onClose, onDone, onRemove }) {
  const [step, setStep] = useState('choose');
  const [source, setSource] = useState(null); // { src, file?, gifUrl?, animated }
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);

  const reset = () => {
    if (source?.file) URL.revokeObjectURL(source.src);
    setSource(null);
    setStep('choose');
    setProgress(null);
  };
  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type)) return toast.error('Pick a JPG, PNG, WebP or GIF');
    if (file.size > MAX_MB * 1024 * 1024) return toast.error(`Images can be up to ${MAX_MB} MB`);
    const animated = await isAnimated(file);
    setSource({ src: URL.createObjectURL(file), file, animated });
    setStep('crop');
  };

  const pickGif = (g) => {
    setSource({ src: g.url, gifUrl: g.url, animated: true });
    setStep('crop');
  };

  const apply = async (crop) => {
    setBusy(true);
    try {
      let url;
      if (source.gifUrl) {
        // Klipy GIFs are shown straight from Klipy: nothing stored on our side.
        url = withCrop(source.gifUrl, crop);
      } else if (source.animated) {
        url = withCrop(await uploadMedia(source.file, 'image', setProgress, { keep: true }), crop);
      } else {
        const still = await cropStill(source.file, crop, OUT[shape]);
        url = await uploadMedia(still, 'image', setProgress, { keep: true });
      }
      await onDone(url);
      setBusy(false);
      reset();
      onClose();
    } catch (err) {
      setBusy(false);
      setProgress(null);
      toast.error(err.message || 'Couldn’t save that. Try again.');
    }
  };

  const tile =
    'group flex flex-col rounded-xl items-center gap-3 border-2 border-line bg-bg px-4 py-7 text-center transition-colors hover:border-[var(--pa,var(--color-accent))]';

  return (
    <Modal open={open} onClose={close} title={TITLES[shape][step]} className="sm:!max-w-[41.25rem]">
      {/* The dialog is portalled out of the profile, so it brings the accent along */}
      <div className="p-5" style={accent ? { '--pa': accent } : undefined}>
        {step !== 'choose' && !busy && (
          <button
            type="button"
            onClick={reset}
            className="-mt-1 mb-3 flex items-center gap-1.5 text-[0.8125rem] font-semibold text-muted hover:text-text"
          >
            <ArrowLeft size={14} /> Back
          </button>
        )}

        {step === 'choose' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <label className={`${tile} cursor-pointer`}>
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--pa,var(--color-accent))]/15 text-[var(--pa,var(--color-accent))]">
                  <Upload size={24} />
                </span>
                <span className="text-[1rem] font-semibold">Upload image</span>
                <span className="text-[0.7812rem] text-muted">JPG, PNG, WebP or GIF · up to {MAX_MB} MB</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onChange={pickFile} />
              </label>
              <button type="button" onClick={() => setStep('gif')} className={tile}>
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--pa,var(--color-accent))]/15 text-[var(--pa,var(--color-accent))]">
                  <Sparkles size={24} />
                </span>
                <span className="text-[1rem] font-semibold">Choose a GIF</span>
                <span className="text-[0.7812rem] text-muted">Search anime, moods, anything</span>
              </button>
            </div>
            {onRemove && (
              <button
                type="button"
                onClick={async () => {
                  await onRemove();
                  close();
                }}
                className="mx-auto mt-5 flex items-center gap-1.5 text-[0.8125rem] font-semibold text-muted hover:text-red-400"
              >
                <Trash2 size={14} /> Remove current {shape === 'avatar' ? 'photo' : 'cover'}
              </button>
            )}
          </>
        )}

        {step === 'gif' && <GifGrid onPick={pickGif} />}

        {step === 'crop' && source && (
          <>
            <ImageCropper src={source.src} shape={shape} busy={busy} applyLabel="Apply" onCancel={reset} onApply={apply} />
            {busy && progress != null && (
              <div className="mt-3 h-1 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-[var(--pa,var(--color-accent))] transition-[width]" style={{ width: `${progress}%` }} />
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
