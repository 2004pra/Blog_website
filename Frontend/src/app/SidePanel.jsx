import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, Eye, FileText, Play, Search } from 'lucide-react';
import { usePosts, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import { avatarMap, creatorsFrom, trendingFrom } from '../lib/feed.js';
import { THUMB, compact, videoThumbnail } from '../lib/format.js';
import Avatar from '../components/ui/Avatar.jsx';
import { Tag } from '../components/ui/bits.jsx';

// "Trending" column between the rail and the page (wide screens). Collapsible.
export default function SidePanel({ collapsed, onToggle }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const { data: posts = [], isLoading: postsLoading } = usePosts();
  const { data: videos = [], isLoading: videosLoading } = useVideos();
  const loading = postsLoading || videosLoading;

  const trending = trendingFrom(posts, videos);
  const creators = creatorsFrom(posts, videos, user?.id).slice(0, 4);
  const avatars = avatarMap(videos, user);

  const submitSearch = (e) => {
    e.preventDefault();
    navigate(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : '/search');
  };

  return (
    <AnimatePresence initial={false}>
      {!collapsed && (
        <motion.aside
          key="panel"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 320, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 32 }}
          className="sticky top-0 z-20 hidden h-dvh shrink-0 overflow-hidden border-r border-line bg-panel/60 backdrop-blur-xl xl:block"
        >
          <div className="flex h-full w-[320px] flex-col" data-lenis-prevent>
            <div className="flex items-center justify-between px-6 pb-4 pt-6">
              <h2 className="text-2xl font-semibold">Trending</h2>
              <button
                type="button"
                onClick={onToggle}
                aria-label="Collapse trending panel"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong text-muted transition-colors hover:bg-hover hover:text-text"
              >
                <ChevronLeft size={17} />
              </button>
            </div>

            <form onSubmit={submitSearch} className="px-6">
              <label className="flex h-11 items-center gap-2.5 rounded-xl border border-line bg-elevated/70 px-3.5 text-muted transition-colors focus-within:border-brand/60 focus-within:bg-elevated">
                <Search size={17} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Koma"
                  className="w-full bg-transparent text-sm text-text placeholder:text-subtle focus:outline-none"
                  aria-label="Search Koma"
                />
              </label>
            </form>

            <div className="mt-4 flex-1 overflow-y-auto px-3 pb-6">
              {loading
                ? [0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex gap-3 px-3 py-3">
                      <div className="skeleton h-16 w-16 shrink-0 rounded-xl" />
                      <div className="flex-1 space-y-2 pt-1">
                        <div className="skeleton h-3 w-16" />
                        <div className="skeleton h-3.5 w-3/4" />
                        <div className="skeleton h-3 w-1/3" />
                      </div>
                    </div>
                  ))
                : trending.map(({ kind, tag, data }, i) => (
                    <motion.div
                      key={`${kind}-${data.id}`}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                    >
                      <Link
                        to={kind === 'video' ? `/watch/${data.id}` : `/search?q=${encodeURIComponent(data.title)}`}
                        className="group flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-hover/70"
                      >
                        {kind === 'video' ? (
                          <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-elevated">
                            <img
                              src={videoThumbnail(data.video_url, THUMB.small)}
                              alt=""
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover:opacity-100">
                              <Play size={16} fill="white" className="text-white" />
                            </span>
                          </span>
                        ) : (
                          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet/30 to-love/10 text-[#d8c6ff]">
                            <FileText size={22} />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <Tag>{tag}</Tag>
                          <span className="mt-1 block truncate font-display text-[15px] font-medium">
                            {data.title}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-subtle">
                            {kind === 'video' ? (
                              <>
                                <Eye size={12} /> {compact(data.views)} views · {data.username}
                              </>
                            ) : (
                              <>by {data.username}</>
                            )}
                          </span>
                        </span>
                      </Link>
                    </motion.div>
                  ))}

              {creators.length > 0 && (
                <div className="mt-5 border-t border-line px-3 pt-5">
                  <h3 className="mb-3 text-sm font-semibold text-soft">Creators to follow</h3>
                  <ul className="space-y-1">
                    {creators.map((c) => (
                      <li key={c.id}>
                        <Link
                          to={user ? `/users/${c.id}` : '/login'}
                          className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-hover/70"
                        >
                          <Avatar name={c.username} src={avatars[c.id]} size={36} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{c.username}</span>
                            <span className="block text-xs text-subtle">
                              {[c.posts && `${c.posts} stories`, c.videos && `${c.videos} videos`]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </span>
                          <span className="rounded-full border border-line-strong px-3 py-1 text-xs font-semibold">
                            View
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <footer className="mt-6 flex flex-wrap gap-x-4 gap-y-1 px-3 text-xs text-subtle">
                <Link to="/about" className="hover:text-text">About</Link>
                <Link to="/terms-policies" className="hover:text-text">Terms</Link>
                <a href="mailto:support@koma.app" className="hover:text-text">Support</a>
                <span>© {new Date().getFullYear()} Koma</span>
              </footer>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
