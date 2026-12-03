import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { FileQuestion } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../auth/context.js';
import { useCreatePost, usePosts, useUpdatePost } from '../api/queries.js';
import PageHeader from '../app/PageHeader.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, Page } from '../components/ui/bits.jsx';
import { cn } from '../lib/format.js';

const TITLE_MAX = 140;
const BODY_MAX = 5000;

function Editor({ initialTitle, initialContent, editingId }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const createPost = useCreatePost();
  const updatePost = useUpdatePost();
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);

  const busy = createPost.isPending || updatePost.isPending;
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  const valid = title.trim() && content.trim() && content.length <= BODY_MAX;
  const dirty = title !== initialTitle || content !== initialContent;

  const publish = (e) => {
    e.preventDefault();
    if (!valid) return;
    const payload = { title: title.trim(), content: content.trim() };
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
        className="rounded-[28px] border border-line bg-surface/60 p-5 backdrop-blur sm:p-8"
      >
        <div className="mb-6 flex items-center gap-3">
          <Avatar name={user.username} src={user.profile_pic_url} size={40} />
          <div>
            <p className="text-sm font-semibold">{user.username}</p>
            <p className="text-xs text-subtle">{editingId ? 'Editing a story' : 'Writing a story'}</p>
          </div>
        </div>

        <textarea
          value={title}
          onChange={(e) => setTitle(e.target.value.replace(/\n/g, ''))}
          maxLength={TITLE_MAX}
          rows={1}
          autoFocus
          placeholder="Title"
          className="w-full resize-none bg-transparent font-display text-[34px] font-semibold leading-tight tracking-tight placeholder:text-subtle/60 focus:outline-none sm:text-[42px]"
          onInput={(e) => {
            e.currentTarget.style.height = 'auto';
            e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
          }}
        />
        <div className="my-5 h-px bg-gradient-to-r from-brand/50 via-violet/30 to-transparent" />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Tell your story…"
          className="min-h-[40dvh] w-full resize-none bg-transparent font-serif text-[21px] leading-[1.65] text-soft placeholder:text-subtle/60 focus:outline-none"
          onInput={(e) => {
            e.currentTarget.style.height = 'auto';
            e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
          }}
        />
      </motion.div>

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
        <Editor initialTitle={draft.title || ''} initialContent={draft.content || ''} />
      </Page>
    );
  }

  if (isLoading) {
    return (
      <Page>
        <PageHeader title="Edit story" back actions={false} />
        <div className="skeleton h-[50dvh] rounded-[28px]" />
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
      <Editor key={post.id} initialTitle={post.title} initialContent={post.content} editingId={post.id} />
    </Page>
  );
}
