import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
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
const Series = lazy(() => import('../pages/Series.jsx'));
const Notifications = lazy(() => import('../pages/Notifications.jsx'));
const Profile = lazy(() => import('../pages/Profile.jsx'));
const PostEditor = lazy(() => import('../pages/PostEditor.jsx'));
const UploadVideo = lazy(() => import('../pages/UploadVideo.jsx'));
const AuthPage = lazy(() => import('../pages/AuthPage.jsx'));
const About = lazy(() => import('../pages/About.jsx'));
const Terms = lazy(() => import('../pages/Terms.jsx'));
const NotFound = lazy(() => import('../pages/NotFound.jsx'));
const Library = lazy(() => import('../pages/Library.jsx'));
const Story = lazy(() => import('../pages/Story.jsx'));
const Read = lazy(() => import('../pages/Read.jsx'));
const StoryEditor = lazy(() => import('../pages/StoryEditor.jsx'));

// Jump to the top whenever the page changes
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

// Signed-in only. Visitors are sent to /login and brought back afterwards.
function RequireAuth({ children }) {
  const { isAuthed } = useAuth();
  const location = useLocation();
  if (!isAuthed) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

// Download every page's code once the browser is idle, so the first click on a
// tab doesn't wait for a file as well as for data.
const PAGES = [
  () => import('../pages/Home.jsx'),
  () => import('../pages/Videos.jsx'),
  () => import('../pages/Communities.jsx'),
  () => import('../pages/Watch.jsx'),
  () => import('../pages/Search.jsx'),
  () => import('../pages/Profile.jsx'),
  () => import('../pages/Notifications.jsx'),
  () => import('../pages/About.jsx'),
  () => import('../pages/Library.jsx'),
  () => import('../pages/Read.jsx'),
];
function usePrefetchPages() {
  useEffect(() => {
    const run = () => PAGES.forEach((load) => load().catch(() => {}));
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
    const id = idle(run);
    return () => window.cancelIdleCallback?.(id);
  }, []);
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
  usePrefetchPages();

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
            <Route path="/series/:type/:malId" element={<Series />} />
            <Route path="/about" element={<About />} />
            <Route path="/terms-policies" element={<Terms />} />
            <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
            <Route path="/users/:userId" element={<RequireAuth><Profile /></RequireAuth>} />
            <Route path="/create-post" element={<RequireAuth><PostEditor /></RequireAuth>} />
            <Route path="/edit-post/:postId" element={<RequireAuth><PostEditor /></RequireAuth>} />
            <Route path="/upload-video" element={<RequireAuth><UploadVideo /></RequireAuth>} />
            <Route path="/library" element={<Library />} />
            <Route path="/story/:workId" element={<Story />} />
            <Route path="/read/:chapterId" element={<Read />} />
            <Route path="/read/:chapterId/continue" element={<RequireAuth><StoryEditor mode="continue" /></RequireAuth>} />
            <Route path="/read/:chapterId/edit" element={<RequireAuth><StoryEditor mode="edit" /></RequireAuth>} />
            <Route path="/create" element={<RequireAuth><StoryEditor /></RequireAuth>} />
            <Route path="/create/:format" element={<RequireAuth><StoryEditor /></RequireAuth>} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
