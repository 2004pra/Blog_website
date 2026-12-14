import { Link } from 'react-router-dom';
import { ArrowRight, Eye, Play } from 'lucide-react';
import { THUMB, compact, videoThumbnail } from '../../lib/format.js';
import { SafeTitle, SpoilerCover } from '../spoiler/SpoilerGate.jsx';

/* Videos in the feed: a strip of upright reels you swipe sideways.
   Each one opens the reels view at that video. */
export default function ReelShelf({ videos }) {
  if (!videos.length) return null;
  return (
    <section className="my-8">
      <div className="mb-3 flex items-center gap-4">
        <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-accent">Reels</span>
        <span className="h-px flex-1 bg-line" />
        <Link to="/videos" className="flex items-center gap-1 text-[0.8125rem] font-semibold text-muted transition-colors hover:text-accent">
          Watch all <ArrowRight size={14} />
        </Link>
      </div>
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:thin] sm:-mx-0 sm:px-0">
        {videos.map((v, i) => (
          <Link
            key={v.id}
            to={`/videos?v=${v.id}`}
            className="group relative aspect-[9/16] rounded-xl w-[9.375rem] shrink-0 snap-start overflow-hidden bg-elevated sm:w-[10.75rem]"
          >
            <SpoilerCover item={v}>
              <img
                src={videoThumbnail(v.video_url, THUMB.small)}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </SpoilerCover>
            <span className="absolute left-2 top-2 rounded-sm bg-black/60 px-1.5 py-0.5 text-[0.5625rem] font-semibold tracking-[0.2em] text-accent">
              #{String(i + 1).padStart(2, '0')}
            </span>
            <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-on-accent">
                <Play size={18} fill="currentColor" />
              </span>
            </span>
            <span className="absolute inset-x-0 bottom-0 bg-black/60 px-2.5 py-2 text-white">
              <span className="line-clamp-2 text-[0.8125rem] font-semibold leading-snug"><SafeTitle item={v} /></span>
              <span className="mt-1 flex items-center gap-1 text-[0.6875rem] text-white/70">
                <Eye size={11} /> {compact(v.views)} · {v.username}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
