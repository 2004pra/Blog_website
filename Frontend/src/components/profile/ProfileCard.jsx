import CroppedImage from '../ui/CroppedImage.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { useMyProfile, usePosts, useUserProfile, useVideos } from '../../api/queries.js';
import { useAuth } from '../../auth/context.js';
import { ProfileCardContext } from '../../profile/cardContext.js';
import { accentHex, readStyle } from '../../profile/style.js';
import { compact, timeAgo, timestamp } from '../../lib/format.js';
import Avatar from '../ui/Avatar.jsx';
import FollowButton from '../FollowButton.jsx';
import ThemeSong from './ThemeSong.jsx';

/* ═══════════════════════════════════════════════════════════════
   The profile card: what you get by clicking someone's name or photo.
   A small panel beside the click, not a whole page; the whole page is
   one button away. It wears the owner's colour and frame.
   ═══════════════════════════════════════════════════════════════ */

const W = 340;

function Card({ userId, rect, onClose, onOpenFull }) {
  const { user } = useAuth();
  const isOwn = userId === user?.id;
  const me = useMyProfile();
  const other = useUserProfile(isOwn ? null : userId);
  const { data: allPosts = [] } = usePosts();
  const { data: allVideos = [] } = useVideos();
  const box = useRef(null);

  const data = isOwn
    ? {
        name: user.username,
        pic: user.profile_pic_url || me.data?.user?.profile_pic_url,
        banner: me.data?.user?.banner_url,
        bio: me.data?.user?.bio,
        style: me.data?.user?.style,
      }
    : {
        name: other.data?.profile_username,
        pic: other.data?.profile_pic,
        banner: other.data?.profile_banner,
        bio: other.data?.profile_bio,
        style: other.data?.profile_style,
      };
  const style = readStyle(data.style);
  const loading = isOwn ? me.isLoading : other.isLoading;

  const posts = useMemo(
    () => allPosts.filter((p) => p.user_id === userId).sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at)),
    [allPosts, userId]
  );
  const videos = useMemo(() => allVideos.filter((v) => v.user_id === userId), [allVideos, userId]);
  const name = data.name || posts[0]?.username || videos[0]?.username || '';

  // Sit beside the click, kept inside the window. The card is about
  // 460px tall at most, which is enough to keep it on screen.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let left = rect.right + 12;
  if (left + W > vw - 12) left = Math.max(12, rect.left - W - 12);
  if (vw < 640) left = Math.max(12, (vw - W) / 2);
  const pos = { left, top: Math.max(12, Math.min(rect.top - 20, vh - 472)) };

  useEffect(() => {
    const away = (e) => !box.current?.contains(e.target) && onClose();
    const esc = (e) => e.key === 'Escape' && onClose();
    const id = setTimeout(() => document.addEventListener('pointerdown', away), 0);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', onClose, { passive: true });
    return () => {
      clearTimeout(id);
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', onClose);
    };
  }, [onClose]);

  return (
    <motion.div
      ref={box}
      role="dialog"
      aria-label={`${name}'s profile`}
      initial={{ opacity: 0, scale: 0.96, x: -6 }}
      animate={{ opacity: 1, scale: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
      className={`pf-frame-${style.frame} fixed z-[85] w-[21.25rem] max-w-[calc(100vw-1.5rem)]`}
      style={{ left: pos.left, top: pos.top, '--pa': accentHex(style) }}
    >
      <div className="pf-panel overflow-hidden !bg-surface">
        {/* Cover strip */}
        <div className="relative h-24 bg-[var(--pa)]/20">
          {data.banner && <CroppedImage src={data.banner} aspect={4} />}
          <span className="absolute inset-y-0 left-0 w-1.5 bg-[var(--pa)]" />
        </div>

        <div className="relative px-5 pb-5">
          <div className="-mt-10 flex items-end justify-between">
            <span className="rounded-full block bg-[var(--pa)] p-[0.1875rem]">
              <span className="rounded-full block bg-surface p-[0.125rem]">
                <span className="rounded-full block">
                  <Avatar name={name} src={data.pic} size={76} />
                </span>
              </span>
            </span>
            {!isOwn && <FollowButton userId={userId} size="sm" />}
          </div>

          {loading && !name ? (
            <div className="mt-4 space-y-2">
              <div className="skeleton h-6 w-40" />
              <div className="skeleton h-4 w-24" />
            </div>
          ) : (
            <>
              <h2 className="mt-3 truncate text-[1.5rem] leading-tight">{name}</h2>
              <p className="text-[0.8438rem] text-subtle">@{name.toLowerCase()}</p>
              {data.bio && <p className="mt-3 text-[0.9062rem] leading-snug text-soft">“{data.bio}”</p>}
              <p className="mt-3 text-[0.8438rem]">
                <span className="font-semibold text-text">{posts.length}</span>{' '}
                <span className="text-subtle">{posts.length === 1 ? 'story' : 'stories'}</span>
                <span className="px-1.5 text-subtle">·</span>
                <span className="font-semibold text-text">{videos.length}</span>{' '}
                <span className="text-subtle">{videos.length === 1 ? 'reel' : 'reels'}</span>
                <span className="px-1.5 text-subtle">·</span>
                <span className="font-semibold text-text">{compact(videos.reduce((n, v) => n + Number(v.views || 0), 0))}</span>{' '}
                <span className="text-subtle">views</span>
              </p>
              {style.song && (
                <div className="mt-3">
                  <ThemeSong song={style.song} />
                </div>
              )}
            </>
          )}

          {posts.length > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="pb-1.5 text-[0.625rem] font-semibold uppercase tracking-[0.24em] text-[var(--pa)]">Latest panels</p>
              <ul className="space-y-1">
                {posts.slice(0, 3).map((p, i) => (
                  <li key={p.id} className="flex items-baseline gap-2.5 text-[0.875rem]">
                    <span className="pf-no shrink-0">#{String(posts.length - i).padStart(2, '0')}</span>
                    <span className="min-w-0 flex-1 truncate font-medium text-soft">{p.title}</span>
                    <span className="shrink-0 text-[0.75rem] text-subtle">{timeAgo(p.created_at)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenFull}
            className="mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-md border border-line text-[0.875rem] font-semibold text-soft transition-colors hover:border-[var(--pa)] hover:text-[var(--pa)]"
          >
            {isOwn ? 'Open your profile' : 'Open full profile'} <ArrowUpRight size={15} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

export default function ProfileCardProvider({ children }) {
  const [card, setCard] = useState(null); // { userId, rect, open }

  const openCard = useCallback((userId, rect, openFull) => setCard({ userId, rect, openFull, key: Date.now() }), []);
  const close = useCallback(() => setCard(null), []);
  const value = useMemo(() => ({ openCard }), [openCard]);

  return (
    <ProfileCardContext.Provider value={value}>
      {children}
      {createPortal(
        <AnimatePresence>
          {card && (
            <Card
              key={card.key}
              userId={card.userId}
              rect={card.rect}
              onClose={close}
              onOpenFull={() => {
                close();
                card.openFull();
              }}
            />
          )}
        </AnimatePresence>,
        document.body
      )}
    </ProfileCardContext.Provider>
  );
}
