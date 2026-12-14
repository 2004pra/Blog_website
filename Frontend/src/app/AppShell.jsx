import { useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Spine from './Spine.jsx';
import SidePanel from './SidePanel.jsx';
import TabBar from './TabBar.jsx';
import CreateModal from './CreateModal.jsx';
import MobileDrawer from './MobileDrawer.jsx';
import SearchPanel from './SearchPanel.jsx';
import { CreateContext } from './createContext.js';
import { useAuth } from '../auth/context.js';
import ProfileCardProvider from '../components/profile/ProfileCard.jsx';

// The frame:
//   [ spine | page | your people ]   wide screens (the right column from 1280px)
//   [ page + bottom tab bar ]         phones
// Search drops over any of it as a panel (sidebar button or Ctrl/Cmd + K).
export default function AppShell() {
  const { isAuthed } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [createOpen, setCreateOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const openCreate = useCallback(() => {
    if (!isAuthed) navigate('/login', { state: { from: '/create-post' } });
    else setCreateOpen(true);
  }, [isAuthed, navigate]);

  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const createValue = useMemo(() => ({ openCreate, openMenu, openSearch }), [openCreate, openMenu, openSearch]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <CreateContext.Provider value={createValue}>
      <ProfileCardProvider>
      <div className="relative min-h-dvh bg-bg">
        <div className="relative z-10 flex min-h-dvh">
          <Spine />
          <main className="min-w-0 flex-1 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-10">
            <Outlet />
          </main>
          {/* Reels use the full width for their own side columns */}
          {pathname !== '/videos' && <SidePanel />}
        </div>

        <TabBar />
        <MobileDrawer open={menuOpen} onClose={closeMenu} />
        <CreateModal open={createOpen} onClose={() => setCreateOpen(false)} />
        <SearchPanel open={searchOpen} onClose={closeSearch} />
      </div>
      </ProfileCardProvider>
    </CreateContext.Provider>
  );
}
