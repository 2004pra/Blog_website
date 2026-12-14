import { EyeOff, Heart, MessageCircle, Pin } from 'lucide-react';
import { useSpoiler } from '../spoiler/useSpoiler.js';
import { unitShort } from '../../lib/anime.js';
import { compact, timeAgo } from '../../lib/format.js';

/* One story as a manga panel. The panel's frame comes from the profile
   (.pf-frame-* on an ancestor); `big` panels give the words more room. */
function StoryPanelBody({ post, n, big = false, pinned = false, onOpen, className = '' }) {
  const image = post.images?.[0];
  const url = typeof image === 'string' ? image : image?.url;
  return (
    <button
      type="button"
      onClick={() => onOpen(post)}
      className={`pf-panel group flex h-full min-h-[9.375rem] w-full flex-col overflow-hidden text-left ${className}`}
    >
      {url && (
        <span className={`block w-full shrink-0 overflow-hidden bg-elevated ${big || pinned ? 'h-[45%] min-h-[7.5rem]' : 'h-[42%]'}`}>
          <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
        </span>
      )}
      <span className="flex min-h-0 flex-1 flex-col p-4">
        <span className="flex items-center gap-2">
          {pinned && (
            <span className="pf-no flex items-center gap-1">
              <Pin size={11} /> PINNED
            </span>
          )}
          <span className="pf-no ml-auto">#{String(n).padStart(2, '0')}</span>
        </span>
        <span
          className={`mt-1.5 font-display font-semibold leading-[1.15] text-text [overflow-wrap:anywhere] ${
            big || pinned ? 'text-[1.5rem] sm:text-[1.75rem]' : 'text-[1.125rem]'
          }`}
        >
          {post.title}
        </span>
        <span
          className={`mt-2 min-h-0 overflow-hidden text-[0.875rem] leading-relaxed text-muted [overflow-wrap:anywhere] ${
            big || pinned ? 'line-clamp-5' : url ? 'line-clamp-1' : 'line-clamp-3'
          }`}
        >
          {post.content}
        </span>
        <span className="mt-auto flex items-center gap-3 pt-3 text-[0.75rem] text-subtle">
          <span>{timeAgo(post.created_at)}</span>
          {post.likes > 0 && (
            <span className="flex items-center gap-1">
              <Heart size={12} /> {compact(post.likes)}
            </span>
          )}
          {post.comments > 0 && (
            <span className="flex items-center gap-1">
              <MessageCircle size={12} /> {compact(post.comments)}
            </span>
          )}
          <span className="ml-auto text-[var(--pa)] opacity-0 transition-opacity group-hover:opacity-100">Read →</span>
        </span>
      </span>
    </button>
  );
}

// A story tagged as a spoiler you haven't reached shows as a covered panel.
export default function StoryPanel(props) {
  const { locked, spoiler: s } = useSpoiler(props.post);
  if (!locked) return <StoryPanelBody {...props} />;
  return (
    <button
      type="button"
      onClick={() => props.onOpen(props.post)}
      className={`pf-panel flex h-full min-h-[9.375rem] w-full flex-col items-center justify-center gap-2 p-4 text-center ${props.className || ''}`}
    >
      {s.image && <img src={s.image} alt="" className="h-16 w-12 rounded-md object-cover opacity-60 blur-[0.0625rem]" />}
      <span className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-[var(--pa)]">
        <EyeOff size={13} /> Spoiler
      </span>
      <span className="text-[0.875rem] text-muted">
        {s.title} · {unitShort(s.type)} {s.n}
      </span>
    </button>
  );
}
