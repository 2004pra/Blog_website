import { createContext, useCallback, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/context.js';

// Opens someone's profile card next to whatever was clicked.
export const ProfileCardContext = createContext({ openCard: () => {} });

/* Props for any link to a profile: a plain click opens the card,
   a Ctrl/Cmd click (or a signed-out reader) still follows the link. */
export function useProfileLink(userId) {
  const { openCard } = useContext(ProfileCardContext);
  const { user, isAuthed } = useAuth();
  const navigate = useNavigate();
  const to = !isAuthed ? '/login' : userId === user?.id ? '/profile' : `/users/${userId}`;
  const onClick = useCallback(
    (e) => {
      if (!isAuthed || !userId || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      openCard(userId, e.currentTarget.getBoundingClientRect(), () => navigate(to));
    },
    [isAuthed, userId, openCard, navigate, to]
  );
  return { to, onClick };
}
