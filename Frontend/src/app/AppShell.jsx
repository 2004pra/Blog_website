import { useCallback, useMemo, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Rail from './Rail.jsx';
import SidePanel from './SidePanel.jsx';
import TabBar from './TabBar.jsx';
import CreateModal from './CreateModal.jsx';
import { CreateContext } from './createContext.js';
import { useAuth } from '../auth/context.js';

// The signed-in app frame:  [ rail | trending panel | page ]  on desktop,
// page + bottom tab bar on phones.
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
      <div className="grain relative min-h-dvh">
        <div className="aurora" aria-hidden="true" />

        <div className="relative z-10 flex min-h-dvh">
          <Rail panelCollapsed={panelCollapsed} onOpenPanel={togglePanel} />
          <SidePanel collapsed={panelCollapsed} onToggle={togglePanel} />

          <main className="min-w-0 flex-1 pb-[calc(80px+env(safe-area-inset-bottom))] md:pb-10">
            <Outlet />
          </main>
        </div>

        <TabBar />
        <CreateModal open={createOpen} onClose={() => setCreateOpen(false)} />
      </div>
    </CreateContext.Provider>
  );
}
