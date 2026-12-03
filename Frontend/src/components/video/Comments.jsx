import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { MessageCircle, SendHorizontal } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import Button from '../ui/Button.jsx';
import { useAuth } from '../../auth/context.js';
import { useAddComment, useComments } from '../../api/queries.js';
import { fullDate, timeAgo } from '../../lib/format.js';

export default function Comments({ videoId }) {
  const { user, isAuthed } = useAuth();
  const { data: comments = [], isLoading } = useComments(videoId);
  const addComment = useAddComment(videoId);
  const [text, setText] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    addComment.mutate(value, { onSuccess: () => setText('') });
  };

  return (
    <section id="comments" className="scroll-mt-24">
      <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold">
        Comments
        {isAuthed && <span className="text-base font-normal text-subtle">{comments.length}</span>}
      </h2>

      {!isAuthed ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-line bg-surface p-5 sm:flex-row sm:items-center">
          <MessageCircle className="text-ember" size={22} />
          <p className="flex-1 text-[15px] text-muted">Log in to read the conversation and join in.</p>
          <Button to="/login" size="sm">Log in</Button>
        </div>
      ) : (
        <>
          <form onSubmit={submit} className="mb-6 flex items-start gap-3">
            <Avatar name={user.username} src={user.profile_pic_url} size={38} />
            <div className="flex flex-1 items-end gap-2 rounded-xl border border-line bg-surface p-1.5 pl-4 transition-colors focus-within:border-ember/50">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) submit(e);
                }}
                rows={1}
                maxLength={300}
                placeholder="Add a comment…"
                className="max-h-40 min-h-[38px] flex-1 resize-none bg-transparent py-2 text-[15px] placeholder:text-subtle focus:outline-none"
                onInput={(e) => {
                  e.currentTarget.style.height = 'auto';
                  e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                }}
              />
              <Button type="submit" size="icon-sm" disabled={!text.trim()} loading={addComment.isPending} aria-label="Post comment" className="!h-9 !w-9">
                <SendHorizontal size={16} />
              </Button>
            </div>
          </form>

          {isLoading ? (
            <div className="space-y-4">
              {[0, 1].map((i) => (
                <div key={i} className="flex gap-3">
                  <div className="skeleton h-9 w-9 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-3 w-32" />
                    <div className="skeleton h-3.5 w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : comments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line-strong px-5 py-8 text-center text-[15px] text-muted">
              No comments yet. Start the conversation.
            </p>
          ) : (
            <ul className="space-y-5">
              <AnimatePresence initial={false}>
                {comments.map((c) => (
                  <motion.li
                    key={c.id}
                    layout
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex gap-3"
                  >
                    <Link to={c.user_id === user.id ? '/profile' : `/users/${c.user_id}`}>
                      <Link to={`/users/${c.user_id}`} className="shrink-0">
                        <Avatar name={c.username} src={c.profile_pic_url} size={36} />
                      </Link>
                    </Link>
                    <div className="min-w-0">
                      <p className="text-[13px]">
                        <Link
                          to={c.user_id === user.id ? '/profile' : `/users/${c.user_id}`}
                          className="font-semibold hover:underline"
                        >
                          {c.username}
                        </Link>
                        <span className="text-subtle" title={fullDate(c.created_at)}> · {timeAgo(c.created_at)}</span>
                      </p>
                      <p className="mt-0.5 whitespace-pre-line text-[15px] leading-relaxed text-soft [overflow-wrap:anywhere]">
                        {c.comment}
                      </p>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </>
      )}
    </section>
  );
}
