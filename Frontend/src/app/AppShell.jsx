import { useCallback, useMemo, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Rail from './Rail.jsx';
import WorldsSidebar from './WorldsSidebar.jsx';
import SidePanel from './SidePanel.jsx';
import TopBar from './TopBar.jsx';
import TabBar from './TabBar.jsx';
import CreateModal from './CreateModal.jsx';
import { CreateContext } from './createContext.js';
import { useAuth } from '../auth/context.js';

// The frame:
//   [ rail | worlds | top bar over (page | happening now) ]   on wide screens
//   [ page + bottom tab bar ]                                  on phones
export default function AppShell() {
  const { isAuthed } = useAuth();
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  const [panelCollapsed, setPanelCollapsed] = useState(
    () => localStorage.getItem('koma-panel') === 'collapsed'
  );

  const togglePanel = () => {
    setPanelCollapsed((value) => {
      localStorage.setItem('koma-panel', value ? 'open' : 'collapsed');
      return !value;
    });
  };

  const openCreate = useCallback(() => {
    if (!isAuthed) navigate('/login', { state: { from: '/create-post' } });
    else setCreateOpen(true);
  }, [isAuthed, navigate]);

  const createValue = useMemo(() => ({ openCreate }), [openCreate]);

  return (
    <CreateContext.Provider value={createValue}>
      <div className="relative min-h-dvh bg-bg">
        <div className="relative z-10 flex min-h-dvh">
          <Rail />
          <WorldsSidebar />

          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar panelCollapsed={panelCollapsed} onOpenPanel={togglePanel} />
            <div className="flex min-w-0 flex-1">
              <main className="min-w-0 flex-1 pb-[calc(84px+env(safe-area-inset-bottom))] md:pb-10">
                <Outlet />
              </main>
              <SidePanel collapsed={panelCollapsed} onToggle={togglePanel} />
            </div>
          </div>
        </div>

        <TabBar />
        <CreateModal open={createOpen} onClose={() => setCreateOpen(false)} />
      </div>
    </CreateContext.Provider>
  );
}
