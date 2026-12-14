import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Check, Eye, EyeOff, Loader2, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../auth/context.js';
import { usePosts } from '../api/queries.js';
import Logo from '../components/ui/Logo.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import { SketchFigure } from '../components/landing/Chapter.jsx';
import { passwordChecks } from '../lib/passwordRules.js';

/* ═══════════════════════════════════════════════════════════════
   The door between the landing page and the app, so it belongs to the
   landing's world: the warm dark, a figure drawing itself in, sparks.
   The form itself is one manga panel with nothing in it but the way in.
   ═══════════════════════════════════════════════════════════════ */

const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  left: `${8 + ((i * 43) % 84)}%`,
  delay: `${((i * 1.13) % 5).toFixed(2)}s`,
  dur: `${(4.2 + ((i * 0.77) % 2.8)).toFixed(2)}s`,
  size: 2 + (i % 3),
}));

const COPY = {
  login: {
    strip: 'Welcome back',
    title: (
      <>
        Pick up where
        <br />
        you <span className="text-accent">left off.</span>
      </>
    ),
    line: 'Your people kept posting while you were away.',
  },
  signup: {
    strip: 'New here',
    title: (
      <>
        Draw your
        <br />
        <span className="text-accent">first panel.</span>
      </>
    ),
    line: 'Continue with Google in ten seconds, or make an account with your email.',
  },
};

/* Three titles that went up recently, so the door shows what is behind it */
function JustPosted() {
  const { data: posts = [] } = usePosts();
  const items = posts.slice(0, 3);
  if (!items.length) return null;
  return (
    <div className="mt-10">
      <p className="flex items-center gap-2 text-[0.625rem] font-semibold uppercase tracking-[0.24em] text-subtle">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> Just posted
      </p>
      <ul className="mt-3 space-y-2.5">
        {items.map((post) => (
          <li key={post.id} className="flex items-baseline gap-3 text-[0.875rem]">
            <span className="min-w-0 flex-1 truncate font-display text-[1rem] font-medium text-soft">{post.title}</span>
            <span className="shrink-0 text-[0.75rem] text-subtle">{post.username}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const field =
  'h-12 w-full rounded-sm border border-[#f3e9df]/20 bg-[#16110e] px-3.5 text-[0.9375rem] text-[#f3e9df] placeholder:text-[#f3e9df]/35 transition-colors focus:border-accent focus:outline-none';

// Email and password, under the Google button. Sign-up shows the password
// rules ticking off as you type and only sends once they all pass.
function PasswordForm({ isLogin, onSubmit, busy }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const checks = passwordChecks(password, { email, username });
  const strong = checks.every((c) => c.ok);
  const matches = confirm.length > 0 && confirm === password;
  const nameOk = /^[a-z0-9_.]{3,20}$/.test(username);
  const ready = isLogin ? email.trim() && password : nameOk && email.includes('@') && strong && matches;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) onSubmit({ username, email: email.trim(), password });
      }}
      className="space-y-3"
      noValidate
    >
      {!isLogin && (
        <label className="block">
          <span className="mb-1.5 block text-[0.7812rem] font-semibold text-[#f3e9df]/70">Username</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 20))}
            autoComplete="username"
            placeholder="e.g. inosuke_92"
            className={field}
          />
          {username && !nameOk && <span className="mt-1 block text-[0.75rem] text-love">3–20 characters: letters, numbers, _ and .</span>}
        </label>
      )}
      <label className="block">
        <span className="mb-1.5 block text-[0.7812rem] font-semibold text-[#f3e9df]/70">Email</span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" className={field} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[0.7812rem] font-semibold text-[#f3e9df]/70">Password</span>
        <span className="relative block">
          <input
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            className={`${field} pr-11`}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#f3e9df]/50 hover:text-[#f3e9df]"
          >
            {show ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </span>
      </label>

      {!isLogin && (
        <>
          <ul className="grid gap-1 pt-1 sm:grid-cols-2">
            {checks.map((c) => (
              <li key={c.label} className={`flex items-start gap-1.5 text-[0.7812rem] leading-snug ${c.ok ? 'text-online' : 'text-[#f3e9df]/50'}`}>
                {c.ok ? <Check size={14} className="mt-px shrink-0" /> : <X size={14} className="mt-px shrink-0" />} {c.label}
              </li>
            ))}
          </ul>
          <label className="block">
            <span className="mb-1.5 block text-[0.7812rem] font-semibold text-[#f3e9df]/70">Confirm password</span>
            <input
              type={show ? 'text' : 'password'}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              className={field}
            />
            {confirm && !matches && <span className="mt-1 block text-[0.75rem] text-love">Passwords don’t match yet.</span>}
          </label>
        </>
      )}

      <button
        type="submit"
        disabled={!ready || busy}
        className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-sm border-2 border-[#f3e9df]/85 bg-accent text-[0.9375rem] font-semibold text-[#16110e] shadow-[0.25rem_4px_0_#f3e9df] transition-transform active:translate-x-[0.125rem] active:translate-y-[0.125rem] active:shadow-none disabled:opacity-45 disabled:shadow-none"
      >
        {busy && <Loader2 size={17} className="animate-spin" />}
        {isLogin ? 'Log in' : 'Create account'}
      </button>
    </form>
  );
}

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const copy = COPY[isLogin ? 'login' : 'signup'];
  const { signInWithGoogle, signInWithPassword, signUpWithPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handlePassword = async ({ username, email, password }) => {
    setError('');
    setBusy(true);
    try {
      const data = isLogin ? await signInWithPassword(email, password) : await signUpWithPassword(username, email, password);
      toast.success(data.isNew ? 'Welcome to Koma' : `Welcome back, ${data.user.username}`);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not sign you in. Try again.');
    } finally {
      setBusy(false);
    }
  };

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
    <div className="relative min-h-dvh overflow-hidden bg-[#16110e] text-[#f3e9df]">
      {/* The giant faint コマ behind everything, as on the landing page */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 top-1/2 -translate-y-1/2 select-none font-display text-[42vw] leading-none text-accent/[0.035] lg:text-[30vw]"
      >
        コマ
      </span>

      <header className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-10">
        <Link to="/" aria-label="Koma home">
          <Logo size={30} withWord />
        </Link>
        <Link
          to={isLogin ? '/signup' : '/login'}
          replace
          className="text-[0.8125rem] font-semibold text-muted transition-colors hover:text-accent"
        >
          {isLogin ? 'New here? Sign up' : 'Have an account? Log in'}
        </Link>
      </header>

      <main className="relative z-10 mx-auto grid w-[min(73.75rem,100%)] items-center gap-6 px-5 pb-16 sm:px-10 lg:min-h-[calc(100dvh-5rem)] lg:grid-cols-[1fr_minmax(0,28.75rem)] lg:gap-16 lg:pb-0">
        {/* The figure, drawing itself in on arrival */}
        <div className="relative hidden lg:block">
          <SketchFigure file="pose-kneel" alt="Figure study, kneeling with a sword" lit height="h-[32.5rem]" />
        </div>

        {/* The panel */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto w-full max-w-[28.75rem] pt-6 lg:pt-0"
        >
          <div className="relative mr-2 border-2 border-[#f3e9df]/85 bg-[#1b1511] p-7 shadow-[0.5rem_8px_0_#ff6b35] sm:mr-0 sm:p-9">
            {/* Panel number, top corner */}
            <span className="absolute right-4 top-3 text-[0.625rem] font-semibold tracking-[0.24em] text-accent">#00</span>
            {SPARKS.map((s, i) => (
              <span
                key={i}
                aria-hidden="true"
                className="ember-spark"
                style={{ left: s.left, width: s.size, height: s.size, animationDelay: s.delay, animationDuration: s.dur }}
              />
            ))}

            <AnimatePresence mode="wait">
              <motion.div key={mode} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                <p className="flex items-center gap-3 text-[0.625rem] font-semibold uppercase tracking-[0.24em] text-accent">
                  {copy.strip}
                  <span className="h-px w-10 bg-accent/60" />
                </p>
                <h1 className="mt-4 font-display text-[clamp(2.2rem,4.4vw,3.1rem)] leading-[1.02] tracking-[-0.03em]">
                  {copy.title}
                </h1>
                <p className="mt-4 text-[0.9375rem] leading-relaxed text-muted">{copy.line}</p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-8">
              <GoogleButton onCredential={handleCredential} />
              <p className="my-5 flex items-center gap-3 text-[0.6875rem] font-semibold uppercase tracking-[0.22em] text-[#f3e9df]/40">
                <span className="h-px flex-1 bg-[#f3e9df]/15" /> or with email <span className="h-px flex-1 bg-[#f3e9df]/15" />
              </p>
              <PasswordForm key={mode} isLogin={isLogin} onSubmit={handlePassword} busy={busy} />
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

            <p className="mt-8 flex items-start gap-2.5 border-t border-dashed border-[#f3e9df]/20 pt-5 text-[0.7812rem] leading-relaxed text-subtle">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-accent/80" />
              With Google, no password reaches Koma. With email, your password is stored only as a salted hash, and five wrong tries lock the account for 15 minutes.
            </p>
          </div>

          <p className="mt-6 text-center text-xs text-subtle">
            By continuing you agree to the{' '}
            <Link to="/terms-policies" className="underline underline-offset-2 hover:text-accent">
              Terms and Policies
            </Link>
            .
          </p>

          <JustPosted />
        </motion.div>
      </main>
    </div>
  );
}
