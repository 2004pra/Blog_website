import { Link } from 'react-router-dom';
import { ArrowRight, Clapperboard, FileText, Heart, Play, Users } from 'lucide-react';
import { usePosts, useVideos } from '../api/queries.js';
import { avatarMap, creatorsFrom } from '../lib/feed.js';
import { THUMB, compact, timeAgo, videoThumbnail } from '../lib/format.js';
import Logo from '../components/ui/Logo.jsx';
import Avatar from '../components/ui/Avatar.jsx';

/* ═══════════════════════════════════════════════════════════════
   Product-led landing page.

   The hero shows the actual Koma interface, built from live data, at
   a reduced scale — so what you see before signing up is literally
   what you get after. Everything else stays small and tight: titles
   and one-line excerpts, never whole posts.
   ═══════════════════════════════════════════════════════════════ */

const excerpt = (text = '', max = 80) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length <= max ? flat : `${flat.slice(0, flat.lastIndexOf(' ', max))}…`;
};

/* ── A scaled-down, non-interactive shot of the real app ───────── */
function AppPreview({ posts, videos, creators, avatars }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line-strong bg-bg shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)]">
      {/* window chrome */}
      <div className="flex items-center gap-1.5 border-b border-line bg-panel px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-love/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-online/70" />
        <span className="ml-3 rounded bg-elevated px-2 py-0.5 text-[9.5px] text-subtle">koma.app</span>
      </div>

      <div className="flex h-[310px] text-[10px] sm:h-[360px]">
        {/* rail */}
        <div className="hidden w-[46px] shrink-0 flex-col items-center gap-2 bg-bg py-3 sm:flex">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-ember text-[11px] font-bold text-white">
            K
          </span>
          <span className="h-px w-5 bg-line" />
          <span className="h-8 w-8 rounded-full bg-elevated" />
          <span className="mt-auto h-8 w-8 rounded-full bg-elevated" />
        </div>

        {/* sidebar */}
        <div className="hidden w-[122px] shrink-0 flex-col bg-panel py-2.5 md:flex">
          <p className="px-3 pb-2 text-[10px] font-bold">Koma</p>
          <p className="px-3 pb-1 text-[8px] font-bold uppercase tracking-wider text-subtle">Feed</p>
          {['Everything', 'Stories', 'Videos'].map((l, i) => (
            <span
              key={l}
              className={`mx-1.5 flex items-center gap-1.5 rounded px-1.5 py-1 ${
                i === 0 ? 'bg-hover text-text' : 'text-muted'
              }`}
            >
              <span className="h-2 w-2 rounded-sm bg-subtle/60" />
              {l}
            </span>
          ))}
          <p className="px-3 pb-1 pt-3 text-[8px] font-bold uppercase tracking-wider text-subtle">People</p>
          {creators.slice(0, 4).map((c) => (
            <span key={c.id} className="mx-1.5 flex items-center gap-1.5 px-1.5 py-1 text-muted">
              <Avatar name={c.username} src={avatars[c.id]} size={14} />
              <span className="truncate">{c.username}</span>
            </span>
          ))}
        </div>

        {/* feed */}
        <div className="min-w-0 flex-1 overflow-hidden bg-bg">
          <div className="flex items-center gap-2 border-b border-line px-3 py-2">
            <span className="text-[10px] font-bold">Home</span>
            <span className="h-3 w-px bg-line-strong" />
            <span className="text-[9px] text-muted">Stories and video blogs, newest first</span>
          </div>
          <div className="space-y-1.5 p-2.5">
            {videos.slice(0, 1).map((v) => (
              <div key={v.id} className="rounded-xl border border-line bg-surface p-2">
                <div className="flex items-center gap-1.5">
                  <Avatar name={v.username} src={v.profile_pic_url} size={16} />
                  <span className="text-[9.5px] font-semibold">{v.username}</span>
                  <span className="text-[9px] text-subtle">· {timeAgo(v.created_at)}</span>
                </div>
                <p className="mt-1 truncate text-[10px] font-bold">{v.title}</p>
                <div className="mt-1.5 aspect-[16/7] overflow-hidden rounded bg-elevated">
                  <img
                    src={videoThumbnail(v.video_url, THUMB.small)}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="mt-1.5 flex gap-3 text-[9px] text-subtle">
                  <span className="flex items-center gap-1">
                    <Heart size={8} /> Like
                  </span>
                  <span>Comment</span>
                </div>
              </div>
            ))}
            {posts.slice(0, 2).map((p) => (
              <div key={p.id} className="rounded-xl border border-line bg-surface p-2">
                <div className="flex items-center gap-1.5">
                  <Avatar name={p.username} size={16} />
                  <span className="text-[9.5px] font-semibold">{p.username}</span>
                  <span className="text-[9px] text-subtle">· {timeAgo(p.created_at)}</span>
                </div>
                <p className="mt-1 truncate text-[10px] font-bold">{p.title}</p>
                <p className="mt-0.5 line-clamp-2 text-[9px] leading-relaxed text-muted">
                  {excerpt(p.content, 90)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* people panel */}
        <div className="hidden w-[96px] shrink-0 flex-col bg-panel py-2.5 lg:flex">
          <p className="px-2.5 pb-1.5 text-[8px] font-bold uppercase tracking-wider text-subtle">People</p>
          {creators.slice(0, 5).map((c) => (
            <span key={c.id} className="flex items-center gap-1.5 px-2.5 py-1 text-muted">
              <Avatar name={c.username} src={avatars[c.id]} size={14} />
              <span className="truncate">{c.username}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Page ─────────────────────────────────────────────────────── */
export default function Landing() {
  const { data: posts = [] } = usePosts();
  const { data: videos = [] } = useVideos();
  const creators = creatorsFrom(posts, videos);
  const avatars = avatarMap(videos);
  const totalViews = videos.reduce((n, v) => n + Number(v.views || 0), 0);

  const stats = [
    { icon: FileText, label: 'Stories', value: posts.length },
    { icon: Clapperboard, label: 'Videos', value: videos.length },
    { icon: Users, label: 'People', value: creators.length },
    { icon: Play, label: 'Views', value: totalViews },
  ];

  const features = [
    ['Write what you want', 'Two lines or two thousand words. Edit any time.'],
    ['Post video blogs', 'Drag a file in. It plays in a real player, not an embed.'],
    ['Likes and comments', 'On videos, threaded, and they land instantly.'],
    ['Follow people', 'Their posts, in the order they posted them. No algorithm.'],
  ];

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-40 border-b border-line bg-bg">
        <div className="mx-auto flex w-[min(1180px,100%)] items-center gap-6 px-5 py-3">
          <Link to="/" aria-label="Koma home">
            <Logo size={26} withWord />
          </Link>
          <nav className="ml-auto hidden items-center gap-6 text-[13.5px] font-semibold text-muted sm:flex">
            <Link to="/explore" className="hover:text-text">Stories</Link>
            <Link to="/videos" className="hover:text-text">Videos</Link>
            <Link to="/communities" className="hover:text-text">Communities</Link>
            <Link to="/about" className="hover:text-text">About</Link>
          </nav>
          <div className="ml-auto flex items-center gap-3 sm:ml-0">
            <Link to="/login" className="text-[13.5px] font-semibold text-muted hover:text-text">
              Log in
            </Link>
            <Link
              to="/signup"
              className="rounded-xl bg-ember px-4 py-2 text-[13.5px] font-bold text-white transition-colors hover:bg-ember-hi"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero: copy left, product right ── */}
      <section className="relative overflow-hidden bg-ember text-[#1a1310]">
        <div className="relative mx-auto grid w-[min(1180px,100%)] items-center gap-10 px-5 py-14 lg:grid-cols-[0.85fr_1.15fr] lg:py-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-[#1a1310] px-3 py-1 text-[12px] font-semibold text-[#ffe3d1]">
              <span className="h-1.5 w-1.5 rounded-full bg-online" />
              {posts.length + videos.length} posts so far
            </span>

            <h1 className="mt-5 text-[clamp(2rem,3.6vw,3.1rem)] font-extrabold leading-[1.06] tracking-[-0.025em]">
              Write it. Film it. Be read by people who chose to follow you.
            </h1>

            <p className="mt-4 max-w-[46ch] text-[16px] leading-relaxed text-[#1a1310]/85">
              Koma is for written stories and video blogs, side by side. Your followers see your
              posts in the order you made them. No algorithm deciding who gets to see you.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-[#1a1310] px-5 py-3 text-[14.5px] font-bold text-white transition-colors hover:bg-black"
              >
                Sign up with Google <ArrowRight size={16} />
              </Link>
              <Link
                to="/explore"
                className="rounded-xl border-2 border-[#1a1310] px-5 py-3 text-[14.5px] font-bold text-[#1a1310] transition-colors hover:bg-[#1a1310] hover:text-white"
              >
                Look around first
              </Link>
            </div>

            {creators.length > 0 && (
              <div className="mt-7 flex items-center gap-2.5">
                <div className="flex -space-x-2">
                  {creators.slice(0, 5).map((c) => (
                    <span key={c.id} className="rounded-full ring-2 ring-ember">
                      <Avatar name={c.username} src={avatars[c.id]} size={26} />
                    </span>
                  ))}
                </div>
                <p className="text-[13px] text-[#1a1310]/80">
                  {creators
                    .slice(0, 2)
                    .map((c) => c.username)
                    .join(', ')}
                  {creators.length > 2 && ` and ${creators.length - 2} more`} post here
                </p>
              </div>
            )}
          </div>

          <AppPreview posts={posts} videos={videos} creators={creators} avatars={avatars} />
        </div>
      </section>

      {/* ── Numbers ── */}
      <section className="border-b border-line">
        <div className="mx-auto grid w-[min(1180px,100%)] grid-cols-2 divide-x divide-line px-5 sm:grid-cols-4">
          {stats.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-3 px-4 py-6 first:pl-0">
              <Icon size={17} className="shrink-0 text-ember" />
              <div>
                <p className="font-display text-[22px] font-bold leading-none tabular-nums">
                  {compact(value)}
                </p>
                <p className="mt-1 text-[12px] text-subtle">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Why Koma ── */}
      <section className="bg-gold text-[#1a1310]">
        <div className="mx-auto w-[min(1180px,100%)] px-5 py-14">
          <h2 className="max-w-[24ch] text-[clamp(1.5rem,2.8vw,2.2rem)] font-extrabold leading-tight">
            Why another social app?
          </h2>
          <p className="mt-3 max-w-[60ch] text-[15.5px] leading-relaxed text-[#1a1310]/85">
            Most apps split writing and video into different places and then rank all of it for you.
            Koma keeps the two together and keeps it simple.
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              ['Writing and video together', 'A blog post and a vlog sit on the same profile and in the same feed. No second app for the other format.'],
              ['In order, not ranked', 'You see what the people you follow posted, newest first. Nothing is boosted or buried.'],
              ['Communities that stay small', 'Join a community, answer a couple of questions, and post where the people who care about the topic are.'],
            ].map(([title, body]) => (
              <div key={title} className="rounded-2xl bg-[#1a1310] p-5 text-[#f5ede6]">
                <p className="text-[16px] font-bold">{title}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-[#d8ccc1]">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Recent work, small and tight ── */}
      {(videos.length > 0 || posts.length > 0) && (
        <section className="border-b border-line">
          <div className="mx-auto w-[min(1180px,100%)] px-5 py-14">
            <div className="mb-6 flex items-baseline gap-3">
              <h2 className="text-[20px] font-bold">On Koma right now</h2>
              <Link to="/explore" className="ml-auto text-[13px] font-semibold text-ember hover:underline">
                See everything <ArrowRight size={13} className="inline" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {videos.slice(0, 4).map((v) => (
                <Link key={v.id} to={`/watch/${v.id}`} className="group block">
                  <span className="relative block aspect-video overflow-hidden rounded-xl border border-line bg-elevated">
                    <img
                      src={videoThumbnail(v.video_url, THUMB.card)}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {compact(v.views)} views
                    </span>
                  </span>
                  <p className="mt-2 truncate text-[14px] font-semibold group-hover:text-ember">{v.title}</p>
                  <p className="mt-0.5 text-[12px] text-subtle">{v.username}</p>
                </Link>
              ))}
            </div>

            {posts.length > 0 && (
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {posts.slice(0, 3).map((p) => (
                  <Link
                    key={p.id}
                    to="/explore"
                    className="group rounded-xl border border-line bg-surface p-4 transition-colors hover:border-line-strong"
                  >
                    <p className="truncate text-[14.5px] font-semibold group-hover:text-ember">{p.title}</p>
                    <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-muted">
                      {excerpt(p.content, 110)}
                    </p>
                    <p className="mt-3 text-[11.5px] text-subtle">
                      {p.username} · {timeAgo(p.created_at)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── Features ── */}
      <section className="border-b border-line">
        <div className="mx-auto w-[min(1180px,100%)] px-5 py-14">
          <h2 className="mb-6 text-[20px] font-bold">What you can do</h2>
          <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(([title, body]) => (
              <div key={title}>
                <p className="text-[15px] font-bold">{title}</p>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="border-b border-line">
        <div className="mx-auto flex w-[min(1180px,100%)] flex-wrap items-center gap-6 px-5 py-14">
          <div>
            <h2 className="text-[clamp(1.5rem,2.6vw,2rem)] font-bold leading-tight">
              Write your first post today.
            </h2>
            <p className="mt-2 text-[14.5px] text-muted">
              Google sign-in. No password, nothing to fill in.
            </p>
          </div>
          <Link
            to="/signup"
            className="ml-auto inline-flex items-center gap-2 rounded-xl bg-ember px-6 py-3.5 text-[15px] font-bold text-white transition-colors hover:bg-ember-hi"
          >
            Get started <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto grid w-[min(1180px,100%)] gap-8 px-5 py-10 text-[13.5px] sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo size={24} withWord />
            <p className="mt-3 max-w-[30ch] leading-relaxed text-muted">
              Stories and video blogs from people you follow, in the order they posted.
            </p>
          </div>
          <div>
            <p className="eyebrow mb-3">Explore</p>
            <ul className="space-y-2 text-muted">
              <li><Link to="/explore" className="hover:text-text">Stories</Link></li>
              <li><Link to="/videos" className="hover:text-text">Videos</Link></li>
              <li><Link to="/communities" className="hover:text-text">Communities</Link></li>
            </ul>
          </div>
          <div>
            <p className="eyebrow mb-3">Koma</p>
            <ul className="space-y-2 text-muted">
              <li><Link to="/about" className="hover:text-text">About</Link></li>
              <li><Link to="/terms-policies" className="hover:text-text">Terms and policies</Link></li>
              <li><a href="mailto:support@koma.app" className="hover:text-text">Support</a></li>
            </ul>
          </div>
          <div>
            <p className="eyebrow mb-3">Join</p>
            <ul className="space-y-2 text-muted">
              <li><Link to="/signup" className="hover:text-text">Sign up</Link></li>
              <li><Link to="/login" className="hover:text-text">Log in</Link></li>
            </ul>
          </div>
        </div>
        <p className="mx-auto w-[min(1180px,100%)] px-5 pb-8 text-[12px] text-subtle">
          © {new Date().getFullYear()} Koma
        </p>
      </footer>
    </div>
  );
}
