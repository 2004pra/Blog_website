import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, UserPlus } from 'lucide-react';
import { useAuth } from '../auth/context.js';
import { useToggleFollow, useUserProfile } from '../api/queries.js';
import { cn } from '../lib/format.js';

// Follow / Following toggle. Hover on "Following" turns it into "Unfollow".
export default function FollowButton({ userId, size = 'md', className = '' }) {
  const { user, isAuthed } = useAuth();
  const navigate = useNavigate();
  const { data: profile } = useUserProfile(userId);
  const toggle = useToggleFollow(userId);
  const [hover, setHover] = useState(false);

  if (user?.id === userId) return null;

  const following = Boolean(profile?.is_following);
  const label = following ? (hover ? 'Unfollow' : 'Following') : 'Follow';

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (!isAuthed) return navigate('/login');
        toggle.mutate();
      }}
      disabled={toggle.isPending || (isAuthed && !profile)}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-full font-semibold transition-colors duration-200',
        size === 'sm' ? 'h-8 px-3.5 text-[0.8125rem]' : 'h-10 px-5 text-sm',
        following
          ? 'border border-line-strong text-text hover:border-love/40 hover:bg-love/10 hover:text-love'
          : 'bg-text text-bg hover:opacity-90',
        className
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={label}
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -10, opacity: 0 }}
          className="inline-flex items-center gap-1.5"
        >
          {following && !hover && <Check size={15} />}
          {!following && <UserPlus size={15} />}
          {label}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}
