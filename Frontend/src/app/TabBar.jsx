import { NavLink } from 'react-router-dom';
import { Bell, Home, LogIn, Plus, Search, Users } from 'lucide-react';
import Avatar from '../components/ui/Avatar.jsx';
import { useAuth } from '../auth/context.js';
import { useUnreadCount } from '../api/queries.js';
import { useCreate } from './createContext.js';
import { cn } from '../lib/format.js';

// Bottom tab bar for phones: icon over a small label, nothing that glows.
export default function TabBar() {
  const { user, isAuthed } = useAuth();
  const { openCreate } = useCreate();
  const unread = useUnreadCount();

  const label = (text, active) => (
    <span className={cn('text-[0.6562rem] leading-none', active ? 'font-semibold text-text' : 'text-subtle')}>
      {text}
    </span>
  );

  const tab = (to, text, Icon, { end = false, badge = 0 } = {}) => (
    <NavLink replace
      to={to}
      end={end}
      className="relative flex h-full flex-1 flex-col items-center justify-center gap-1"
    >
      {({ isActive }) => (
        <>
          <Icon size={22} strokeWidth={isActive ? 2.3 : 1.8} className={isActive ? 'text-text' : 'text-subtle'} />
          {label(text, isActive)}
          {badge > 0 && (
            <span className="pointer-events-none absolute left-1/2 top-1.5 ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-love px-1 text-[0.625rem] font-bold leading-none text-white">
              {badge > 9 ? '9+' : badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(3.625rem+env(safe-area-inset-bottom))] items-stretch border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {tab(isAuthed ? '/' : '/explore', 'Home', Home, { end: true })}
      {tab('/communities', 'Communities', Users)}
      <button
        type="button"
        onClick={openCreate}
        className="flex flex-1 flex-col items-center justify-center gap-1"
      >
        <Plus size={24} strokeWidth={2} className="text-subtle" />
        {label('Create', false)}
      </button>
      {isAuthed
        ? tab('/notifications', 'Inbox', Bell, { badge: unread })
        : tab('/search', 'Search', Search)}
      {isAuthed ? (
        <NavLink replace to="/profile" className="flex h-full flex-1 flex-col items-center justify-center gap-1">
          {({ isActive }) => (
            <>
              <span className={cn('rounded-full ring-2', isActive ? 'ring-text' : 'ring-transparent')}>
                <Avatar name={user.username} src={user.profile_pic_url} size={22} />
              </span>
              {label('You', isActive)}
            </>
          )}
        </NavLink>
      ) : (
        tab('/login', 'Log in', LogIn)
      )}
    </nav>
  );
}
