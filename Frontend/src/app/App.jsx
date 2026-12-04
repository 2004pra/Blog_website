import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useLenis } from 'lenis/react';
import { useAuth } from '../auth/context.js';
import AppShell from './AppShell.jsx';

// Pages load on demand so the first screen stays fast
const Landing = lazy(() => import('../pages/Landing.jsx'));
const Home = lazy(() => import('../pages/Home.jsx'));
const Videos = lazy(() => import('../pages/Videos.jsx'));
const Community = lazy(() => import('../pages/Communities.jsx'));
const CommunityList = lazy(() =>
  import('../pages/Communities.jsx').then((m) => ({ default: m.CommunityList }))
);
const Watch = lazy(() => import('../pages/Watch.jsx'));
const Search = lazy(() => import('../pages/Search.jsx'));
const Notifications = lazy(() => import('../pages/Notifications.jsx'));
const Profile = lazy(() => import('../pages/Profile.jsx'));
const PostEditor = lazy(() => import('../pages/PostEditor.jsx'));
const UploadVideo = lazy(() => import('../pages/UploadVideo.jsx'));
const AuthPage = lazy(() => import('../pages/AuthPage.jsx'));
const About = lazy(() => import('../pages/About.jsx'));
const Terms = lazy(() => import('../pages/Terms.jsx'));
const NotFound = lazy(() => import('../pages/NotFound.jsx'));

// Jump to the top whenever the page changes
function ScrollToTop() {
  const { pathname } = useLocation();
  const lenis = useLenis();
  useEffect(() => {
    if (lenis) lenis.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
  }, [pathname, lenis]);
  return null;
}

// Signed-in only. Visitors are sent to /login and brought back afterwards.
function RequireAuth({ children }) {
  const { isAuthed } = useAuth();
  const location = useLocation();
  if (!isAuthed) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function PageFallback() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-line-strong border-t-brand" />
    </div>
  );
}

export default function App() {
  const { isAuthed } = useAuth();

  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          {/* Visitors get the cinematic landing page; members land on their feed */}
          {!isAuthed && <Route path="/" element={<Landing />} />}
          <Route path="/login" element={isAuthed ? <Navigate to="/" replace /> : <AuthPage mode="login" />} />
          <Route path="/signup" element={isAuthed ? <Navigate to="/" replace /> : <AuthPage mode="signup" />} />

          <Route element={<AppShell />}>
            {isAuthed && <Route path="/" element={<Home />} />}
            <Route path="/explore" element={<Home />} />
            <Route path="/videos" element={<Videos />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/communities" element={<CommunityList />} />
            <Route path="/communities/:slug" element={<Community />} />
            <Route path="/watch/:videoId" element={<Watch />} />
            <Route path="/search" element={<Search />} />
            <Route path="/about" element={<About />} />
            <Route path="/terms-policies" element={<Terms />} />
            <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
            <Route path="/users/:userId" element={<RequireAuth><Profile /></RequireAuth>} />
            <Route path="/create-post" element={<RequireAuth><PostEditor /></RequireAuth>} />
            <Route path="/edit-post/:postId" element={<RequireAuth><PostEditor /></RequireAuth>} />
            <Route path="/upload-video" element={<RequireAuth><UploadVideo /></RequireAuth>} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
