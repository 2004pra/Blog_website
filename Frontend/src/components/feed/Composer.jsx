import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Clapperboard, Maximize2 } from 'lucide-react';
import { toast } from 'sonner';
import Avatar from '../ui/Avatar.jsx';
import Button from '../ui/Button.jsx';
import { useAuth } from '../../auth/context.js';
import { useCreatePost } from '../../api/queries.js';
import { cn } from '../../lib/format.js';

const MAX = 5000;

// "What's happening?" box that expands into a quick story editor right in the feed
export default function Composer() {
  const { user } = useAuth();
  const createPost = useCreatePost();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const titleRef = useRef(null);

  const canPost = title.trim() && content.trim() && content.length <= MAX;

  const submit = (e) => {
    e.preventDefault();
    if (!canPost) return;
    createPost.mutate(
      { title: title.trim(), content: content.trim() },
      {
        onSuccess: () => {
          toast.success('Your story is live');
          setTitle('');
          setContent('');
          setOpen(false);
        },
        onError: (error) => toast.error(error.message),
      }
    );
  };

  return (
    <motion.form
      layout
      onSubmit={submit}
      transition={{ type: 'spring', stiffness: 400, damping: 36 }}
      className={cn(
        'rounded-3xl border bg-surface/70 p-3.5 backdrop-blur transition-colors',
        open ? 'border-brand/40 shadow-[0_0_0_4px_rgba(59,140,255,0.08)]' : 'border-line'
      )}
    >
      <div className="flex items-center gap-3">
        <Avatar name={user.username} src={user.profile_pic_url} size={42} />
        {!open ? (
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setTimeout(() => titleRef.current?.focus(), 50);
            }}
            className="h-11 flex-1 truncate rounded-full bg-elevated/70 px-4 text-left text-[15px] text-subtle transition-colors hover:bg-hover hover:text-muted"
          >
            What’s on your mind, {user.username}?
          </button>
        ) : (
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Give it a title"
            maxLength={140}
            className="h-11 flex-1 bg-transparent font-display text-xl font-semibold placeholder:text-subtle focus:outline-none"
          />
        )}
        {!open && (
          <Link
            to="/upload-video"
            aria-label="Upload a video"
            className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-brand/10 hover:text-brand"
          >
            <Clapperboard size={20} />
          </Link>
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write something worth reading…"
              rows={4}
              className="mt-2 w-full resize-none bg-transparent px-[54px] text-[15.5px] leading-relaxed text-soft placeholder:text-subtle focus:outline-none"
              onInput={(e) => {
                e.currentTarget.style.height = 'auto';
                e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
              }}
            />
            <div className="mt-2 flex items-center gap-2 border-t border-line pt-3 pl-[54px]">
              <Link
                to="/upload-video"
                className="flex h-9 w-9 items-center justify-center rounded-full text-brand hover:bg-brand/10"
                aria-label="Upload a video instead"
              >
                <Clapperboard size={18} />
              </Link>
              <Link
                to="/create-post"
                state={{ title, content }}
                className="flex h-9 w-9 items-center justify-center rounded-full text-brand hover:bg-brand/10"
                aria-label="Open the full editor"
              >
                <Maximize2 size={17} />
              </Link>
              <span
                className={cn(
                  'ml-auto text-xs tabular-nums',
                  content.length > MAX ? 'text-love' : 'text-subtle'
                )}
              >
                {content.length > 0 && `${content.length}/${MAX}`}
              </span>
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={!canPost} loading={createPost.isPending}>
                Post
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.form>
  );
}
