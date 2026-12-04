import { NavLink, useLocation } from 'react-router-dom';
import { Bell, Clapperboard, Plus } from 'lucide-react';
import { useAuth } from '../auth/context.js';
import { useUnreadCount } from '../api/queries.js';
import { useCreate } from './createContext.js';
import { cn } from '../lib/format.js';

// Server rail, Discord-style: circular tiles that square off when active,
// a white pill on the left edge that grows with state, tooltips on hover.
function RailTile({ to, end, label, children, active: forced, onClick, badge = 0 }) {
  const inner = (isActive) => (
    <>
      {/* the pill indicator — short on hover, tall when active */}
      <span
        className={cn(
          'absolute -left-[13px] w-[4px] rounded-r-full bg-text transition-all duration-200',
          isActive ? 'h-10 opacity-100' : 'h-2 opacity-0 group-hover:opacity-100'
        )}
      />
      <span
        className={cn(
          'flex h-12 w-12 items-center justify-center overflow-hidden text-[17px] font-bold transition-all duration-200',
          isActive
            ? 'rounded-2xl bg-ember text-white'
            : 'rounded-full bg-elevated text-soft group-hover:rounded-2xl group-hover:bg-ember group-hover:text-white'
        )}
      >
        {children}
      </span>
      {badge > 0 && (
        <span className="pointer-events-none absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-bg bg-love px-1 text-[11px] font-bold leading-none text-white">
          {badge > 9 ? '9+' : badge}
        </span>
      )}
      <span className="pointer-events-none absolute left-[64px] z-50 origin-left scale-90 whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-[14px] font-bold text-text opacity-0 shadow-xl transition-all duration-150 group-hover:scale-100 group-hover:opacity-100">
        {label}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-label={label} className="group relative flex items-center justify-center">
        {inner(Boolean(forced))}
      </button>
    );
  }

  return (
    <NavLink replace to={to} end={end} aria-label={label} className="group relative flex items-center justify-center">
      {({ isActive }) => inner(forced ?? isActive)}
    </NavLink>
  );
}

export default function Rail() {
  const { isAuthed } = useAuth();
  const { openCreate } = useCreate();
  const { pathname } = useLocation();
  const unread = useUnreadCount();
  const feed = isAuthed ? '/' : '/explore';

  return (
    <aside className="sticky top-0 z-40 hidden h-dvh w-[72px] shrink-0 flex-col items-center gap-2 bg-bg py-3 md:flex">
      {/* Home server */}
      <RailTile to={feed} end label="Koma Community" active={pathname === feed}>
        K
      </RailTile>

      <span className="my-1 h-[2px] w-8 rounded-full bg-line" />

      <RailTile to="/videos" label="Watch">
        <Clapperboard size={22} strokeWidth={2} />
      </RailTile>

      {isAuthed && (
        <RailTile
          to="/notifications"
          label={unread > 0 ? `Notifications — ${unread} new` : 'Notifications'}
          badge={unread}
        >
          <Bell size={21} strokeWidth={2} />
        </RailTile>
      )}

      <span className="my-1 h-[2px] w-8 rounded-full bg-line" />

      {/* Add — the green "+" slot in Discord's rail */}
      <button
        type="button"
        onClick={openCreate}
        aria-label="Create a post"
        className="group relative flex items-center justify-center"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-elevated text-online transition-all duration-200 group-hover:rounded-2xl group-hover:bg-online group-hover:text-bg">
          <Plus size={24} strokeWidth={2.6} />
        </span>
        <span className="pointer-events-none absolute left-[64px] z-50 origin-left scale-90 whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-[14px] font-bold text-text opacity-0 shadow-xl transition-all duration-150 group-hover:scale-100 group-hover:opacity-100">
          Create a post
        </span>
      </button>

    </aside>
  );
}
