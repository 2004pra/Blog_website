import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Plus } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import { useAuth } from '../../auth/context.js';
import { useCreate } from '../../app/createContext.js';

const FRESH_MS = 3 * 24 * 60 * 60 * 1000;

// Instagram-style bubbles of creators. A gradient ring means they posted in the last 3 days.
// Tapping opens their newest video (or their profile).
export default function StoriesRow({ creators, avatars }) {
  const { user } = useAuth();
  const { openCreate } = useCreate();
  const [now] = useState(() => Date.now()); // read once when the row mounts

  return (
    <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6" data-lenis-prevent>
      <button type="button" onClick={openCreate} className="flex w-[4.25rem] shrink-0 flex-col items-center gap-1.5">
        <span className="relative">
          {user ? (
            <Avatar name={user.username} src={user.profile_pic_url} size={62} />
          ) : (
            <span className="flex h-[3.875rem] w-[3.875rem] items-center justify-center rounded-full border-2 border-dashed border-line-strong text-muted">
              <Plus size={22} />
            </span>
          )}
          {user && (
            <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-[0.1875rem] border-bg bg-ember text-white">
              <Plus size={13} strokeWidth={3} />
            </span>
          )}
        </span>
        <span className="w-full truncate text-center text-xs text-muted">Your story</span>
      </button>

      {creators.map((c, i) => {
        const fresh = now - c.latestAt < FRESH_MS;
        const to = c.latestVideoId ? `/watch/${c.latestVideoId}` : user ? `/users/${c.id}` : '/login';
        return (
          <motion.div
            key={c.id}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.05 + i * 0.05, type: 'spring', stiffness: 400, damping: 22 }}
          >
            <Link to={to} className="group flex w-[4.25rem] shrink-0 flex-col items-center gap-1.5">
              <span className="transition-transform duration-300 group-hover:scale-105">
                {fresh ? (
                  <Avatar name={c.username} src={avatars[c.id]} size={56} ring />
                ) : (
                  <span className="inline-flex rounded-full border-2 border-line-strong p-[0.1875rem]">
                    <Avatar name={c.username} src={avatars[c.id]} size={54} />
                  </span>
                )}
              </span>
              <span className="w-full truncate text-center text-xs text-soft">{c.username}</span>
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}
