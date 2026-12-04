import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Eye, Play, TrendingUp } from 'lucide-react';
import { usePosts, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import { avatarMap, creatorsFrom } from '../lib/feed.js';
import { THUMB, compact, timeAgo, timestamp, videoThumbnail } from '../lib/format.js';
import Avatar from '../components/ui/Avatar.jsx';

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

// One group of people, with a header count. Declared outside the panel so
// it keeps its identity across renders.
function Group({ label, people, avatars, isAuthed, describe }) {
  if (!people.length) return null;
  return (
    <div className="mb-4">
      <h3 className="mb-1 px-2 text-[12px] font-bold uppercase tracking-[0.04em] text-subtle">
        {label} — {people.length}
      </h3>
      {people.map((c) => (
        <Link
          key={c.id}
          to={isAuthed ? `/users/${c.id}` : '/login'}
          title={describe(c.id)}
          className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-hover"
        >
          <Avatar name={c.username} src={avatars[c.id]} size={32} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-muted group-hover:text-soft">
            {c.username}
          </span>
        </Link>
      ))}
    </div>
  );
}

// Right column: who is posting, what is most watched, what words keep
// coming up. Koma has no presence service, so nobody is marked "online" —
// the groups are by recent activity, which is something we actually know.
export default function SidePanel({ collapsed, onToggle }) {
  const { user, isAuthed } = useAuth();
  const { data: posts = [], isLoading: lp } = usePosts({ feed: true });
  const { data: videos = [], isLoading: lv } = useVideos({ feed: true });
  const loading = lp || lv;

  const creators = creatorsFrom(posts, videos, user?.id);
  const avatars = avatarMap(videos, user);
  const tags = tagsFrom(posts, videos);
  const top = [...videos].sort((a, b) => Number(b.views || 0) - Number(a.views || 0))[0];

  // Split by recent activity, measured against the newest thing on Koma
  // rather than the wall clock — no impure Date.now during render, and the
  // grouping still means something on a quiet week.
  const newest = creators.reduce((max, c) => Math.max(max, c.latestAt), 0);
  const cutoff = newest - 7 * 24 * 60 * 60 * 1000;
  const active = creators.filter((c) => c.latestAt >= cutoff);
  const quiet = creators.filter((c) => c.latestAt < cutoff);

  const latestOf = (id) => {
    const mine = [...posts, ...videos].filter((x) => x.user_id === id);
    mine.sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at));
    const last = mine[0];
    if (!last) return '';
    return `${'video_url' in last ? 'Posted a video' : 'Wrote a story'} · ${timeAgo(last.created_at)}`;
  };

  const groupProps = { avatars, isAuthed, describe: latestOf };

  return (
    <AnimatePresence initial={false}>
      {!collapsed && (
        <motion.aside
          key="panel"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 240, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 34 }}
          className="sticky top-[52px] z-20 hidden h-[calc(100dvh-52px)] shrink-0 overflow-hidden bg-panel xl:block"
        >
          <div className="flex h-full w-[240px] flex-col">
            <div className="flex h-[44px] shrink-0 items-center gap-2 px-3">
              <h2 className="text-[13px] font-bold uppercase tracking-[0.04em] text-subtle">People</h2>
              <button
                type="button"
                onClick={onToggle}
                aria-label="Hide people"
                className="ml-auto flex h-7 w-7 items-center justify-center rounded-md text-subtle transition-colors hover:bg-hover hover:text-text"
              >
                <ChevronRight size={17} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-5" data-lenis-prevent>
              {loading ? (
                <div className="space-y-2 px-2 pt-2">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="flex items-center gap-2.5">
                      <div className="skeleton h-8 w-8 rounded-full" />
                      <div className="skeleton h-3 w-24" />
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <Group label="Posted this week" people={active} {...groupProps} />
                  <Group label="Quiet lately" people={quiet} {...groupProps} />
                </>
              )}

              {/* Most watched — a YouTube-ish feature card */}
              {top && (
                <div className="mt-2 px-2">
                  <h3 className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-subtle">
                    Most watched
                  </h3>
                  <Link to={`/watch/${top.id}`} className="group block">
                    <span className="relative block aspect-video overflow-hidden rounded-xl bg-elevated">
                      <img
                        src={videoThumbnail(top.video_url, THUMB.small)}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-ink/50 opacity-0 transition-opacity group-hover:opacity-100">
                        <Play size={22} fill="#fff" color="#fff" />
                      </span>
                    </span>
                    <span className="mt-1.5 block line-clamp-2 text-[13.5px] font-semibold leading-snug text-soft group-hover:text-text">
                      {top.title}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-[12px] text-subtle">
                      <Eye size={11} /> {compact(top.views)} views · {top.username}
                    </span>
                  </Link>
                </div>
              )}

              {/* Trending words — Reddit's sidebar tag cloud */}
              {tags.length > 0 && (
                <div className="mt-5 px-2">
                  <h3 className="mb-2 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-subtle">
                    <TrendingUp size={13} /> Trending
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((t) => (
                      <Link
                        key={t}
                        to={`/search?q=${encodeURIComponent(t)}`}
                        className="rounded-full bg-elevated px-2.5 py-1 text-[12.5px] font-medium text-muted transition-colors hover:bg-ember hover:text-white"
                      >
                        #{t}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
