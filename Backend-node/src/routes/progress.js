// How far someone is in a series: "up to episode 12 of Jujutsu Kaisen".
// It decides which spoiler-tagged posts show unblurred, and it is the
// shelf on profiles ("watching", "reading", "done", "planned").
//
//   progress  user_id, type, mal_id, title, image, n, status, updated_at
//
// One row per person per series. Reads are one query, no joins.

import { requireAuth } from '../lib/auth.js';
import { bad, readJson } from '../lib/respond.js';
import { cleanSeries } from '../lib/spoiler.js';

const STATUSES = new Set(['current', 'done', 'planned', 'dropped']);
const MAX_ROWS = 200;

const shape = (row) => ({
  type: row.type,
  mal_id: row.mal_id,
  title: row.title,
  image: row.image ?? null,
  n: Number(row.n || 0),
  status: STATUSES.has(row.status) ? row.status : 'current',
  updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : null,
});

async function listFor(db, userId) {
  const rows = await db.collection('progress').find({ user_id: userId }).sort({ updated_at: -1 }).limit(MAX_ROWS).toArray();
  return rows.map(shape);
}

// GET /progress — mine
export async function myProgress(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  return { progress: await listFor(await getDb(), userId) };
}

// GET /users/:userId/progress — someone's shelf
export async function userProgress(request, env, { userId }, getDb) {
  return { progress: await listFor(await getDb(), String(userId)) };
}

// PUT /progress  { type, mal_id, title, image, n, status }
// Saves where you are. `n` only moves when given; status defaults to current.
export async function saveProgress(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const body = await readJson(request);
  const series = cleanSeries(body);
  if (!series) throw bad('Which series?');

  const set = { ...series, user_id: userId, updated_at: new Date() };
  // A save without a cover (status change, say) keeps the one we have.
  if (!set.image) delete set.image;
  if (body.n !== undefined) {
    const n = Number(body.n);
    if (!Number.isInteger(n) || n < 0 || n > 10000) throw bad('That number doesn’t look right');
    set.n = n;
  }
  if (body.status !== undefined) {
    if (!STATUSES.has(body.status)) throw bad('Unknown status');
    set.status = body.status;
  }

  const db = await getDb();
  const result = await db
    .collection('progress')
    .findOneAndUpdate(
      { user_id: userId, type: series.type, mal_id: series.mal_id },
      { $set: set, $setOnInsert: { ...(set.n === undefined && { n: 0 }), ...(set.status === undefined && { status: 'current' }) } },
      { upsert: true, returnDocument: 'after' }
    );
  return { progress: shape(result) };
}

// DELETE /progress/:type/:malId
export async function removeProgress(request, env, { type, malId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  await db.collection('progress').deleteOne({ user_id: userId, type, mal_id: Number(malId) });
  return { message: 'Removed' };
}
