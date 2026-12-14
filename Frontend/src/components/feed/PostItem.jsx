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
import SpoilerGate, { SpoilerChip } from '../spoiler/SpoilerGate.jsx';
import { CommunityTag, MobileByline } from './Byline.jsx';
import { fullDate, timeAgo } from '../../lib/format.js';
import { shareLink } from '../../lib/share.js';
import { useProfileLink } from '../../profile/cardContext.js';
import { touchScreen } from '../../lib/pointer.js';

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
  const card = useProfileLink(post.user_id);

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
      initial={touchScreen ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay: Math.min(index, 4) * 0.04, ease: [0.22, 1, 0.36, 1] }}
      className="frame feed-item mb-5 p-5"
    >
      <MobileByline
        communityId={post.community_id}
        name={name}
        avatar={pic}
        profileLink={profileLink}
        createdAt={post.created_at}
        menu={<Menu triggerClassName="-mr-2" items={menu} />}
      />

      <header className="hidden items-start gap-3.5 md:flex">
        <Link to={card.to} onClick={card.onClick} className="shrink-0 rounded-full border-2 border-[var(--c-paper)]">
          <Avatar name={name} src={pic} size={48} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={card.to} onClick={card.onClick} className="text-[1.0625rem] font-bold uppercase tracking-wide hover:underline">
            {name}
          </Link>
          <p className="text-[0.875rem] text-muted">
            @{name.toLowerCase()} · <time title={fullDate(post.created_at)}>{timeAgo(post.created_at)}</time>
          </p>
          <CommunityTag communityId={post.community_id} className="mt-1.5" />
        </div>
        <Menu triggerClassName="-mr-1" items={menu} />
      </header>

      <div className="mt-2 md:mt-3 md:pl-[3.875rem]">
        <SpoilerChip spoiler={post.spoiler} className="mb-2" />
        <SpoilerGate item={post}>
        <h2 className="font-display text-[1.125rem] font-bold leading-snug md:text-[1.5rem] md:leading-tight [overflow-wrap:anywhere]">{post.title}</h2>
        <p className="mt-1 whitespace-pre-line text-[0.9375rem] leading-[1.6] text-soft md:mt-1.5 md:text-[1.0312rem] md:leading-[1.65] [overflow-wrap:anywhere]">
          {shown}
        </p>
        {isLong && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-1 text-[0.9375rem] font-semibold text-ember-hi hover:underline"
          >
            {expanded ? 'Show less' : 'Read more'}
          </button>
        )}

        <ImageGrid images={post.images} alt={post.title} />
        <FileList files={post.files} />
        </SpoilerGate>

        <div className="mt-4 hidden flex-wrap items-center gap-2.5 md:flex">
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
