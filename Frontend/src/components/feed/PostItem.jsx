import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { BookOpen, Pencil, Share2, Trash2 } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import Menu from '../ui/Menu.jsx';
import { useAuth } from '../../auth/context.js';
import { useDeletePost } from '../../api/queries.js';
import ImageGrid from './ImageGrid.jsx';
import FileList from './FileList.jsx';
import PostActions from './PostActions.jsx';
import { fullDate, timeAgo } from '../../lib/format.js';
import { shareLink } from '../../lib/share.js';

const PREVIEW = 320;

// A written story in the feed
export default function PostItem({ post, avatar = '', index = 0 }) {
  // The API now carries profile_pic_url on every post; `avatar` stays as a
  // fallback for callers that still pass one in.
  const pic = post.profile_pic_url || avatar;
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

  const menu = [
    { label: 'Share', icon: Share2, onSelect: () => shareLink(`/search?q=${encodeURIComponent(post.title)}`, post.title) },
    ...(isMine
      ? [
          { label: 'Edit story', icon: Pencil, onSelect: () => navigate(`/edit-post/${post.id}`) },
          {
            label: 'Delete',
            icon: Trash2,
            danger: true,
            onSelect: () => {
              if (window.confirm('Delete this story? This can’t be undone.')) deletePost.mutate(post.id);
            },
          },
        ]
      : []),
  ];

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay: Math.min(index, 4) * 0.04, ease: [0.22, 1, 0.36, 1] }}
      className="frame mb-5 p-5"
    >
      <header className="flex items-start gap-3.5">
        <Link to={profileLink} className="shrink-0 rounded-full border-2 border-[var(--c-paper)]">
          <Avatar name={name} src={pic} size={48} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={profileLink} className="text-[17px] font-bold uppercase tracking-wide hover:underline">
            {name}
          </Link>
          <p className="text-[14px] text-muted">
            @{name.toLowerCase()} · <time title={fullDate(post.created_at)}>{timeAgo(post.created_at)}</time>
          </p>
        </div>
        <Menu triggerClassName="-mr-1" items={menu} />
      </header>

      <div className="mt-3 sm:pl-[62px]">
        <h2 className="font-display text-[24px] font-bold leading-tight [overflow-wrap:anywhere]">{post.title}</h2>
        <p className="mt-1.5 whitespace-pre-line text-[16.5px] leading-[1.65] text-soft [overflow-wrap:anywhere]">
          {shown}
        </p>
        {isLong && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-1 text-[15px] font-semibold text-ember-hi hover:underline"
          >
            {expanded ? 'Show less' : 'Read more'}
          </button>
        )}

        <ImageGrid images={post.images} alt={post.title} />
        <FileList files={post.files} />

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <span className="pill pointer-events-none">
            <BookOpen size={17} /> {minutes} min read
          </span>
          <span className="pill pointer-events-none !border-ember/40 !text-peach">#story</span>
        </div>

        <PostActions post={post} />
      </div>
    </motion.article>
  );
}
