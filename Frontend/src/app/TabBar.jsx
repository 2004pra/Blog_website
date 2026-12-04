import { NavLink } from 'react-router-dom';
import { motion } from 'motion/react';
import { Bell, Clapperboard, Home, LogIn, Plus, Search } from 'lucide-react';
import Avatar from '../components/ui/Avatar.jsx';
import { useAuth } from '../auth/context.js';
import { useUnreadCount } from '../api/queries.js';
import { useCreate } from './createContext.js';
import { cn } from '../lib/format.js';

// Bottom tab bar for phones.
export default function TabBar() {
  const { user, isAuthed } = useAuth();
  const { openCreate } = useCreate();
  const unread = useUnreadCount();

  const tab = (to, label, Icon, end = false, badge = 0) => (
    <NavLink to={to} end={end} aria-label={label} className="relative flex h-full flex-1 items-center justify-center">
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="tab-active"
              className="absolute top-0 h-[3px] w-8 rounded-b-full bg-ember shadow-[0_0_12px_var(--c-glow)]"
              transition={{ type: 'spring', stiffness: 500, damping: 38 }}
            />
          )}
          <Icon size={23} strokeWidth={isActive ? 2.4 : 1.8} className={isActive ? 'text-text' : 'text-subtle'} />
          {badge > 0 && (
            <span className="pointer-events-none absolute right-[22%] top-3 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-panel bg-love px-[3px] text-[10px] font-bold leading-none text-white">
              {badge > 9 ? '9+' : badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(66px+env(safe-area-inset-bottom))] items-stretch border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {tab(isAuthed ? '/' : '/explore', 'Home', Home, true)}
      {tab('/videos', 'Videos', Clapperboard)}
      <div className="flex flex-1 items-center justify-center">
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={openCreate}
          aria-label="Create"
          className="flex h-10 w-12 items-center justify-center rounded-[13px] bg-ember text-white shadow-[0_6px_20px_-6px_var(--c-glow)]"
        >
          <Plus size={22} strokeWidth={2.6} />
        </motion.button>
      </div>
      {tab('/search', 'Search', Search)}
      {isAuthed && tab('/notifications', 'Notifications', Bell, false, unread)}
      {isAuthed ? (
        <NavLink to="/profile" aria-label="Profile" className="flex flex-1 items-center justify-center">
          {({ isActive }) => (
            <span className={cn('rounded-full p-[2px]', isActive ? 'bg-text' : 'bg-transparent')}>
              <Avatar name={user.username} src={user.profile_pic_url} size={26} />
            </span>
          )}
        </NavLink>
      ) : (
        tab('/login', 'Log in', LogIn)
      )}
    </nav>
  );
}
