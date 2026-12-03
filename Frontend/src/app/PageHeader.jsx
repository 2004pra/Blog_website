import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, SquarePlus } from 'lucide-react';
import Logo from '../components/ui/Logo.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import { useAuth } from '../auth/context.js';
import { useCreate } from './createContext.js';
import { cn } from '../lib/format.js';

// Sticky page header: title, optional subtitle, and the mobile action
// cluster. Desktop gets its chrome from TopBar instead.
export default function PageHeader({
  title,
  subtitle,
  back = false,
  actions = true,
  children,
  className = '',
}) {
  const { user, isAuthed } = useAuth();
  const { openCreate } = useCreate();
  const navigate = useNavigate();

  return (
    <header
      className={cn(
        'sticky top-0 z-20 -mx-4 mb-5 flex items-center gap-3 bg-bg px-4 py-3 sm:-mx-6 sm:px-6 md:static md:bg-transparent',
        'border-b border-line md:py-4',
        className
      )}
    >
      {back ? (
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
          aria-label="Go back"
          className="-ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-hover hover:text-text"
        >
          <ArrowLeft size={20} />
        </button>
      ) : (
        <Link to="/" className="md:hidden" aria-label="Koma home">
          <Logo size={30} />
        </Link>
      )}

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-xl md:text-[24px]">{title}</h1>
        {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
      </div>

      {children}

      {actions && (
        <div className="flex shrink-0 items-center gap-1 rounded-2xl border border-line bg-panel p-1 md:hidden">
          <button
            type="button"
            onClick={openCreate}
            aria-label="Create"
            className="hidden h-9 w-9 items-center justify-center rounded-xl text-soft transition-colors hover:bg-hover hover:text-text sm:flex"
          >
            <SquarePlus size={19} />
          </button>
          <Link
            to="/search"
            aria-label="Search"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-soft transition-colors hover:bg-hover hover:text-text"
          >
            <Search size={19} />
          </Link>
          {isAuthed ? (
            <Link to="/profile" aria-label="Your profile" className="ml-0.5">
              <Avatar name={user.username} src={user.profile_pic_url} size={34} />
            </Link>
          ) : (
            <Link
              to="/login"
              className="ml-0.5 rounded-xl bg-ember px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ember-hi"
            >
              Log in
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
