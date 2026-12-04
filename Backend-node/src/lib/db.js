import { MongoClient, ObjectId } from 'mongodb';
import { bad } from './respond.js';

// A connection belongs to the request that opened it. Workers gives each
// request its own I/O context and refuses to let a later request reuse a socket
// from an earlier one — caching a client across requests makes them hang.
// So: one client per request, opened lazily, closed by index.js afterwards.
// That costs a TCP + TLS handshake (~300ms) on requests that touch the
// database, which is the documented trade-off for MongoDB on Workers.
export function dbProvider(env, state) {
  return () => {
    if (!state.dbPromise) {
      state.dbPromise = (async () => {
        const client = new MongoClient(env.MONGO_URI, {
          maxPoolSize: 1,
          serverSelectionTimeoutMS: 10000,
        });
        state.client = client; // so the caller can close it
        await client.connect();
        // Same database the Flask backend uses, so both read the same data.
        return client.db('blog_app');
      })();
    }
    return state.dbPromise;
  };
}

export function oid(id, label = 'id') {
  if (!ObjectId.isValid(id)) throw bad(`Invalid ${label}`);
  return new ObjectId(id);
}

export { ObjectId };

// Python's `str(datetime)` renders as "2026-04-12 10:22:33.123456". The frontend
// parses that exact shape, so Node must produce it too rather than ISO strings.
export function pyDate(value) {
  if (!value) return 'None';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const p = (n, width = 2) => String(n).padStart(width, '0');
  return (
    `${date.getUTCFullYear()}-${p(date.getUTCMonth() + 1)}-${p(date.getUTCDate())} ` +
    `${p(date.getUTCHours())}:${p(date.getUTCMinutes())}:${p(date.getUTCSeconds())}.` +
    `${p(date.getUTCMilliseconds(), 3)}000`
  );
}

// Build a { user_id: username } map for a set of ids, in one query.
export async function usernameMap(db, userIds) {
  const ids = [...new Set(userIds.filter(Boolean))];
  const valid = ids.filter((id) => ObjectId.isValid(id));
  if (!valid.length) return {};
  const users = await db
    .collection('users')
    .find({ _id: { $in: valid.map((id) => new ObjectId(id)) } })
    .project({ username: 1 })
    .toArray();
  const map = Object.fromEntries(ids.map((id) => [id, 'Unknown']));
  users.forEach((u) => {
    map[String(u._id)] = u.username || 'Unknown';
  });
  return map;
}

export async function profilePicMap(db, userIds) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return {};
  const profiles = await db
    .collection('profiles')
    .find({ user_id: { $in: ids } })
    .project({ user_id: 1, profile_pic_url: 1 })
    .toArray();
  return Object.fromEntries(profiles.map((p) => [p.user_id, p.profile_pic_url]));
}

// Likes and comments used to hang off `video_id`. They now carry
// `target_type` + `target_id` so posts can have them too, but old rows are
// still out there — so every read matches either shape.
export function targetFilter(type, id) {
  const byTarget = { target_type: type, target_id: String(id) };
  if (type !== 'video') return byTarget;
  return { $or: [byTarget, { video_id: String(id) }] };
}

// { target_id: count } for one target type, in a single aggregation.
export async function countsFor(db, collection, type, ids) {
  const list = [...new Set(ids.map(String).filter(Boolean))];
  if (!list.length) return {};
  const match =
    type === 'video'
      ? { $or: [{ target_type: type, target_id: { $in: list } }, { video_id: { $in: list } }] }
      : { target_type: type, target_id: { $in: list } };

  const rows = await db
    .collection(collection)
    .aggregate([
      { $match: match },
      { $group: { _id: { $ifNull: ['$target_id', '$video_id'] }, n: { $sum: 1 } } },
    ])
    .toArray();

  const out = Object.fromEntries(list.map((id) => [id, 0]));
  rows.forEach((r) => {
    if (r._id) out[String(r._id)] = r.n;
  });
  return out;
}

// Which of these targets the viewer has already liked.
export async function likedSet(db, userId, type, ids) {
  const list = [...new Set(ids.map(String).filter(Boolean))];
  if (!userId || !list.length) return new Set();
  const match =
    type === 'video'
      ? {
          user_id: userId,
          $or: [{ target_type: type, target_id: { $in: list } }, { video_id: { $in: list } }],
        }
      : { user_id: userId, target_type: type, target_id: { $in: list } };
  const rows = await db.collection('likes').find(match).project({ target_id: 1, video_id: 1 }).toArray();
  return new Set(rows.map((r) => String(r.target_id || r.video_id)));
}

// The communities a user belongs to, with the tags they earned in each, for
// the badge row on a profile. Two queries: their memberships, then the
// communities those point at — the tag labels live on the community, so a
// renamed tag updates everywhere at once and nothing has to be back-filled.
export async function communityBadges(db, userId) {
  if (!userId) return [];
  const rows = await db
    .collection('memberships')
    .find({ user_id: String(userId), role: { $ne: 'banned' } })
    .project({ community_id: 1, role: 1, tags: 1 })
    .toArray();

  const ids = [...new Set(rows.map((r) => r.community_id))].filter((id) => ObjectId.isValid(id));
  if (!ids.length) return [];

  const communities = await db
    .collection('communities')
    .find({ _id: { $in: ids.map((id) => new ObjectId(id)) } })
    .project({ slug: 1, name: 1, avatar_url: 1, tags: 1 })
    .toArray();

  const byId = Object.fromEntries(communities.map((c) => [String(c._id), c]));

  return rows
    .map((row) => {
      const community = byId[row.community_id];
      if (!community) return null; // community deleted out from under the row
      const labels = Object.fromEntries((community.tags || []).map((t) => [t.id, t.label]));
      return {
        id: row.community_id,
        slug: community.slug,
        name: community.name,
        avatar_url: community.avatar_url ?? null,
        role: row.role,
        tags: (row.tags || [])
          .filter((id) => labels[id])
          .map((id) => ({ id, label: labels[id] })),
      };
    })
    .filter(Boolean);
}

// Full profile row per user: picture and banner in one trip.
export async function profileMap(db, userIds) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return {};
  const profiles = await db
    .collection('profiles')
    .find({ user_id: { $in: ids } })
    .project({ user_id: 1, profile_pic_url: 1, banner_url: 1, bio: 1 })
    .toArray();
  return Object.fromEntries(profiles.map((p) => [p.user_id, p]));
}
