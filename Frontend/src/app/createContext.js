import { createContext, useContext } from 'react';

// Lets any button open the "Create" chooser (write a post / upload a video),
// and on phones the slide-out menu.
export const CreateContext = createContext({ openCreate: () => {}, openMenu: () => {}, openSearch: () => {} });

export function useCreate() {
  return useContext(CreateContext);
}
