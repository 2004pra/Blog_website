import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { BookOpen, Pencil, Trash2 } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import Menu from '../ui/Menu.jsx';
import { useAuth } from '../../auth/context.js';
import { useDeletePost } from '../../api/queries.js';
import { fullDate, timeAgo } from '../../lib/format.js';

const PREVIEW = 320;

// A written story in the feed (X/Twitter-style row)
export default function PostItem({ post, avatar = '', index = 0 }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const deletePost = useDeletePost();
  const [expanded, setExpanded] = useState(false);

  const isMine = user?.id && user.id === post.user_id;
  const name = post.username || 'unknown';
  const content = post.content || '';
  const isLong = content.length > PREVIEW;
  const shown = isLong && !expanded ? `${content.slice(0, PREVIEW).trimEnd()}…` : content;
  const minutes = Math.max(1, Math.round(content.split(/\s+/).length / 200));
  const profileLink = isMine ? '/profile' : user ? `/users/${post.user_id}` : '/login';

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: Math.min(index, 4) * 0.04, ease: [0.22, 1, 0.36, 1] }}
      className="group/item relative flex gap-3.5 border-b border-line px-1 py-5"
    >
      <Link to={profileLink} className="shrink-0 transition-transform hover:scale-105">
        <Avatar name={name} src={avatar} size={44} />
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 text-[14px] leading-5">
            <Link to={profileLink} className="font-semibold hover:underline">
              {name}
            </Link>
            <span className="text-subtle"> wrote a story · </span>
            <time className="text-subtle" title={fullDate(post.created_at)}>
              {timeAgo(post.created_at)}
            </time>
          </div>
          {isMine && (
            <Menu
              triggerClassName="-mt-1.5 -mr-1"
              items={[
                { label: 'Edit story', icon: Pencil, onSelect: () => navigate(`/edit-post/${post.id}`) },
                {
                  label: 'Delete',
                  icon: Trash2,
                  danger: true,
                  onSelect: () => {
                    if (window.confirm('Delete this story? This can’t be undone.')) deletePost.mutate(post.id);
                  },
                },
              ]}
            />
          )}
        </div>

        <h2 className="mt-1.5 font-display text-[21px] font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">
          {post.title}
        </h2>
        <p className="mt-2 whitespace-pre-line text-[15.5px] leading-[1.7] text-soft [overflow-wrap:anywhere]">
          {shown}
        </p>

        <div className="mt-3 flex items-center gap-4 text-[13px] text-subtle">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen size={14} /> {minutes} min read
          </span>
          {isLong && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="font-semibold text-brand hover:underline"
            >
              {expanded ? 'Show less' : 'Read more'}
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
