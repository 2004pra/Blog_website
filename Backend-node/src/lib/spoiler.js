// Spoiler tags: a post or video can say which episode (anime) or chapter
// (manga) it talks about. Series are picked in the browser from AniList and
// identified by their MyAnimeList id.
//
//   { type: 'anime' | 'manga', mal_id, title, image, n }
//
// n is the episode or chapter number. Anything malformed is dropped rather
// than rejected, so a bad tag never blocks a post.

const IMAGE = /^https:\/\/(cdn\.myanimelist\.net|s4\.anilist\.co)\//;

export function cleanSeries(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = raw.type === 'manga' ? 'manga' : raw.type === 'anime' ? 'anime' : null;
  const malId = Number(raw.mal_id);
  const title = String(raw.title || '').trim().slice(0, 140);
  if (!type || !Number.isInteger(malId) || malId <= 0 || !title) return null;
  const image = typeof raw.image === 'string' && IMAGE.test(raw.image) ? raw.image.slice(0, 300) : null;
  return { type, mal_id: malId, title, image };
}

export function cleanSpoiler(raw) {
  const series = cleanSeries(raw);
  if (!series) return null;
  const n = Number(raw.n);
  if (!Number.isInteger(n) || n < 1 || n > 10000) return null;
  return { ...series, n };
}
