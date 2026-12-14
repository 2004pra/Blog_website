import { useEffect } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Clapperboard, Home, Info, LogIn, LogOut, Moon, Plus, Search, Sun, Users, X } from 'lucide-react';
import { useCommunities } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import useTheme from '../hooks/useTheme.js';
import Avatar from '../components/ui/Avatar.jsx';
import Logo from '../components/ui/Logo.jsx';
import { cn } from '../lib/format.js';

// Phone-only menu that slides in from the left, like Reddit's: the main
// places, then the communities you are in, then the small print.
export default function MobileDrawer({ open, onClose }) {
  const { isAuthed, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { data: communities = [] } = useCommunities();
  const mine = communities.filter((c) => c.is_member);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const row = (to, label, Icon, end = false) => (
    <NavLink replace
      to={to}
      end={end}
      onClick={onClose}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9375rem]',
          isActive ? 'bg-hover font-semibold text-text' : 'text-soft active:bg-hover'
        )
      }
    >
      <Icon size={20} className="shrink-0" />
      {label}
    </NavLink>
  );

  const heading = (text) => (
    <p className="px-3 pb-1 pt-5 text-[0.75rem] font-semibold uppercase tracking-wide text-subtle">{text}</p>
  );

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <motion.button
            type="button"
            aria-label="Close menu"
            onClick={onClose}
            className="absolute inset-0 bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.nav
            aria-label="Menu"
            className="absolute inset-y-0 left-0 flex w-[80%] max-w-[18.75rem] flex-col bg-panel"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'tween', duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
              <Logo size={26} withWord />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="-mr-2 flex h-9 w-9 items-center justify-center rounded-full text-muted"
              >
                <X size={20} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4 pt-2" data-lenis-prevent>
              {row(isAuthed ? '/' : '/explore', 'Home', Home, true)}
              {row('/videos', 'Videos', Clapperboard)}
              {row('/communities', 'All communities', Users, true)}
              {row('/search', 'Search', Search)}

              {isAuthed && (
                <>
                  {heading('Your communities')}
                  {mine.length === 0 && (
                    <p className="px-3 py-1.5 text-[0.8438rem] text-muted">You haven’t joined any yet.</p>
                  )}
                  {mine.map((c) => (
                    <NavLink replace
                      key={c.id}
                      to={`/communities/${c.slug}`}
                      onClick={onClose}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-lg px-3 py-2 text-[0.9375rem]',
                          isActive ? 'bg-hover font-semibold text-text' : 'text-soft active:bg-hover'
                        )
                      }
                    >
                      <Avatar name={c.name} src={c.avatar_url} size={26} />
                      <span className="truncate">c/{c.slug}</span>
                    </NavLink>
                  ))}
                  <Link
                    to="/communities"
                    onClick={onClose}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9375rem] text-muted active:bg-hover"
                  >
                    <Plus size={20} className="shrink-0" />
                    Find or start one
                  </Link>
                </>
              )}

              {heading('Koma')}
              {row('/about', 'About', Info)}
              <Link
                to="/terms-policies"
                onClick={onClose}
                className="block px-3 py-2 text-[0.8438rem] text-muted"
              >
                Terms & policies
              </Link>
            </div>

            <div className="flex shrink-0 items-center gap-1 border-t border-line px-2 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={toggle}
                className="flex flex-1 items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9375rem] text-soft active:bg-hover"
              >
                {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
                {theme === 'dark' ? 'Light mode' : 'Dark mode'}
              </button>
              {isAuthed ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    logout();
                  }}
                  aria-label="Log out"
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-muted active:bg-hover"
                >
                  <LogOut size={19} />
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={onClose}
                  aria-label="Log in"
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-ember"
                >
                  <LogIn size={19} />
                </Link>
              )}
            </div>
          </motion.nav>
        </div>
      )}
    </AnimatePresence>
  );
}
