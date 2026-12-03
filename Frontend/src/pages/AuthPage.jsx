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

// Avatars of real creators circling slowly on the art side
function Orbit() {
  const { data: posts = [] } = usePosts();
  const { data: videos = [] } = useVideos();
  const creators = creatorsFrom(posts, videos).slice(0, 8);
  const avatars = avatarMap(videos);
  const base = creators.length ? creators : [{ id: 'koma', username: 'koma' }];
  // Repeat real creators until both rings feel full
  const people = Array.from({ length: Math.max(8, base.length) }, (_, i) => ({ ...base[i % base.length], key: i }));

  return (
    <div className="relative mx-auto aspect-square w-[min(420px,80%)]">
      {[1, 0.68].map((scale, ring) => (
        <motion.div
          key={ring}
          className="absolute inset-0 rounded-full border border-white/10"
          style={{ scale }}
          animate={{ rotate: ring ? -360 : 360 }}
          transition={{ duration: ring ? 50 : 70, repeat: Infinity, ease: 'linear' }}
        >
          {people
            .filter((_, i) => i % 2 === ring)
            .map((p, i, arr) => {
              const angle = (i / arr.length) * Math.PI * 2;
              return (
                <motion.span
                  key={p.key}
                  className="absolute"
                  style={{
                    left: `${50 + Math.cos(angle) * 50}%`,
                    top: `${50 + Math.sin(angle) * 50}%`,
                    x: '-50%',
                    y: '-50%',
                  }}
                  animate={{ rotate: ring ? 360 : -360 }}
                  transition={{ duration: ring ? 50 : 70, repeat: Infinity, ease: 'linear' }}
                >
                  <span className="block rounded-full ring-4 ring-white/10">
                    <Avatar name={p.username} src={avatars[p.id]} size={ring ? 44 : 54} />
                  </span>
                </motion.span>
              );
            })}
        </motion.div>
      ))}
      <div className="absolute inset-0 m-auto flex h-28 w-28 items-center justify-center rounded-[34px] bg-white/10 backdrop-blur-xl">
        <Logo size={64} />
      </div>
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
      toast.success(data.isNew ? 'Welcome to Koma ✦' : `Welcome back, ${data.user.username}`);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not sign you in. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grain relative grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Art side */}
      <div className="relative hidden overflow-hidden bg-[linear-gradient(140deg,#10204d,#2a1660_55%,#4a1238)] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute inset-0 [background:radial-gradient(50%_50%_at_30%_20%,rgba(59,140,255,0.35),transparent),radial-gradient(40%_40%_at_80%_80%,rgba(255,77,126,0.25),transparent)]" />
        <Link to="/" className="relative text-white">
          <Logo size={36} withWord />
        </Link>
        <div className="relative">
          <Orbit />
        </div>
        <motion.blockquote
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.8 }}
          className="relative max-w-md text-white"
        >
          <p className="font-serif text-4xl italic leading-tight">“The best stories are the ones you almost didn’t share.”</p>
          <p className="mt-4 text-sm text-white/60">Join the people writing and filming on Koma every day.</p>
        </motion.blockquote>
      </div>

      {/* Sign-in side */}
      <div className="relative flex items-center justify-center px-5 py-12">
        <div className="aurora lg:hidden" aria-hidden="true" />
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-[400px]"
        >
          <Link to="/" className="mb-10 inline-block lg:hidden">
            <Logo size={36} withWord />
          </Link>

          <AnimatePresence mode="wait">
            <motion.div key={mode} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>
              <h1 className="text-4xl font-semibold tracking-tight">
                {isLogin ? (
                  <>
                    Welcome <span className="font-serif font-normal italic text-gradient">back.</span>
                  </>
                ) : (
                  <>
                    Join <span className="font-serif font-normal italic text-gradient">Koma.</span>
                  </>
                )}
              </h1>
              <p className="mt-2 text-[15px] text-muted">
                {isLogin
                  ? 'Sign in with Google and pick up where you left off.'
                  : 'One tap with Google and you’re in — no password to invent.'}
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

          <p className="mt-8 flex items-start gap-2.5 rounded-2xl border border-line bg-surface/50 px-4 py-3 text-[13px] leading-relaxed text-muted">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-mint" />
            Koma never sees or stores a password. Google confirms it’s you, and we only keep your
            name and profile photo.
          </p>

          <p className="mt-6 text-center text-xs text-subtle">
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
