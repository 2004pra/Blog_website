import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { usePosts, useVideos } from '../api/queries.js';
import { THUMB, compact, timeAgo, videoStream, videoThumbnail } from '../lib/format.js';
import { Reveal } from '../components/ui/bits.jsx';
import Nav from '../components/landing/Nav.jsx';
import Ticker from '../components/landing/Ticker.jsx';
import Footer from '../components/landing/Footer.jsx';
import FigureStage from '../components/landing/FigureStage.jsx';
import HeroBackdrop from '../components/landing/HeroBackdrop.jsx';
import Manifesto from '../components/landing/Manifesto.jsx';
import Fuse from '../components/landing/Fuse.jsx';
import { Chapter } from '../components/landing/Chapter.jsx';
import LastPanel from '../components/landing/LastPanel.jsx';
import TryIt from '../components/landing/TryIt.jsx';
import EmberCursor from '../components/landing/EmberCursor.jsx';

/* ═══════════════════════════════════════════════════════════════
   Landing page. Built to DESIGN.md in the repo root.

   One story, told in an ember world. The hero lights the fire; the
   manifesto's words catch one by one; then a fuse runs down the page
   and a fireball burns along it, and each chapter (Create, Express,
   Connect: the three words of the heading, each with a drawing of its
   own, never one of the hero's) ignites
   as the flame reaches it. It ends on the reader's own empty panel.

   The only live content is proof, not decoration: the newest story,
   the newest video and the titles on the ticker.
   ═══════════════════════════════════════════════════════════════ */

const BODY = 'mt-6 max-w-[46ch] text-[1.0625rem] leading-[1.6] text-soft';

const PROMISES = ['Follow anyone in one tap', 'Newest first, always', 'Comments land instantly'];

/* The newest video in an ember frame; hovering plays it, muted. */
function VideoProof({ video }) {
  const player = useRef(null);
  return (
    <Link
      to={`/watch/${video.id}`}
      className="group mt-9 block"
      onMouseEnter={() => player.current?.play().catch(() => {})}
      onMouseLeave={() => player.current?.pause()}
    >
      <span className="relative block aspect-video overflow-hidden rounded-[0.25rem] bg-elevated ring-1 ring-accent/40 shadow-[0_0_50px_-0.75rem_rgba(255,107,53,0.55)] transition-shadow duration-300 group-hover:shadow-[0_0_70px_-0.5rem_rgba(255,107,53,0.75)]">
        <img
          src={videoThumbnail(video.video_url, THUMB.card)}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <video
          ref={player}
          src={videoStream(video.video_url)}
          muted
          loop
          playsInline
          preload="none"
          className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
        <span className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-[0.625rem] font-semibold uppercase tracking-[0.2em] text-accent transition-opacity duration-300 group-hover:opacity-0">
          <span className="hidden [@media(hover:hover)]:inline">Hover to play</span>
          <span className="[@media(hover:hover)]:hidden">Tap to watch</span>
        </span>
      </span>
      <p className="mt-4 truncate text-[0.9375rem] font-medium text-soft transition-colors group-hover:text-accent">
        {video.title}
      </p>
      <p className="mt-1 text-[0.8125rem] text-subtle">
        {video.username} · {compact(video.views)} views · <span className="pen-underline text-accent">Watch videos →</span>
      </p>
    </Link>
  );
}

export default function Landing() {
  const { data: posts = [] } = usePosts();
  const { data: videos = [] } = useVideos();

  const [topVideo] = videos;
  const [topStory] = posts;

  const tickerItems = [...videos, ...posts]
    .map((item) => item.title)
    .filter(Boolean)
    .slice(0, 14);

  return (
    <div className="serif-world min-h-dvh bg-[#16110e]">
      <EmberCursor />
      <Nav />

      {/* ── The front page ──────────────────────────────────────
          The words on the left, the drawings on the right standing on a
          polished floor that throws back a faint copy of them, and a
          thin strip along the foot of the screen. No panel, no border,
          no box. */}
      <section className="relative h-[100svh] min-h-[38.75rem] overflow-hidden bg-[#16110e]">
        {/* The warm light the figures stand in, from the upper middle */}
        <div className="accent-glow left-[38%] top-[-14rem] h-[46rem] w-[min(70rem,140%)] blur-2xl" />
        {/* The floor's own glow, low and wide beneath their feet */}
        <div className="accent-glow bottom-[10%] left-[30%] hidden h-40 w-[64%] opacity-70 blur-3xl lg:block" />

        {/* Two faint arcs behind the group, the way a stage has a cyclorama */}
        <div aria-hidden="true" className="pointer-events-none absolute right-[-8rem] top-[14%] hidden h-[44rem] w-[44rem] rounded-full border border-accent/25 lg:block" />
        <div aria-hidden="true" className="pointer-events-none absolute right-[18%] top-[30%] hidden h-[26rem] w-[26rem] rounded-full border border-accent/[0.16] lg:block" />

        {/* Comic panels, a giant コマ and speed lines, behind everything */}
        <HeroBackdrop />

        {/* On a wide screen the group takes the right of the page; below
            that it drops behind the words as a faint backdrop. */}
        <FigureStage className="pointer-events-none absolute inset-0 z-0 opacity-25 lg:pointer-events-auto lg:left-[30%] lg:opacity-100" />

        {/* The reflection fades into the dark rather than ending on a line */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-[22%] bg-gradient-to-b from-transparent to-[#16110e]" />

        <div className="pointer-events-none relative z-10 mx-auto flex h-full w-[min(82.5rem,100%)] items-center px-6 sm:px-10">
          <Reveal className="pointer-events-auto max-w-[32.5rem] pb-10">
            <p className="flex items-center gap-4 text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-accent">
              <span className="h-px w-10 bg-accent" />
              Stories that don’t have to end
            </p>

            <h1 className="mt-7 text-[clamp(3.25rem,6.6vw,6rem)] leading-[0.98] tracking-[-0.02em] text-[#f3e9df]">
              Start a story.
              <br />
              Let anyone
              <br />
              <span className="text-accent">continue it.</span>
            </h1>

            <p className="mt-7 max-w-[34ch] text-[1.0625rem] leading-[1.55] text-soft">
              Write a book, upload a comic, build one from pictures and GIFs. Keep it yours — or
              leave it open and watch it grow endings you never planned.
            </p>

            <Link
              to="/library"
              className="group mt-9 inline-flex h-12 items-center gap-2.5 rounded-full bg-accent px-7 text-[0.9375rem] font-medium text-on-accent shadow-[0_12px_40px_-0.75rem_var(--c-glow)] transition-colors duration-200 hover:bg-accent-hi"
            >
              Open the library
              <ArrowUpRight
                size={17}
                className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </Link>

            <nav className="mt-6 flex items-center gap-3 text-[0.75rem] tracking-[0.06em] text-subtle">
              <Link to="/library" className="transition-colors hover:text-accent">Library</Link>
              <span aria-hidden="true">·</span>
              <Link to="/videos" className="transition-colors hover:text-accent">Videos</Link>
              <span aria-hidden="true">·</span>
              <Link to="/communities" className="transition-colors hover:text-accent">Communities</Link>
            </nav>
          </Reveal>
        </div>

        {/* The strip along the foot of the screen */}
        <div className="absolute inset-x-0 bottom-6 z-10 mx-auto flex w-[min(82.5rem,100%)] items-center gap-6 px-6 text-[0.625rem] font-semibold uppercase tracking-[0.24em] text-subtle sm:px-10">
          <span className="shrink-0">01 — Meet the cast</span>
          <span className="h-px flex-1 bg-line" />
          <a href="#manifesto" className="hidden shrink-0 items-center gap-2 sm:flex transition-colors hover:text-accent">
            Scroll to explore <ArrowDown size={12} />
          </a>
        </div>
      </section>

      <Manifesto />

      <Ticker items={tickerItems} />

      {/* ── The chapters, joined by the burning fuse ─────────────── */}
      <Fuse className="mx-auto w-[min(73.75rem,100%)] pl-12 pr-5 sm:pl-20">
        <Chapter
          n="02"
          label="Create"
          file="pose-kneel"
          alt="Figure study, dropping to one knee and drawing a sword"
          side="right"
          title="Start a story."
        >
          <p className={BODY}>
            A book with a real cover and pages that turn. A comic or webtoon from pages you drew
            anywhere. Or panels built from pictures and GIFs — no drawing needed.
          </p>
          <TryIt />
          {topStory && (
            <Link to="/explore" className="group mt-10 block text-[0.8125rem] text-subtle">
              <span className="text-[0.625rem] font-semibold uppercase tracking-[0.24em] text-accent">
                Just posted
              </span>
              <span className="ml-3 text-soft transition-colors group-hover:text-accent">{topStory.title}</span>
              <span> by {topStory.username} · {timeAgo(topStory.created_at)} →</span>
            </Link>
          )}
        </Chapter>

        <Chapter
          n="03"
          label="Express"
          file="pose-city"
          alt="Two figures on a rooftop ledge, seen from below"
          side="left"
          title="Press record."
        >
          <p className={BODY}>
            Upload straight from your phone. It plays in full quality, with likes and comments.
          </p>
          {topVideo && <VideoProof video={topVideo} />}
        </Chapter>

        <Chapter
          n="04"
          label="Connect"
          file="pose-crew"
          alt="Three figures on a ledge, seen from below"
          side="right"
          title="Find your people."
        >
          <p className={BODY}>
            Leave a story open and anyone can continue it from any chapter. Every new path is a
            new ending — and you can read them all.
          </p>
          <ul className="mt-8 space-y-3 text-[0.9375rem] text-soft">
            {PROMISES.map((line) => (
              <li key={line} className="flex items-center gap-3">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent shadow-[0_0_8px_2px_rgba(255,107,53,0.6)]" />
                {line}
              </li>
            ))}
          </ul>
          <Link
            to="/communities"
            className="pen-underline mt-8 inline-block text-[0.875rem] font-medium text-accent"
          >
            Browse communities →
          </Link>
        </Chapter>

        <LastPanel />
      </Fuse>

      <Footer />
    </div>
  );
}
