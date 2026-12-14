import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '../api/endpoints.js';
import { getToken, SESSION_EXPIRED_EVENT } from '../api/client.js';
import { AuthContext } from './context.js';

const USER_KEY = 'user';
const TOKEN_KEY = 'authToken';
const PIC_KEY = 'profilePicUrl';

// JWTs carry their expiry; read it so an expired session never looks logged in.
function isExpired(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return !payload.exp || payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function readSession() {
  const token = getToken();
  if (!token || isExpired(token)) return null;
  try {
    const user = JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    if (!user?.id) return null;
    return { ...user, profile_pic_url: user.profile_pic_url || localStorage.getItem(PIC_KEY) || '' };
  } catch {
    return null;
  }
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(PIC_KEY);
  localStorage.removeItem('userCharacter'); // left over from the old frontend
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(readSession);
  const queryClient = useQueryClient();

  const saveUser = useCallback((next) => {
    setUser(next);
    if (next) {
      localStorage.setItem(USER_KEY, JSON.stringify(next));
      if (next.profile_pic_url) localStorage.setItem(PIC_KEY, next.profile_pic_url);
    }
  }, []);

  // Fill in the profile photo (login doesn't return it)
  const refreshProfile = useCallback(async () => {
    try {
      const data = await api.myProfile();
      setUser((current) => {
        if (!current) return current;
        const next = { ...current, profile_pic_url: data?.user?.profile_pic_url || '' };
        localStorage.setItem(USER_KEY, JSON.stringify(next));
        if (next.profile_pic_url) localStorage.setItem(PIC_KEY, next.profile_pic_url);
        return next;
      });
    } catch {
      /* not critical */
    }
  }, []);

  useEffect(() => {
    // Always re-read the photo from the server: the cached copy is per browser
    // and per site, so it goes stale when the photo changes somewhere else.
    if (user) refreshProfile();
    // run once on start-up
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Every way in ends the same: keep the session, load the profile.
  const startSession = useCallback(
    (data) => {
      localStorage.setItem(TOKEN_KEY, data.token);
      saveUser({ ...data.user, profile_pic_url: '' });
      queryClient.invalidateQueries();
      refreshProfile();
      return data;
    },
    [queryClient, refreshProfile, saveUser]
  );

  // `credential` is the ID token Google hands the browser after sign-in.
  const signInWithGoogle = useCallback(async (credential) => startSession(await api.googleSignIn(credential)), [startSession]);
  const signInWithPassword = useCallback(async (email, password) => startSession(await api.passwordLogin(email, password)), [startSession]);
  const signUpWithPassword = useCallback(
    async (username, email, password) => startSession(await api.passwordRegister(username, email, password)),
    [startSession]
  );

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
    // Drop the whole cache rather than naming the user-specific keys. The
    // named-key version missed every key added since it was written (unread
    // notifications, post reactions, community membership), so the next
    // account to log in on this browser inherited the previous one's state.
    // Public lists simply refetch.
    queryClient.clear();
  }, [queryClient]);

  const updateProfilePic = useCallback(
    (url) => setUser((current) => {
      if (!current) return current;
      const next = { ...current, profile_pic_url: url };
      localStorage.setItem(USER_KEY, JSON.stringify(next));
      localStorage.setItem(PIC_KEY, url);
      return next;
    }),
    []
  );

  // Patch any field on the cached user (username, picture) and keep the
  // localStorage copy in step, so a reload doesn't show the old value.
  const updateUser = useCallback(
    (patch) => setUser((current) => {
      if (!current) return current;
      const next = { ...current, ...patch };
      localStorage.setItem(USER_KEY, JSON.stringify(next));
      if (patch.profile_pic_url) localStorage.setItem(PIC_KEY, patch.profile_pic_url);
      return next;
    }),
    []
  );

  // The API client fires this when the backend answers 401 (tokens last 1 hour)
  useEffect(() => {
    const onExpired = () => {
      if (!getToken() && !user) return;
      logout();
      toast('Your session expired', { description: 'Log in again to keep going.' });
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [logout, user]);

  const value = useMemo(
    () => ({ user, isAuthed: Boolean(user), signInWithGoogle, signInWithPassword, signUpWithPassword, logout, updateProfilePic, updateUser }),
    [user, signInWithGoogle, signInWithPassword, signUpWithPassword, logout, updateProfilePic, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
