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
