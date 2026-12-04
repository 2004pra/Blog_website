// True on phones and tablets (no hover-capable pointer). Used to skip the
// scroll-in and page-fade animations there: on touch they read as jitter.
export const touchScreen =
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(hover: none)').matches);
