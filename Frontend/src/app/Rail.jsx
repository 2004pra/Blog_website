import { Link, NavLink } from 'react-router-dom';
import { motion } from 'motion/react';
import { Compass, Home, LogIn, Moon, Plus, Search, Sun, Clapperboard, TrendingUp, User } from 'lucide-react';
import Logo from '../components/ui/Logo.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import { useAuth } from '../auth/context.js';
import { useCreate } from './createContext.js';
import useTheme from '../hooks/useTheme.js';
import { cn } from '../lib/format.js';

// Slim icon sidebar (desktop). The glowing bar slides to the active item.
export default function Rail({ panelCollapsed = false, onOpenPanel }) {
  const { user, isAuthed } = useAuth();
  const { openCreate } = useCreate();
  const { theme, toggle } = useTheme();

  const items = [
    { to: isAuthed ? '/' : '/explore', label: 'Home', icon: Home, end: true },
    { to: '/videos', label: 'Videos', icon: Clapperboard },
    { to: '/search', label: 'Search', icon: Search },
    isAuthed
      ? { to: '/profile', label: 'Profile', icon: User }
      : { to: '/about', label: 'About', icon: Compass },
  ];

  return (
    <aside className="sticky top-0 z-30 hidden h-dvh w-[76px] shrink-0 flex-col items-center border-r border-line bg-panel/80 py-5 backdrop-blur-xl md:flex">
      <Link to="/" aria-label="Koma home" className="mb-8 transition-transform hover:rotate-[-8deg] hover:scale-105">
        <Logo size={38} />
      </Link>

      <nav aria-label="Main" className="flex w-full flex-col items-center gap-1.5">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={label}
            to={to}
            end={end}
            className="group relative flex h-12 w-full items-center justify-center"
            aria-label={label}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="rail-active"
                    className="absolute inset-y-1 left-0 w-[3px] rounded-r-full bg-brand shadow-[0_0_16px_2px_rgba(59,140,255,0.7)]"
                    transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                  />
                )}
                <span
                  className={cn(
                    'flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-300',
                    isActive
                      ? 'bg-brand/15 text-text'
                      : 'text-subtle group-hover:bg-hover group-hover:text-text'
                  )}
                >
                  <Icon size={21} strokeWidth={isActive ? 2.3 : 1.8} />
                </span>
                <span className="pointer-events-none absolute left-[70px] z-50 whitespace-nowrap rounded-lg bg-text px-2.5 py-1 text-xs font-semibold text-bg opacity-0 shadow-lg transition-all duration-200 group-hover:translate-x-1 group-hover:opacity-100">
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}

        <motion.button
          type="button"
          onClick={openCreate}
          whileHover={{ rotate: 90, scale: 1.06 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', stiffness: 400, damping: 18 }}
          aria-label="Create"
          className="mt-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#3b8cff,#9b6bff)] text-white shadow-[0_8px_24px_-6px_rgba(124,92,255,0.7)]"
        >
          <Plus size={22} strokeWidth={2.6} />
        </motion.button>
      </nav>

      <div className="mt-auto flex flex-col items-center gap-3">
        {panelCollapsed && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={onOpenPanel}
            aria-label="Show trending panel"
            title="Show trending"
            className="hidden h-10 w-10 items-center justify-center rounded-2xl text-subtle transition-colors hover:bg-hover hover:text-text xl:flex"
          >
            <TrendingUp size={19} />
          </motion.button>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex h-10 w-10 items-center justify-center rounded-2xl text-subtle transition-colors hover:bg-hover hover:text-text"
        >
          <motion.span key={theme} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}>
            {theme === 'dark' ? <Moon size={19} /> : <Sun size={19} />}
          </motion.span>
        </button>
        {isAuthed ? (
          <Link to="/profile" aria-label="Your profile" className="transition-transform hover:scale-105">
            <Avatar name={user.username} src={user.profile_pic_url} size={36} />
          </Link>
        ) : (
          <Link
            to="/login"
            aria-label="Log in"
            className="flex h-10 w-10 items-center justify-center rounded-2xl text-subtle hover:bg-hover hover:text-text"
          >
            <LogIn size={19} />
          </Link>
        )}
      </div>
    </aside>
  );
}
