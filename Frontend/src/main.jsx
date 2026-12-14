import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, dehydrate, hydrate } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import AuthProvider from './auth/AuthProvider.jsx';
import MusicProvider from './music/MusicProvider.jsx';
import App from './app/App.jsx';
import './index.css';

// Shared cache for all server data. Retries help while the Render backend wakes up.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => error?.status !== 401 && error?.status !== 404 && failureCount < 3,
      retryDelay: (attempt) => Math.min(1500 * 2 ** attempt, 8000),
      refetchOnWindowFocus: false,
      gcTime: 24 * 60 * 60 * 1000,
    },
  },
});

// Keep the feed lists on the device. Opening Koma (or a tab) then shows the
// last known content straight away while fresh data loads behind it — the API
// takes over a second per request on the free plan, so waiting is what felt slow.
const CACHE_KEY = 'koma-cache-v1';
const CACHED = new Set(['posts', 'videos', 'communities']);
try {
  const saved = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
  if (saved && saved.token === (localStorage.getItem('authToken') || '')) hydrate(queryClient, saved.state);
} catch {
  /* unreadable cache: start fresh */
}
let saveTimer;
queryClient.getQueryCache().subscribe(() => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const state = dehydrate(queryClient, {
        shouldDehydrateQuery: (q) => CACHED.has(q.queryKey[0]) && q.state.status === 'success',
      });
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ token: localStorage.getItem('authToken') || '', state })
      );
    } catch {
      /* storage full: skip */
    }
  }, 1500);
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <MusicProvider>
            <App />
          </MusicProvider>
          <Toaster
            position="bottom-center"
            theme="dark"
            toastOptions={{
              className: '!bg-surface !border-line-strong !text-text !rounded-xl !font-sans',
            }}
          />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);
