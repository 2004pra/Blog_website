import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../auth/context.js';
import { usePosts, useVideos } from '../api/queries.js';
import { avatarMap, creatorsFrom } from '../lib/feed.js';
import Logo from '../components/ui/Logo.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import GoogleButton from '../components/GoogleButton.jsx';

// The art side shows real recent posts instead of decoration
function RecentColumn() {
  const { data: posts = [] } = usePosts({ feed: true });
  const { data: videos = [] } = useVideos({ feed: true });
  const creators = creatorsFrom(posts, videos);
  const avatars = avatarMap(videos);
  const items = posts.slice(0, 3);

  return (
    <div className="max-w-sm">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">
        Posted recently
      </p>
      <div className="mt-4 space-y-5">
        {items.map((post) => (
          <div key={post.id} className="border-t border-line pt-4">
            <h2 className="text-[17px] leading-snug">{post.title}</h2>
            <p className="mt-1 line-clamp-2 text-[14px] leading-relaxed text-muted">{post.content}</p>
            <p className="mt-2 text-[12.5px] text-subtle">{post.username}</p>
          </div>
        ))}
      </div>
      {creators.length > 0 && (
        <div className="mt-8 flex items-center gap-2.5 border-t border-line pt-5">
          <div className="flex -space-x-1.5">
            {creators.slice(0, 4).map((c) => (
              <span key={c.id} className="rounded-full ring-2 ring-panel">
                <Avatar name={c.username} src={avatars[c.id]} size={24} />
              </span>
            ))}
          </div>
          <p className="text-[13px] text-subtle">
            {creators.length} {creators.length === 1 ? 'person' : 'people'} posting
          </p>
        </div>
      )}
    </div>
  );
}

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleCredential = async (credential) => {
    setError('');
    setBusy(true);
    try {
      const data = await signInWithGoogle(credential);
      toast.success(data.isNew ? 'Welcome to Koma' : `Welcome back, ${data.user.username}`);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not sign you in. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1fr]">
      {/* Recent posts, as the left-hand column */}
      <div className="hidden border-r border-line bg-panel lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Link to="/">
          <Logo size={32} withWord />
        </Link>
        <RecentColumn />
        <p className="text-[13px] text-subtle">Stories and video blogs, posted by people who read each other.</p>
      </div>

      {/* Sign-in side */}
      <div className="flex items-center justify-center px-5 py-12">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-[380px]"
        >
          <Link to="/" className="mb-10 inline-block lg:hidden">
            <Logo size={36} withWord />
          </Link>

          <AnimatePresence mode="wait">
            <motion.div key={mode} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h1 className="text-3xl">{isLogin ? 'Log in' : 'Sign up'}</h1>
              <p className="mt-2 text-[15px] text-muted">
                {isLogin
                  ? 'Sign in with Google to pick up where you left off.'
                  : 'Sign in with Google. There is no password to invent.'}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="mt-9">
            {busy ? (
              <div className="flex h-11 items-center justify-center gap-2 text-sm text-muted">
                <Loader2 size={18} className="animate-spin" /> Signing you in…
              </div>
            ) : (
              <GoogleButton onCredential={handleCredential} />
            )}
          </div>

          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-4 flex items-start gap-2 px-1 text-sm text-love"
                role="alert"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}
              </motion.p>
            )}
          </AnimatePresence>

          <p className="mt-8 flex items-start gap-2.5 border-t border-line pt-5 text-[13px] leading-relaxed text-muted">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-subtle" />
            Koma never sees or stores a password. Google confirms it’s you, and we keep only your
            name and profile photo.
          </p>

          <p className="mt-5 text-xs text-subtle">
            By continuing you agree to the{' '}
            <Link to="/terms-policies" className="underline underline-offset-2 hover:text-text">
              Terms and Policies
            </Link>
            .
          </p>
        </motion.div>
      </div>
    </div>
  );
}
