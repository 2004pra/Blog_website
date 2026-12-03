import { useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { ArrowRight, Heart, MessageCircle, PenLine, Play, Sparkles, Users, Zap } from 'lucide-react';
import { usePosts, useVideos } from '../api/queries.js';
import { avatarMap, creatorsFrom } from '../lib/feed.js';
import { THUMB, compact, plural, videoThumbnail } from '../lib/format.js';
import Logo from '../components/ui/Logo.jsx';
import Button from '../components/ui/Button.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import { Reveal } from '../components/ui/bits.jsx';

const ease = [0.22, 1, 0.36, 1];

/* ── Hero headline: words rise in one by one ───────────────────── */
function SplitHeadline() {
  const lines = [
    [{ t: 'Where' }, { t: 'your' }, { t: 'stories' }],
    [{ t: 'find' }, { t: 'their' }, { t: 'people.', accent: true }],
  ];
  let index = 0;
  return (
    <h1 className="font-display text-[clamp(2.75rem,8vw,6.5rem)] font-semibold leading-[0.95] tracking-[-0.04em]">
      {lines.map((words, li) => (
        <span key={li} className="block">
          {words.map(({ t, accent }) => {
            const delay = 0.15 + index++ * 0.08;
            return (
              <span key={t} className="mr-[0.22em] inline-block overflow-hidden pb-[0.08em] align-bottom">
                <motion.span
                  className={
                    accent
                      ? 'text-gradient inline-block pr-[0.05em] font-serif font-normal italic tracking-normal'
                      : 'inline-block'
                  }
                  initial={{ y: '110%', rotate: 6 }}
                  animate={{ y: 0, rotate: 0 }}
                  transition={{ duration: 0.9, delay, ease }}
                >
                  {t}
                </motion.span>
              </span>
            );
          })}
        </span>
      ))}
    </h1>
  );
}

/* ── Floating content cards (real posts and videos) ─────────────── */
function VideoTile({ video, className = '' }) {
  return (
    <div className={`overflow-hidden rounded-3xl border border-white/10 bg-surface shadow-2xl shadow-black/50 ${className}`}>
      <div className="relative aspect-video bg-elevated">
        {video && (
          <img src={videoThumbnail(video.video_url, THUMB.card)} alt="" className="h-full w-full object-cover" />
        )}
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-black shadow-lg">
            <Play size={18} fill="currentColor" />
          </span>
        </span>
      </div>
      <div className="flex items-center gap-2.5 p-3">
        <Avatar name={video?.username || 'koma'} src={video?.profile_pic_url} size={28} />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold">{video?.title || 'Your first video blog'}</p>
          <p className="text-[11px] text-muted">{video ? `${compact(video.views)} views` : 'just now'}</p>
        </div>
      </div>
    </div>
  );
}

function StoryTile({ post, className = '' }) {
  return (
    <div className={`rounded-3xl border border-white/10 bg-surface p-4 shadow-2xl shadow-black/50 ${className}`}>
      <div className="mb-3 flex items-center gap-2">
        <Avatar name={post?.username || 'koma'} size={26} />
        <span className="text-[13px] font-semibold">{post?.username || 'koma'}</span>
        <span className="text-[11px] text-subtle">· story</span>
      </div>
      <p className="font-display text-[15px] font-semibold leading-snug">
        {post?.title || 'Thoughts at 2am'}
      </p>
      <p className="mt-1 line-clamp-3 text-[12.5px] leading-relaxed text-muted">
        {post?.content || 'Some ideas only show up late at night. Here are a few I wrote down before they disappeared…'}
      </p>
    </div>
  );
}

function FloatingCard({ children, className, speed, delay, rotate = 0, scrollY }) {
  const y = useTransform(scrollY, [0, 800], [0, speed]);
  return (
    <motion.div style={{ y }} className={`absolute ${className}`}>
      <motion.div
        initial={{ opacity: 0, y: 40, rotate: rotate * 2, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, rotate, scale: 1 }}
        transition={{ duration: 1.1, delay, ease }}
      >
        <div className="animate-float" style={{ animationDelay: `${delay * 2}s` }}>
          {children}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ── Statement whose words light up as you scroll ───────────────── */
function ScrollWord({ children, progress, range }) {
  const opacity = useTransform(progress, range, [0.12, 1]);
  const blur = useTransform(progress, range, [4, 0]);
  const filter = useMotionTemplate`blur(${blur}px)`;
  return (
    <motion.span style={{ opacity, filter }} className="mr-[0.25em] inline-block">
      {children}
    </motion.span>
  );
}

function ScrollStatement({ text }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.45'] });
  const words = text.split(' ');
  return (
    <p
      ref={ref}
      className="font-display text-[clamp(1.9rem,4.6vw,3.9rem)] font-medium leading-[1.12] tracking-[-0.03em]"
    >
      {words.map((word, i) => (
        <ScrollWord key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>
          {word}
        </ScrollWord>
      ))}
    </p>
  );
}

/* ── Infinite marquee of real videos ────────────────────────────── */
function Marquee({ videos, reverse = false }) {
  const items = videos.length ? videos : Array.from({ length: 6 }, (_, i) => ({ id: `p${i}` }));
  const loop = [...items, ...items, ...items, ...items].slice(0, Math.max(12, items.length * 2));
  const doubled = [...loop, ...loop];
  return (
    <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
      <div
        className="flex w-max animate-marquee gap-4"
        style={{ animationDirection: reverse ? 'reverse' : 'normal' }}
      >
        {doubled.map((video, i) => (
          <Link
            key={`${video.id}-${i}`}
            to={video.video_url ? `/watch/${video.id}` : '/videos'}
            className="group relative h-40 w-64 shrink-0 overflow-hidden rounded-2xl border border-line bg-elevated sm:h-48 sm:w-80"
          >
            {video.video_url ? (
              <img
                src={videoThumbnail(video.video_url, THUMB.small)}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-brand/30 via-violet/20 to-love/20" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
            {video.title && (
              <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 text-white">
                <Play size={14} fill="currentColor" />
                <span className="truncate text-sm font-semibold">{video.title}</span>
              </div>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}

/* ── Page ──────────────────────────────────────────────────────── */
export default function Landing() {
  const { data: posts = [] } = usePosts();
  const { data: videos = [] } = useVideos();
  const creators = creatorsFrom(posts, videos);
  const avatars = avatarMap(videos);

  // Glow that follows the pointer in the hero
  const mx = useMotionValue(50);
  const my = useMotionValue(40);
  const sx = useSpring(mx, { stiffness: 60, damping: 20 });
  const sy = useSpring(my, { stiffness: 60, damping: 20 });
  const glow = useMotionTemplate`radial-gradient(600px circle at ${sx}% ${sy}%, rgba(59,140,255,0.18), transparent 60%)`;

  const { scrollY } = useScroll();
  const heroFade = useTransform(scrollY, [0, 500], [1, 0]);
  const heroScale = useTransform(scrollY, [0, 500], [1, 0.94]);

  const [v1, v2] = videos;
  const [p1, p2] = posts;

  const features = [
    {
      icon: PenLine,
      title: 'Write stories',
      body: 'Long reads, quick thoughts, late-night ideas. Your words, beautifully set.',
      span: 'md:col-span-2',
      tint: 'from-violet/25',
    },
    {
      icon: Play,
      title: 'Video blogs',
      body: 'Upload in a drag. Watch in a cinema-grade player.',
      span: '',
      tint: 'from-brand/25',
    },
    {
      icon: Heart,
      title: 'Like and comment',
      body: 'React instantly. Every heart lands before the server even answers.',
      span: '',
      tint: 'from-love/25',
    },
    {
      icon: Users,
      title: 'Follow creators',
      body: 'Find people who care about the same things, and keep up with them.',
      span: 'md:col-span-2',
      tint: 'from-mint/20',
    },
  ];

  return (
    <div className="grain relative min-h-dvh overflow-x-clip">
      <div className="aurora" aria-hidden="true" />

      {/* Nav */}
      <motion.nav
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, ease }}
        className="fixed inset-x-0 top-4 z-50 mx-auto flex w-[min(1100px,calc(100%-2rem))] items-center gap-2 rounded-full border border-line-strong/70 px-3 py-2 glass shadow-xl shadow-black/20"
      >
        <Link to="/" className="flex items-center pl-1">
          <Logo size={32} withWord />
        </Link>
        <div className="ml-6 hidden items-center gap-1 text-sm text-muted md:flex">
          <Link to="/explore" className="rounded-full px-3 py-1.5 transition-colors hover:bg-hover hover:text-text">Explore</Link>
          <Link to="/videos" className="rounded-full px-3 py-1.5 transition-colors hover:bg-hover hover:text-text">Videos</Link>
          <Link to="/about" className="rounded-full px-3 py-1.5 transition-colors hover:bg-hover hover:text-text">About</Link>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Button to="/login" variant="ghost" size="sm">Log in</Button>
          <Button to="/signup" variant="inverse" size="sm">Join Koma</Button>
        </div>
      </motion.nav>

      {/* Hero */}
      <section
        className="relative z-10 flex min-h-[100svh] flex-col justify-center pt-28"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          mx.set(((e.clientX - rect.left) / rect.width) * 100);
          my.set(((e.clientY - rect.top) / rect.height) * 100);
        }}
      >
        <motion.div className="pointer-events-none absolute inset-0" style={{ background: glow }} />

        <motion.div
          style={{ opacity: heroFade, scale: heroScale }}
          className="mx-auto grid w-[min(1200px,calc(100%-2rem))] items-center gap-12 lg:grid-cols-[1.1fr_1fr]"
        >
          <div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease }}
              className="mb-6 inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface/60 px-3 py-1.5 text-xs font-medium text-soft backdrop-blur"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-mint" />
              </span>
              {posts.length + videos.length > 0
                ? `${plural(posts.length, 'story', 'stories')} · ${plural(videos.length, 'video')} · ${plural(creators.length, 'creator')}`
                : 'A new home for stories and video blogs'}
            </motion.div>

            <SplitHeadline />

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.75, ease }}
              className="mt-7 max-w-md text-lg leading-relaxed text-muted"
            >
              Koma is a community for writing, watching and hanging out — stories, thoughts and video blogs
              from people who care about the same things you do.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.9, ease }}
              className="mt-9 flex flex-wrap items-center gap-3"
            >
              <Button to="/signup" variant="gradient" size="lg">
                Create your account <ArrowRight size={18} />
              </Button>
              <Button to="/explore" variant="outline" size="lg">
                Explore the feed
              </Button>
            </motion.div>

            {creators.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.2 }}
                className="mt-10 flex items-center gap-3"
              >
                <div className="flex -space-x-2.5">
                  {creators.slice(0, 5).map((c) => (
                    <span key={c.id} className="rounded-full ring-2 ring-bg">
                      <Avatar name={c.username} src={avatars[c.id]} size={34} />
                    </span>
                  ))}
                </div>
                <p className="text-sm text-muted">
                  <span className="font-semibold text-text">{creators.slice(0, 2).map((c) => c.username).join(', ')}</span>
                  {creators.length > 2 && ` and ${creators.length - 2} more`} are sharing right now
                </p>
              </motion.div>
            )}
          </div>

          {/* Collage */}
          <div className="relative h-[460px] sm:h-[540px]">
            <FloatingCard scrollY={scrollY} speed={-120} delay={0.35} rotate={-4} className="left-0 top-6 w-[62%] sm:w-[58%]">
              <VideoTile video={v1} />
            </FloatingCard>
            <FloatingCard scrollY={scrollY} speed={-40} delay={0.5} rotate={3} className="right-0 top-0 w-[48%] sm:w-[44%]">
              <StoryTile post={p1} />
            </FloatingCard>
            <FloatingCard scrollY={scrollY} speed={-200} delay={0.65} rotate={2} className="bottom-6 right-[4%] w-[58%] sm:w-[54%]">
              <VideoTile video={v2 || v1} />
            </FloatingCard>
            <FloatingCard scrollY={scrollY} speed={-80} delay={0.8} rotate={-3} className="bottom-0 left-[2%] w-[44%] sm:w-[40%]">
              <StoryTile post={p2 || p1} />
            </FloatingCard>
            <FloatingCard scrollY={scrollY} speed={-260} delay={1} className="left-[38%] top-[42%]">
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-love px-4 py-2 text-sm font-semibold text-white shadow-[0_12px_40px_-8px_rgba(255,77,126,0.8)]">
                <Heart size={16} fill="currentColor" /> +1 like
              </div>
            </FloatingCard>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.6 }}
          className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-xs text-subtle md:flex"
        >
          Scroll
          <span className="h-10 w-[1.5px] overflow-hidden rounded-full bg-line-strong">
            <motion.span
              className="block h-4 w-full bg-text"
              animate={{ y: [-16, 40] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            />
          </span>
        </motion.div>
      </section>

      {/* Marquee */}
      <section className="relative z-10 space-y-4 py-16">
        <Marquee videos={videos} />
        <Marquee videos={[...videos].reverse()} reverse />
      </section>

      {/* Statement */}
      <section className="relative z-10 mx-auto w-[min(1000px,calc(100%-2rem))] py-24 sm:py-36">
        <ScrollStatement text="Not another endless scroll. Koma is a calmer corner of the internet — where a story at 2am and a thirty-second video blog get the same warm welcome." />
      </section>

      {/* Bento */}
      <section className="relative z-10 mx-auto w-[min(1100px,calc(100%-2rem))] pb-24">
        <Reveal className="mb-10 flex items-end justify-between gap-6">
          <h2 className="max-w-lg text-4xl font-semibold tracking-tight sm:text-5xl">
            Everything a community{' '}
            <span className="font-serif font-normal italic text-gradient">needs.</span>
          </h2>
          <Sparkles className="hidden text-violet sm:block" size={34} />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {features.map(({ icon: Icon, title, body, span, tint }, i) => (
            <Reveal key={title} delay={i * 0.08} className={span}>
              <motion.div
                whileHover={{ y: -6 }}
                transition={{ type: 'spring', stiffness: 300, damping: 22 }}
                className={`group relative h-full min-h-[220px] overflow-hidden rounded-[28px] border border-line bg-gradient-to-br ${tint} to-surface p-7`}
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 backdrop-blur">
                  <Icon size={22} />
                </span>
                <h3 className="mt-10 text-2xl font-semibold">{title}</h3>
                <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-muted">{body}</p>
                <span className="absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-white/5 blur-2xl transition-transform duration-700 group-hover:scale-150" />
              </motion.div>
            </Reveal>
          ))}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            { icon: Zap, label: 'Instant likes', value: '0 ms wait' },
            { icon: MessageCircle, label: 'Threaded replies', value: 'Real talk' },
            { icon: Sparkles, label: 'Light and dark', value: 'Your vibe' },
          ].map(({ icon: Icon, label, value }, i) => (
            <Reveal key={label} delay={0.1 + i * 0.08}>
              <div className="flex items-center gap-4 rounded-3xl border border-line bg-surface/70 p-5">
                <Icon size={20} className="text-brand" />
                <div>
                  <p className="font-display text-lg font-semibold">{value}</p>
                  <p className="text-sm text-muted">{label}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative z-10 mx-auto w-[min(1100px,calc(100%-2rem))] pb-20">
        <Reveal>
          <div className="relative overflow-hidden rounded-[36px] border border-white/10 bg-[linear-gradient(120deg,#1b3fae,#5b34c9_55%,#b1306b)] px-8 py-16 text-center text-white sm:px-16 sm:py-24">
            <div className="pointer-events-none absolute inset-0 opacity-40 [background:radial-gradient(60%_60%_at_50%_0%,rgba(255,255,255,0.35),transparent)]" />
            <h2 className="relative text-4xl font-semibold tracking-tight sm:text-6xl">
              Your people are{' '}
              <span className="font-serif font-normal italic">already here.</span>
            </h2>
            <p className="relative mx-auto mt-4 max-w-md text-white/75">
              It takes ten seconds to join. Pick a username, write your first story, say hi.
            </p>
            <div className="relative mt-9 flex flex-wrap justify-center gap-3">
              <Button to="/signup" variant="inverse" size="lg" className="!bg-white !text-black">
                Join Koma — it’s free <ArrowRight size={18} />
              </Button>
              <Button to="/explore" variant="outline" size="lg" className="!border-white/40 !text-white hover:!bg-white/10">
                Look around first
              </Button>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="relative z-10 mx-auto flex w-[min(1100px,calc(100%-2rem))] flex-wrap items-center justify-between gap-4 border-t border-line py-8 text-sm text-subtle">
        <Logo size={26} withWord />
        <div className="flex gap-5">
          <Link to="/about" className="hover:text-text">About</Link>
          <Link to="/terms-policies" className="hover:text-text">Terms</Link>
          <a href="mailto:support@koma.app" className="hover:text-text">Support</a>
        </div>
        <span>© {new Date().getFullYear()} Koma</span>
      </footer>
    </div>
  );
}
