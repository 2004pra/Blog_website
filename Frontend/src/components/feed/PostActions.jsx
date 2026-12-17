import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Heart, MessageCircle, Send } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import Avatar from '../ui/Avatar.jsx';
import { useAuth } from '../../auth/context.js';
import {
  useAddTargetComment,
  useReaction,
  useTargetComments,
  useToggleReaction,
} from '../../api/queries.js';
import { timeAgo } from '../../lib/format.js';

// Likes and comments for a story. Videos keep their own LikeButton and
// Comments components; this is the post-shaped equivalent, built on the
// generalised /likes/:type/:id and /comments/:type/:id routes.
export default function PostActions({ post, type = 'post' }) {
  const { isAuthed, user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');

  const { count, liked } = useReaction(type, post.id);
  const toggle = useToggleReaction(type, post.id);
  const { data: comments = [], isLoading } = useTargetComments(type, post.id, { enabled: open });
  const addComment = useAddTargetComment(type, post.id);

  // The server already sends counts with the feed, so show those until the
  // per-post queries have answered.
  const likeTotal = count || Number(post.likes || 0);
  const commentTotal = comments.length || Number(post.comments || 0);

  const requireLogin = () => {
    navigate('/login', { state: { from: '/' } });
    return false;
  };

  const onLike = () => {
    if (!isAuthed) return requireLogin();
    if (toggle.isPending) return false;
    return toggle.mutate(!liked);
  };

  const onComment = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    addComment.mutate(text, { onSuccess: () => setDraft('') });
  };

  return (
    <div className="mt-2 pt-1 md:mt-3 md:border-t md:border-line md:pt-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onLike}
          aria-pressed={liked}
          aria-label={liked ? 'Unlike' : 'Like'}
          className={`pill ${liked ? '!border-love/50 !text-love' : ''}`}
        >
          <motion.span
            key={liked ? 'on' : 'off'}
            initial={{ scale: 0.6 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 15 }}
            className="flex"
          >
            <Heart size={17} fill={liked ? 'currentColor' : 'none'} />
          </motion.span>
          {likeTotal > 0 && <span className="tabular-nums">{likeTotal}</span>}
        </button>

        <button
          type="button"
          onClick={() => (isAuthed ? setOpen((v) => !v) : requireLogin())}
          aria-expanded={open}
          className="pill"
        >
          <MessageCircle size={17} />
          {commentTotal > 0 ? <span className="tabular-nums">{commentTotal}</span> : 'Comment'}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <form onSubmit={onComment} className="mt-3 flex items-center gap-2">
              <Avatar name={user?.username || ''} src={user?.profile_pic_url} size={30} />
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Say something"
                maxLength={300}
                aria-label="Write a comment"
                className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-elevated px-3.5 text-[0.875rem] text-text placeholder:text-subtle focus:border-ember focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim() || addComment.isPending}
                aria-label="Post comment"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ember text-white transition-colors hover:bg-ember-hi disabled:opacity-40"
              >
                <Send size={16} />
              </button>
            </form>

            <div className="mt-3 space-y-3">
              {isLoading && <p className="text-[0.8125rem] text-subtle">Loading comments…</p>}
              {!isLoading && comments.length === 0 && (
                <p className="text-[0.8125rem] text-subtle">No comments yet. Be first.</p>
              )}
              {comments.map((c) => (
                <div key={c.id} className="flex gap-2.5">
                  <Link to={c.user_id === user?.id ? '/profile' : `/users/${c.user_id}`} className="shrink-0">
                    <Avatar name={c.username} src={c.profile_pic_url} size={30} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.8125rem]">
                      <Link
                        to={c.user_id === user?.id ? '/profile' : `/users/${c.user_id}`}
                        className="font-semibold hover:underline"
                      >
                        {c.username}
                      </Link>
                      <span className="text-subtle"> · {timeAgo(c.created_at)}</span>
                    </p>
                    <p className="mt-0.5 text-[0.875rem] leading-relaxed text-soft [overflow-wrap:anywhere]">
                      {c.comment}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
