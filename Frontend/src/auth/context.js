import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

// const { user, isAuthed, login, logout } = useAuth();
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
