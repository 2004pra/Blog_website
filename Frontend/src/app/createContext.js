import { createContext, useContext } from 'react';

// Lets any button open the "Create" chooser (write a post / upload a video)
export const CreateContext = createContext({ openCreate: () => {} });

export function useCreate() {
  return useContext(CreateContext);
}
