import { useEffect, useState } from 'react';

// True once `loading` has lasted longer than `delayMs` — used to explain the backend cold start.
export default function useSlowLoading(loading, delayMs = 5000) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!loading) return undefined;
    const timer = setTimeout(() => setSlow(true), delayMs);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [loading, delayMs]);

  return loading && slow;
}
