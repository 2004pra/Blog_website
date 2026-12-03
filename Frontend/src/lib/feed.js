// Turns the separate posts and videos lists into one community feed,
// plus the derived lists used by the side panel (trending, creators).
import { timestamp } from './format.js';

export function buildFeed(posts = [], videos = []) {
  const items = [
    ...posts.map((post) => ({
      kind: 'post',
      id: `post-${post.id}`,
      at: timestamp(post.created_at),
      data: post,
    })),
    ...videos.map((video) => ({
      kind: 'video',
      id: `video-${video.id}`,
      at: timestamp(video.created_at),
      data: video,
    })),
  ];
  return items.sort((a, b) => b.at - a.at);
}

// Posts don't carry profile photos, but videos do — share them across the app
export function avatarMap(videos = [], me = null) {
  const map = {};
  videos.forEach((v) => {
    if (v.user_id && v.profile_pic_url) map[v.user_id] = v.profile_pic_url;
  });
  if (me?.id && me.profile_pic_url) map[me.id] = me.profile_pic_url;
  return map;
}

// People who have shared something, most active first
export function creatorsFrom(posts = [], videos = [], excludeId = null) {
  const byId = {};
  const add = (item, key) => {
    if (!item.user_id || item.user_id === excludeId) return;
    const entry = (byId[item.user_id] ||= {
      id: item.user_id,
      username: item.username || 'unknown',
      posts: 0,
      videos: 0,
      latestAt: 0,
      latestVideoId: null,
    });
    entry[key] += 1;
    const at = timestamp(item.created_at);
    if (at > entry.latestAt) entry.latestAt = at;
    if (key === 'videos' && !entry.latestVideoId) entry.latestVideoId = item.id;
  };
  posts.forEach((p) => add(p, 'posts'));
  videos.forEach((v) => add(v, 'videos'));
  return Object.values(byId).sort((a, b) => b.latestAt - a.latestAt);
}

// A mix of the most-watched videos and the newest stories
export function trendingFrom(posts = [], videos = []) {
  const topVideos = [...videos]
    .sort((a, b) => Number(b.views || 0) - Number(a.views || 0))
    .slice(0, 4)
    .map((v, i) => ({ kind: 'video', tag: i === 0 ? 'MOST VIEWED' : 'VIDEO', data: v }));
  const newestPosts = [...posts]
    .sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at))
    .slice(0, 2)
    .map((p) => ({ kind: 'post', tag: 'STORY', data: p }));
  return [...topVideos, ...newestPosts];
}

export function matchesQuery(text, query) {
  return String(text || '').toLowerCase().includes(query.trim().toLowerCase());
}
