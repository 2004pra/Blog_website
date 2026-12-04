import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { Search as SearchIcon, X } from 'lucide-react';
import { usePosts, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import { avatarMap, creatorsFrom, matchesQuery } from '../lib/feed.js';
import PageHeader from '../app/PageHeader.jsx';
import PostItem from '../components/feed/PostItem.jsx';
import VideoCard from '../components/video/VideoCard.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import { EmptyState, Page } from '../components/ui/bits.jsx';

export default function Search() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const { user } = useAuth();
  const { data: posts = [] } = usePosts({ feed: true });
  const { data: videos = [] } = useVideos({ feed: true });
  const avatars = useMemo(() => avatarMap(videos, user), [videos, user]);

  const results = useMemo(() => {
    const q = query.trim();
    const people = creatorsFrom(posts, videos).filter((c) => !q || matchesQuery(c.username, q));
    if (!q) return { people: people.slice(0, 12), videos: [], posts: [] };
    return {
      people,
      videos: videos.filter((v) => matchesQuery(`${v.title} ${v.description} ${v.username}`, q)),
      posts: posts.filter((p) => matchesQuery(`${p.title} ${p.content} ${p.username}`, q)),
    };
  }, [query, posts, videos]);

  const setQuery = (value) => setParams(value ? { q: value } : {}, { replace: true });
  const nothing = query && !results.people.length && !results.videos.length && !results.posts.length;

  return (
    <Page>
      <PageHeader title="Search" />

      <label className="mb-8 flex h-14 items-center gap-3 rounded-md border border-line-strong bg-surface px-5 text-muted transition-colors focus-within:border-ember/60 focus-within:shadow-[0_0_0_4px_rgba(59,140,255,0.08)]">
        <SearchIcon size={20} />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search stories, videos and people"
          className="w-full bg-transparent text-[16px] text-text placeholder:text-subtle focus:outline-none"
          aria-label="Search"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="rounded-full p-1 hover:bg-hover hover:text-text">
            <X size={18} />
          </button>
        )}
      </label>

      {nothing ? (
        <EmptyState icon={SearchIcon} title="No results" body={`Nothing on Koma matches “${query}” yet.`} />
      ) : (
        <div className="space-y-10">
          {results.people.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">{query ? 'People' : 'Creators on Koma'}</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {results.people.map((c, i) => (
                  <motion.div
                    key={c.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                  >
                    <Link
                      to={user ? (c.id === user.id ? '/profile' : `/users/${c.id}`) : '/login'}
                      className="flex flex-col items-center rounded-xl border border-line bg-surface p-5 text-center transition-all hover:-translate-y-1 hover:border-line-strong"
                    >
                      <Avatar name={c.username} src={avatars[c.id]} size={64} />
                      <span className="mt-3 w-full truncate font-semibold">{c.username}</span>
                      <span className="text-xs text-subtle">
                        {c.posts} stories · {c.videos} videos
                      </span>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </section>
          )}

          {results.videos.length > 0 && (
            <section>
              <h2 className="mb-4 text-lg font-semibold">Videos</h2>
              <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2">
                {results.videos.map((v, i) => (
                  <VideoCard key={v.id} video={v} index={i} />
                ))}
              </div>
            </section>
          )}

          {results.posts.length > 0 && (
            <section>
              <h2 className="mb-1 text-lg font-semibold">Stories</h2>
              {results.posts.map((p, i) => (
                <PostItem key={p.id} post={p} avatar={avatars[p.user_id]} index={i} />
              ))}
            </section>
          )}
        </div>
      )}
    </Page>
  );
}
