import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Menu, Search } from 'lucide-react';
import { useAuth } from '../auth/context.js';
import { useCreate } from './createContext.js';
import { cn } from '../lib/format.js';

// Sticky page header: title, optional subtitle, and the mobile action
// controls (menu, search). Desktop gets its chrome from TopBar instead.
export default function PageHeader({
  title,
  subtitle,
  back = false,
  actions = true,
  children,
  className = '',
}) {
  const { isAuthed } = useAuth();
  const { openMenu } = useCreate();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <header
      className={cn(
        'sticky top-0 z-20 -mx-4 mb-4 flex items-center gap-2 bg-bg px-4 py-2 sm:-mx-6 sm:px-6 md:static md:mb-5 md:gap-3 md:bg-transparent',
        'border-b border-line md:py-4',
        className
      )}
    >
      {back ? (
        <button
          type="button"
          onClick={() => (location.key !== 'default' ? navigate(-1) : navigate('/'))}
          aria-label="Go back"
          className="-ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-hover hover:text-text"
        >
          <ArrowLeft size={20} />
        </button>
      ) : (
        <button
          type="button"
          onClick={openMenu}
          aria-label="Open menu"
          className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-soft active:bg-hover md:hidden"
        >
          <Menu size={22} />
        </button>
      )}

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[1.125rem] md:text-[1.5rem]">{title}</h1>
        {subtitle && <p className="truncate text-[0.7812rem] text-muted md:text-sm">{subtitle}</p>}
      </div>

      {children}

      {actions && (
        <div className="-mr-2 flex shrink-0 items-center md:hidden">
          <Link
            to="/search"
            aria-label="Search"
            className="flex h-10 w-10 items-center justify-center rounded-full text-soft active:bg-hover"
          >
            <Search size={21} />
          </Link>
          {!isAuthed && (
            <Link to="/login" className="ml-1 mr-2 rounded-full bg-ember px-3.5 py-1.5 text-[0.8125rem] font-semibold text-white">
              Log in
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
