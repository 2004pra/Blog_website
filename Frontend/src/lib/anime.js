// Anime and manga lookups through AniList's public GraphQL API
// (graphql.anilist.co): free, no key, fast, called straight from the
// browser so it costs our Worker nothing. Series are still identified by
// their MyAnimeList id (AniList carries it as idMal), the id the API stores
// on posts. AniList allows ~30–90 requests a minute, so searches are
// debounced by the callers and answers cached by TanStack Query.
// (Jikan, the MyAnimeList mirror, was tried first but kept timing out.)

const ENDPOINT = 'https://graphql.anilist.co';

const FIELDS = `
  idMal
  title { english romaji }
  coverImage { large }
  episodes
  chapters
  status
  seasonYear
  startDate { year }
  averageScore
  description(asHtml: false)
`;

const clean = (html = '') =>
  html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/gi, (m) => ({ '&amp;': '&', '&quot;': '"', '&#039;': "'", '&lt;': '<', '&gt;': '>' })[m] || ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

// One shape for both kinds, the same one the API stores on posts.
function shape(type, m) {
  const english = m.title?.english;
  const romaji = m.title?.romaji;
  return {
    type,
    mal_id: m.idMal,
    title: english || romaji || 'Untitled',
    alt_title: english && romaji && english !== romaji ? romaji : '',
    image: m.coverImage?.large || null,
    total: type === 'anime' ? m.episodes ?? null : m.chapters ?? null,
    year: m.seasonYear || m.startDate?.year || null,
    status: (m.status || '').toLowerCase().replace(/_/g, ' '),
    synopsis: clean(m.description || ''),
    score: m.averageScore ? (m.averageScore / 10).toFixed(1) : null,
  };
}

async function query(q, variables) {
  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: q, variables }),
    });
  } catch {
    throw new Error('Couldn’t reach AniList.');
  }
  if (res.status === 429) throw new Error('AniList is busy. Try again in a moment.');
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.data) throw new Error('Couldn’t reach AniList.');
  return body.data;
}

export async function searchSeries(type, search) {
  const data = await query(
    `query ($search: String, $type: MediaType) {
      Page(perPage: 10) { media(search: $search, type: $type, isAdult: false, sort: SEARCH_MATCH) { ${FIELDS} } }
    }`,
    { search, type: type.toUpperCase() }
  );
  // Only series MyAnimeList knows, so every tag has the same kind of id.
  return (data.Page?.media || []).filter((m) => m.idMal).map((m) => shape(type, m)).slice(0, 8);
}

export async function getSeries(type, malId) {
  const data = await query(`query ($id: Int, $type: MediaType) { Media(idMal: $id, type: $type) { ${FIELDS} } }`, {
    id: Number(malId),
    type: type.toUpperCase(),
  });
  if (!data.Media) throw new Error('Series not found.');
  return shape(type, data.Media);
}

// Only what a post carries.
export const toTag = (s, n) => ({ type: s.type, mal_id: s.mal_id, title: s.title, image: s.image, ...(n ? { n } : {}) });

export const unitShort = (type) => (type === 'manga' ? 'Ch' : 'Ep');
export const unitLong = (type) => (type === 'manga' ? 'chapter' : 'episode');
export const seriesPath = (s) => `/series/${s.type}/${s.mal_id}`;
