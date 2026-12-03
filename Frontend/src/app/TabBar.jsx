import { NavLink } from 'react-router-dom';
import { motion } from 'motion/react';
import { Clapperboard, Home, LogIn, Plus, Search } from 'lucide-react';
import Avatar from '../components/ui/Avatar.jsx';
import { useAuth } from '../auth/context.js';
import { useCreate } from './createContext.js';
import { cn } from '../lib/format.js';

// Bottom tab bar for phones.
export default function TabBar() {
  const { user, isAuthed } = useAuth();
  const { openCreate } = useCreate();

  const tab = (to, label, Icon, end = false) => (
    <NavLink to={to} end={end} aria-label={label} className="relative flex h-full flex-1 items-center justify-center">
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="tab-active"
              className="absolute top-0 h-[3px] w-8 rounded-b-full bg-brand shadow-[0_0_12px_rgba(59,140,255,0.8)]"
              transition={{ type: 'spring', stiffness: 500, damping: 38 }}
            />
          )}
          <Icon size={23} strokeWidth={isActive ? 2.4 : 1.8} className={isActive ? 'text-text' : 'text-subtle'} />
        </>
      )}
    </NavLink>
  );

  return (
    <nav
      aria-label="Primary"
      className="glass fixed inset-x-0 bottom-0 z-40 flex h-[calc(64px+env(safe-area-inset-bottom))] items-stretch border-t border-line pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {tab(isAuthed ? '/' : '/explore', 'Home', Home, true)}
      {tab('/videos', 'Videos', Clapperboard)}
      <div className="flex flex-1 items-center justify-center">
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={openCreate}
          aria-label="Create"
          className="flex h-10 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#3b8cff,#9b6bff)] text-white shadow-[0_6px_20px_-6px_rgba(124,92,255,0.8)]"
        >
          <Plus size={22} strokeWidth={2.6} />
        </motion.button>
      </div>
      {tab('/search', 'Search', Search)}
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
