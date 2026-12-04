import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, CloudUpload, Film, X } from 'lucide-react';
import { toast } from 'sonner';
import { uploadToCloudinary } from '../api/client.js';
import { useCommunities, useCreateVideo } from '../api/queries.js';
import PageHeader from '../app/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import { Page } from '../components/ui/bits.jsx';
import { cn } from '../lib/format.js';

// Cloudinary's free tier allows 100 MB, but every upload also costs bandwidth
// on each view, so keep files small enough that watching them stays cheap.
const MAX_MB = 40;
// Uploads are compressed to ~5 MB a minute; three minutes keeps each video
// around 15 MB, so the free plan can hold thousands of them.
const MAX_MINUTES = 3;

// Read a local file's length without uploading it.
function videoLength(file) {
  return new Promise((resolve) => {
    const probe = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (seconds) => {
      URL.revokeObjectURL(url);
      resolve(seconds);
    };
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => done(probe.duration);
    probe.onerror = () => done(NaN); // unreadable here: let Cloudinary decide
    probe.src = url;
  });
}

export default function UploadVideo() {
  const navigate = useNavigate();
  const location = useLocation();
  const createVideo = useCreateVideo();
  const inputRef = useRef(null);
  // The community page links here with a target already chosen.
  const [communityId, setCommunityId] = useState(location.state?.communityId || null);
  const { data: communities = [] } = useCommunities();
  const mine = communities.filter((c) => c.is_member);
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [progress, setProgress] = useState(null); // null = idle, 0–100 uploading
  const [done, setDone] = useState(false);

  // Local preview of the chosen file (the URL is released when the file changes)
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const pick = async (candidate) => {
    if (!candidate) return;
    if (!candidate.type.startsWith('video/')) return toast.error('That isn’t a video file');
    if (candidate.size > MAX_MB * 1024 * 1024) return toast.error(`Videos must be under ${MAX_MB} MB`);
    const seconds = await videoLength(candidate);
    if (seconds > MAX_MINUTES * 60 + 1) {
      return toast.error(`Videos can be up to ${MAX_MINUTES} minutes long`);
    }
    setFile(candidate);
    if (!title) setTitle(candidate.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 100));
  };

  const uploading = progress != null && !done;
  const valid = file && title.trim() && description.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (!valid || uploading) return;
    try {
      setProgress(0);
      const url = await uploadToCloudinary(file, 'video', setProgress);
      await createVideo.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        url,
        communityId,
      });
      setDone(true);
      toast.success('Your video is live');
      // Land where the video actually went.
      const target = mine.find((c) => c.id === communityId);
      setTimeout(() => navigate(target ? `/communities/${target.slug}` : '/videos'), 900);
    } catch (err) {
      setProgress(null);
      toast.error(err.message);
    }
  };

  return (
    <Page>
      <form onSubmit={submit}>
        <PageHeader title="Upload a video" back actions={false}>
          <Button type="submit" size="sm" disabled={!valid} loading={uploading}>
            Publish
          </Button>
        </PageHeader>

        {!file ? (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pick(e.dataTransfer.files?.[0]);
            }}
            className={cn(
              'group relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition-all duration-300',
              dragging ? 'scale-[1.01] border-ember bg-ember/10' : 'border-line-strong bg-surface hover:border-ember/50 hover:bg-surface'
            )}
          >
            <motion.span
              animate={dragging ? { y: -8, scale: 1.1 } : { y: 0, scale: 1 }}
              className="mb-5 flex h-20 w-20 items-center justify-center rounded-xl bg-gradient-to-br from-brand/30 to-ember/20 text-[#9cc5ff]"
            >
              <CloudUpload size={36} />
            </motion.span>
            <span className="font-display text-2xl font-semibold">
              {dragging ? 'Drop it here' : 'Drag a video here'}
            </span>
            <span className="mt-1.5 text-sm text-muted">or click to choose a file · MP4, MOV, WebM · up to {MAX_MB} MB and {MAX_MINUTES} min</span>
            <span className="pointer-events-none absolute -bottom-24 h-48 w-2/3 rounded-full bg-ember/20 blur-3xl transition-opacity group-hover:opacity-100" />
          </motion.button>
        ) : (
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="relative">
            <video src={preview} controls playsInline className="aspect-video w-full rounded-xl border border-line bg-black object-contain" />
            {!uploading && !done && (
              <button
                type="button"
                onClick={() => setFile(null)}
                aria-label="Remove video"
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/80"
              >
                <X size={18} />
              </button>
            )}
            <p className="mt-2 flex items-center gap-2 px-1 text-xs text-subtle">
              <Film size={13} /> {file.name} · {(file.size / (1024 * 1024)).toFixed(1)} MB
            </p>
          </motion.div>
        )}
        <input ref={inputRef} type="file" accept="video/*" hidden onChange={(e) => pick(e.target.files?.[0])} />

        <AnimatePresence>
          {progress != null && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-5 overflow-hidden rounded-md border border-line bg-surface p-4"
            >
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  {done ? (
                    <>
                      <CheckCircle2 size={17} className="text-mint" /> Published
                    </>
                  ) : progress < 100 ? (
                    'Uploading…'
                  ) : (
                    'Compressing… this can take a minute'
                  )}
                </span>
                <span className="tabular-nums text-muted">{progress}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-elevated">
                <motion.div
                  className="h-full rounded-full bg-[linear-gradient(90deg,#ff6b35,#ffc247)]"
                  animate={{ width: `${progress}%` }}
                  transition={{ ease: 'easeOut' }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-soft">Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              placeholder="What’s this video about?"
              className="h-12 w-full rounded-md border border-line bg-surface px-4 text-[15px] placeholder:text-subtle transition-colors focus:border-ember/60 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-2 flex justify-between text-sm font-semibold text-soft">
              Description <span className="font-normal text-subtle">{description.length}/1000</span>
            </span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={4}
              placeholder="Add some context for viewers"
              className="w-full resize-none rounded-md border border-line bg-surface px-4 py-3 text-[15px] leading-relaxed placeholder:text-subtle transition-colors focus:border-ember/60 focus:outline-none"
            />
          </label>

          {mine.length > 0 && (
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-soft">Post to</span>
              <select
                value={communityId || ''}
                onChange={(e) => setCommunityId(e.target.value || null)}
                className="h-12 w-full rounded-md border border-line bg-surface px-4 text-[15px] transition-colors focus:border-ember/60 focus:outline-none"
              >
                <option value="">Videos — everyone on Koma</option>
                {mine.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </form>
    </Page>
  );
}
