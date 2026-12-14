import { createContext, useContext } from 'react';

export const MusicContext = createContext(null);

/* { playing, open, toggle, next, prev, close, title } */
export function useMusic() {
  return useContext(MusicContext);
}
