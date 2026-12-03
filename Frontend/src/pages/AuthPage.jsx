import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../auth/context.js';
import { usePosts, useVideos } from '../api/queries.js';
import { avatarMap, creatorsFrom } from '../lib/feed.js';
import Logo from '../components/ui/Logo.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import { cn } from '../lib/format.js';

function Field({ label, type = 'text', value, onChange, autoComplete, children, invalid }) {
  return (
    <label
      className={cn(
        'group relative block rounded-2xl border bg-surface/70 transition-colors focus-within:border-brand/70 focus-within:bg-surface',
        invalid ? 'border-love/60' : 'border-line-strong'
      )}
    >
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        placeholder=" "
        required
        className="peer h-14 w-full rounded-2xl bg-transparent px-4 pt-4 text-[15px] focus:outline-none"
      />
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] text-subtle transition-all duration-200 peer-focus:top-3.5 peer-focus:text-[11px] peer-focus:font-semibold peer-focus:text-brand peer-[:not(:placeholder-shown)]:top-3.5 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:font-semibold">
        {label}
      </span>
      {children}
    </label>
  );
}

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
  const { login, signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);

  const strength = Math.min(
    4,
    (password.length >= 8) + /[A-Z]/.test(password) + /\d/.test(password) + /[^A-Za-z0-9]/.test(password)
  );

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isLogin && !/^[a-zA-Z0-9_.]{3,20}$/.test(username.trim())) {
      setError('Usernames are 3–20 letters, numbers, dots or underscores.');
      setShake((n) => n + 1);
      return;
    }
    if (!isLogin && password.length < 6) {
      setError('Use at least 6 characters for your password.');
      setShake((n) => n + 1);
      return;
    }
    setBusy(true);
    try {
      if (isLogin) await login(username, password);
      else await signup(username, password);
      toast.success(isLogin ? `Welcome back, ${username.trim().toLowerCase()}` : 'Welcome to Koma ✦');
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(
        err.status === 403
          ? 'That username and password don’t match.'
          : err.message || 'Something went wrong. Try again.'
      );
      setShake((n) => n + 1);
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

      {/* Form side */}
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
                {isLogin ? 'Log in to catch up with your people.' : 'Pick a username and you’re in. It takes ten seconds.'}
              </p>
            </motion.div>
          </AnimatePresence>

          <motion.form
            key={shake}
            onSubmit={submit}
            animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}}
            transition={{ duration: 0.4 }}
            className="mt-8 space-y-3"
          >
            <Field
              label="Username"
              value={username}
              onChange={setUsername}
              autoComplete="username"
              invalid={Boolean(error)}
            />
            <Field
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={setPassword}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              invalid={Boolean(error)}
            >
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-subtle hover:bg-hover hover:text-text"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </Field>

            {!isLogin && password && (
              <div className="flex items-center gap-2 px-1">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={cn(
                      'h-1 flex-1 rounded-full transition-colors duration-300',
                      i < strength
                        ? ['bg-love', 'bg-sun', 'bg-brand', 'bg-mint'][strength - 1]
                        : 'bg-line-strong'
                    )}
                  />
                ))}
                <span className="w-14 text-right text-xs text-subtle">
                  {['Weak', 'Weak', 'Okay', 'Good', 'Strong'][strength]}
                </span>
              </div>
            )}

            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-start gap-2 px-1 text-sm text-love"
                  role="alert"
                >
                  <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}
                </motion.p>
              )}
            </AnimatePresence>

            <Button type="submit" variant="gradient" size="lg" loading={busy} className="!mt-5 w-full">
              {isLogin ? 'Log in' : 'Create account'} <ArrowRight size={18} />
            </Button>
          </motion.form>

          <p className="mt-6 text-center text-sm text-muted">
            {isLogin ? 'New to Koma? ' : 'Already have an account? '}
            <Link
              to={isLogin ? '/signup' : '/login'}
              state={location.state}
              className="font-semibold text-text underline-offset-4 hover:underline"
            >
              {isLogin ? 'Create an account' : 'Log in'}
            </Link>
          </p>
          <p className="mt-8 text-center text-xs text-subtle">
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
