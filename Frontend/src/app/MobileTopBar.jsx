import { Link } from 'react-router-dom';
import { Menu, Search } from 'lucide-react';
import Logo from '../components/ui/Logo.jsx';
import { useAuth } from '../auth/context.js';
import { useCreate } from './createContext.js';

// Phone header for the feed: menu, wordmark, search, and log in when signed
// out. Anything passed as children (the feed tabs) sticks along with it.
export default function MobileTopBar({ children }) {
  const { isAuthed } = useAuth();
  const { openMenu, openSearch } = useCreate();

  return (
    <div className="sticky top-0 z-20 -mx-4 border-b border-line bg-bg sm:-mx-6 md:hidden">
      <div className="flex h-12 items-center gap-1 px-2">
        <button
          type="button"
          onClick={openMenu}
          aria-label="Open menu"
          className="flex h-10 w-10 items-center justify-center rounded-full text-soft active:bg-hover"
        >
          <Menu size={22} />
        </button>
        <Link to="/" aria-label="Koma home" className="mr-auto">
          <Logo size={26} withWord />
        </Link>
        <button
          type="button"
          onClick={openSearch}
          aria-label="Search"
          className="flex h-10 w-10 items-center justify-center rounded-full text-soft active:bg-hover"
        >
          <Search size={21} />
        </button>
        {!isAuthed && (
          <Link to="/login" className="ml-1 mr-1 rounded-full bg-ember px-3.5 py-1.5 text-[0.8125rem] font-semibold text-white">
            Log in
          </Link>
        )}
      </div>
      {children}
    </div>
  );
}
