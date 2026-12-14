import { useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { FileQuestion, FileText, ImagePlus, Loader2, Paperclip, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../auth/context.js';
import { useCommunities, useCreatePost, usePosts, useUpdatePost } from '../api/queries.js';
import { uploadMedia } from '../api/client.js';
import PageHeader from '../app/PageHeader.jsx';
import SeriesPicker from '../components/spoiler/SeriesPicker.jsx';
import { toTag } from '../lib/anime.js';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, Page } from '../components/ui/bits.jsx';
import { cn, fileSize } from '../lib/format.js';

const TITLE_MAX = 140;
const BODY_MAX = 5000;

const MAX_IMAGES = 6;
const MAX_FILES = 3;
const MAX_FILE_MB = 20;

function Editor({
  initialTitle,
  initialContent,
  initialImages = [],
  initialFiles = [],
  initialCommunity = null,
  initialSpoiler = null,
  editingId,
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const createPost = useCreatePost();
  const updatePost = useUpdatePost();
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [images, setImages] = useState(initialImages);
  const [files, setFiles] = useState(initialFiles);
  const [uploading, setUploading] = useState(0);
  const [attaching, setAttaching] = useState(false);
  const [communityId, setCommunityId] = useState(initialCommunity);
  const [spoiler, setSpoiler] = useState(initialSpoiler);
  const { data: communities = [] } = useCommunities();
  // You can only post into a community you belong to.
  const mine = communities.filter((c) => c.is_member);
  const fileRef = useRef(null);
  const pdfRef = useRef(null);

  // Upload each file, then keep only the returned URLs.
  const addImages = async (event) => {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    const room = MAX_IMAGES - images.length;
    if (room <= 0) return toast.error(`Up to ${MAX_IMAGES} photos`);

    const picked = files.slice(0, room).filter((f) => {
      if (!f.type.startsWith('image/')) {
        toast.error(`${f.name} is not an image`);
        return false;
      }
      if (f.size > 8 * 1024 * 1024) {
        toast.error(`${f.name} is over 8 MB`);
        return false;
      }
      return true;
    });
    if (!picked.length) return undefined;

    setUploading(picked.length);
    try {
      const urls = [];
      for (const file of picked) {
        // Sequential: the signature endpoint is one request per upload.
        urls.push(await uploadMedia(file, 'image'));
        setUploading((n) => n - 1);
      }
      setImages((prev) => [...prev, ...urls]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(0);
    }
    return undefined;
  };

  const removeImage = (url) => setImages((prev) => prev.filter((u) => u !== url));

  // PDFs are stored and served back as-is — no
  // transform, no derived copies, nothing fetched until a reader clicks.
  const addFiles = async (event) => {
    const picked = [...(event.target.files || [])];
    event.target.value = '';

    const room = MAX_FILES - files.length;
    if (room <= 0) return toast.error(`Up to ${MAX_FILES} PDFs`);

    const allowed = picked.slice(0, room).filter((f) => {
      if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) {
        toast.error(`${f.name} is not a PDF`);
        return false;
      }
      if (f.size > MAX_FILE_MB * 1024 * 1024) {
        toast.error(`${f.name} is over ${MAX_FILE_MB} MB`);
        return false;
      }
      return true;
    });
    if (!allowed.length) return undefined;

    setAttaching(true);
    try {
      const added = [];
      for (const file of allowed) {
        // Sequential, like photos: one signature request per upload.
        const url = await uploadMedia(file, 'raw');
        added.push({ url, name: file.name, size: file.size });
      }
      setFiles((prev) => [...prev, ...added]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAttaching(false);
    }
    return undefined;
  };

  const removeFile = (url) => setFiles((prev) => prev.filter((f) => f.url !== url));

  const busy = createPost.isPending || updatePost.isPending;
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  const valid = title.trim() && content.trim() && content.length <= BODY_MAX;
  const fileKeys = (list) => list.map((f) => f.url).join();
  const dirty =
    title !== initialTitle ||
    content !== initialContent ||
    images.join() !== initialImages.join() ||
    fileKeys(files) !== fileKeys(initialFiles) ||
    JSON.stringify(spoiler) !== JSON.stringify(initialSpoiler);

  const publish = (e) => {
    e.preventDefault();
    if (!valid) return;
    const payload = { title: title.trim(), content: content.trim(), images, files, communityId, spoiler: spoiler ? toTag(spoiler, spoiler.n) : null };
    const options = {
      onSuccess: () => {
        toast.success(editingId ? 'Story updated' : 'Your story is live');
        navigate(editingId ? '/profile' : '/');
      },
      onError: (error) => toast.error(error.message),
    };
    if (editingId) updatePost.mutate({ id: editingId, ...payload }, options);
    else createPost.mutate(payload, options);
  };

  const cancel = () => {
    if (dirty && !window.confirm('Discard your changes?')) return;
    navigate(-1);
  };

  return (
    <form onSubmit={publish}>
      <PageHeader title={editingId ? 'Edit story' : 'New story'} back actions={false}>
        <Button variant="ghost" size="sm" onClick={cancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={!valid} loading={busy}>
          {editingId ? 'Save' : 'Publish'}
        </Button>
      </PageHeader>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-xl border border-line bg-surface p-5 sm:p-8"
      >
        <div className="mb-6 flex items-center gap-3">
          <Avatar name={user.username} src={user.profile_pic_url} size={40} />
          <div>
            <p className="text-sm font-semibold">{user.username}</p>
            <p className="text-xs text-subtle">{editingId ? 'Editing a story' : 'Writing a story'}</p>
          </div>
        </div>

        {(images.length > 0 || uploading > 0) && (
          <div className="mb-5 flex flex-wrap gap-2">
            {images.map((url) => (
              <span key={url} className="relative">
                <img src={url} alt="" className="h-20 w-20 rounded-xl border border-line object-cover" />
                <button
                  type="button"
                  onClick={() => removeImage(url)}
                  aria-label="Remove photo"
                  className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-bg bg-elevated text-muted hover:text-love"
                >
                  <X size={13} />
                </button>
              </span>
            ))}
            {uploading > 0 && (
              <span className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-line-strong text-subtle">
                <Loader2 size={18} className="animate-spin" />
              </span>
            )}
          </div>
        )}

        {files.length > 0 && (
          <ul className="mb-5 flex flex-col gap-2">
            {files.map((file) => (
              <li
                key={file.url}
                className="flex items-center gap-3 rounded-xl border border-line bg-elevated px-3 py-2"
              >
                <FileText size={16} className="shrink-0 text-ember-hi" />
                <span className="min-w-0 flex-1 truncate text-[0.875rem]">{file.name}</span>
                <span className="shrink-0 text-[0.75rem] text-subtle">{fileSize(file.size)}</span>
                <button
                  type="button"
                  onClick={() => removeFile(file.url)}
                  aria-label={`Remove ${file.name}`}
                  className="shrink-0 text-muted hover:text-love"
                >
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <textarea
          value={title}
          onChange={(e) => setTitle(e.target.value.replace(/\n/g, ''))}
          maxLength={TITLE_MAX}
          rows={1}
          autoFocus
          placeholder="Title"
          className="w-full resize-none bg-transparent font-display text-[2.125rem] font-semibold leading-tight tracking-tight placeholder:text-subtle/60 focus:outline-none sm:text-[2.625rem]"
          onInput={(e) => {
            e.currentTarget.style.height = 'auto';
            e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
          }}
        />
        <div className="my-5 h-px bg-line-strong" />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Tell your story…"
          className="min-h-[40dvh] w-full resize-none bg-transparent font-serif text-[1.3125rem] leading-[1.65] text-soft placeholder:text-subtle/60 focus:outline-none"
          onInput={(e) => {
            e.currentTarget.style.height = 'auto';
            e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
          }}
        />
        <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={images.length >= MAX_IMAGES || uploading > 0}
            className="pill disabled:opacity-40"
          >
            <ImagePlus size={16} />
            {images.length > 0 ? `Photos ${images.length}/${MAX_IMAGES}` : 'Add photos'}
          </button>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={addImages} />

          <button
            type="button"
            onClick={() => pdfRef.current?.click()}
            disabled={files.length >= MAX_FILES || attaching}
            className="pill disabled:opacity-40"
          >
            {attaching ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Paperclip size={16} />
            )}
            {files.length > 0 ? `PDFs ${files.length}/${MAX_FILES}` : 'Attach PDF'}
          </button>
          <input
            ref={pdfRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            hidden
            onChange={addFiles}
          />

          {uploading > 0 && (
            <span className="text-[0.8125rem] text-subtle">Uploading {uploading}…</span>
          )}

          {!editingId && mine.length > 0 && (
            <label className="ml-auto flex items-center gap-2 text-[0.8125rem] text-muted">
              Post to
              <select
                value={communityId || ''}
                onChange={(e) => setCommunityId(e.target.value || null)}
                className="h-9 rounded-xl border border-line bg-elevated px-2.5 text-[0.8438rem] text-text focus:border-ember focus:outline-none"
              >
                <option value="">Your feed</option>
                {mine.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </motion.div>

      <div className="mt-4">
        <SeriesPicker value={spoiler} onChange={setSpoiler} />
      </div>

      <div className="mt-4 flex items-center justify-between px-2 text-xs text-subtle">
        <span>
          {words} {words === 1 ? 'word' : 'words'} · {Math.max(1, Math.round(words / 200))} min read
        </span>
        <span className={cn('tabular-nums', content.length > BODY_MAX && 'font-semibold text-love')}>
          {content.length}/{BODY_MAX}
        </span>
      </div>
    </form>
  );
}

export default function PostEditor() {
  const { postId } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { data: posts = [], isLoading } = usePosts();

  if (!postId) {
    // Composer can hand over a draft via router state
    const draft = location.state || {};
    return (
      <Page>
        <Editor
          initialTitle={draft.title || ''}
          initialContent={draft.content || ''}
          initialCommunity={draft.communityId || null}
          initialSpoiler={draft.spoiler || null}
        />
      </Page>
    );
  }

  if (isLoading) {
    return (
      <Page>
        <PageHeader title="Edit story" back actions={false} />
        <div className="skeleton h-[50dvh] rounded-xl" />
      </Page>
    );
  }

  const post = posts.find((p) => p.id === postId);
  if (!post || post.user_id !== user.id) {
    return (
      <Page>
        <PageHeader title="Edit story" back actions={false} />
        <EmptyState
          icon={FileQuestion}
          title="You can’t edit this story"
          body="It may have been deleted, or it belongs to someone else."
          action={<Button to="/profile">Go to your profile</Button>}
        />
      </Page>
    );
  }

  return (
    <Page>
      <Editor
        key={post.id}
        initialTitle={post.title}
        initialContent={post.content}
        initialImages={post.images || []}
        initialFiles={post.files || []}
        initialSpoiler={post.spoiler || null}
        editingId={post.id}
      />
    </Page>
  );
}
