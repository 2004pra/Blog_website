import Connections from './Connections.jsx';
import { Link } from 'react-router-dom';
import { Eye, Play, TrendingUp } from 'lucide-react';
import { usePosts, useVideos } from '../api/queries.js';
import { THUMB, compact, videoThumbnail } from '../lib/format.js';
import Avatar from '../components/ui/Avatar.jsx';
import { SafeTitle, SpoilerCover } from '../components/spoiler/SpoilerGate.jsx';

const STOP = new Set(
  'the and for with this that from your have just what when about into been were they them their there here then than more some only very over after before also because which while would could should being other these those video story vlog first today'.split(
    ' '
  )
);

// Hashtags people actually wrote, topped up with the most-used title words
function tagsFrom(posts, videos) {
  const counts = {};
  const bump = (w, n = 1) => (counts[w] = (counts[w] || 0) + n);
  for (const item of [...posts, ...videos]) {
    const text = `${item.title || ''} ${item.content || ''}`.toLowerCase();
    for (const m of text.matchAll(/#([a-z0-9_]{2,20})/g)) bump(m[1], 5);
    for (const w of (item.title || '').toLowerCase().match(/[a-z]{4,14}/g) || []) if (!STOP.has(w)) bump(w);
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([w]) => w);
}

// Right column: who is posting, what is most watched, what words keep
// coming up. Koma has no presence service, so nobody is marked "online" —
// the groups are by recent activity, which is something we actually know.
export default function SidePanel() {
  const { data: posts = [] } = usePosts();
  const { data: videos = [] } = useVideos();

  const tags = tagsFrom(posts, videos);
  const top = [...videos].sort((a, b) => Number(b.views || 0) - Number(a.views || 0))[0];

  const heading = 'mb-3 flex items-center gap-3 text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-subtle';

  return (
    <aside className="sticky top-0 z-20 hidden h-dvh w-[19rem] shrink-0 border-l border-line bg-bg xl:block">
      <div className="h-full overflow-y-auto px-5 pb-8 pt-7" data-lenis-prevent>
        <h2 className={heading}>
          Your people <span className="h-px flex-1 bg-line" />
        </h2>
        <Connections />

        {/* The most watched reel, upright like the reels themselves */}
        {top && (
          <section className="mt-8">
            <h3 className={heading}>
              Most watched <span className="h-px flex-1 bg-line" />
            </h3>
            <Link to={`/videos?v=${top.id}`} className="group flex gap-3.5">
              <span className="relative block aspect-[9/16] rounded-lg w-[5.75rem] shrink-0 overflow-hidden bg-elevated">
                <SpoilerCover item={top}>
                  <img
                    src={videoThumbnail(top.video_url, THUMB.small)}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </SpoilerCover>
                <span className="absolute inset-0 flex items-center justify-center bg-ink/50 opacity-0 transition-opacity group-hover:opacity-100">
                  <Play size={22} fill="#fff" color="#fff" />
                </span>
              </span>
              <span className="min-w-0 pt-1">
                <span className="block font-display text-[1.0625rem] leading-tight text-text group-hover:text-accent"><SafeTitle item={top} /></span>
                <span className="mt-2 flex items-center gap-1.5 text-[0.8438rem] text-muted">
                  <Eye size={14} /> {compact(top.views)} views
                </span>
                <span className="mt-0.5 block text-[0.8438rem] text-subtle">{top.username}</span>
              </span>
            </Link>
          </section>
        )}

        {/* What people keep writing about, ranked */}
        {tags.length > 0 && (
          <section className="mt-8">
            <h3 className={heading}>
              <TrendingUp size={14} /> On everyone’s pages <span className="h-px flex-1 bg-line" />
            </h3>
            <ol className="space-y-0.5">
              {tags.slice(0, 6).map((t, i) => (
                <li key={t}>
                  <Link
                    to={`/search?q=${encodeURIComponent(t)}`}
                    className="group flex items-baseline gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-hover/60"
                  >
                    <span className="w-6 text-[0.6875rem] font-semibold tabular-nums tracking-[0.15em] text-accent">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="font-display text-[1.0625rem] font-medium leading-none text-soft group-hover:text-text">#{t}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </aside>
  );
}
