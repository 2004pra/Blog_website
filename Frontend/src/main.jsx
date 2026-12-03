import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactLenis } from 'lenis/react';
import { Toaster } from 'sonner';
import AuthProvider from './auth/AuthProvider.jsx';
import App from './app/App.jsx';
import 'lenis/dist/lenis.css';
import './index.css';

// Shared cache for all server data. Retries help while the Render backend wakes up.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => error?.status !== 401 && error?.status !== 404 && failureCount < 3,
      retryDelay: (attempt) => Math.min(1500 * 2 ** attempt, 8000),
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          {/* Lenis: smooth, momentum-style page scrolling */}
          <ReactLenis root options={{ lerp: 0.12, smoothWheel: true }} />
          <App />
          <Toaster
            position="bottom-center"
            theme="dark"
            toastOptions={{
              className: '!bg-elevated !border-line-strong !text-text !rounded-2xl !font-sans',
            }}
          />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);
