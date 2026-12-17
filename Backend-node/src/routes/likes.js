import { oid, targetFilter } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { bad, notFound, readJson } from '../lib/respond.js';
import { linkFor, notify, trim } from '../lib/notify.js';

const TYPES = { post: 'posts', video: 'videos', chapter: 'chapters' };

// Resolve ":targetType/:targetId" and prove the thing exists.
async function resolveTarget(db, type, id) {
  const collection = TYPES[type];
  if (!collection) throw bad('Unknown target type');
  const doc = await db.collection(collection).findOne({ _id: oid(id, `${type} id`) });
  if (!doc) throw notFound(`No ${type} found`);
  return doc;
}

// POST /likes/:targetType/:targetId  { liked? }
// With `liked` in the body it sets that state, so sending it twice is
// harmless and the client can safely retry a request that got lost on the
// way back. Without it, it toggles (older clients).
export async function toggleLikeOn(request, env, { targetType, targetId }, getDb) {
  const userId = await requireAuth(request, env);
  const { liked: wanted } = await readJson(request);
  const db = await getDb();
  const target = await resolveTarget(db, targetType, targetId);

  const likes = db.collection('likes');
  const filter = { user_id: userId, ...targetFilter(targetType, targetId) };
  const existing = await likes.findOne(filter);
  const want = typeof wanted === 'boolean' ? wanted : !existing;

  let liked;
  if (Boolean(existing) === want) {
    liked = want; // already in the asked-for state
  } else if (existing) {
    // Old rows may exist in both shapes, so clear every match, not just one.
    await likes.deleteMany(filter);
    liked = false;
  } else {
    const doc = {
      user_id: userId,
      target_type: targetType,
      target_id: String(targetId),
      created_at: new Date(),
    };
    // Videos keep the legacy field too, so older readers still see the like.
    if (targetType === 'video') doc.video_id = String(targetId);
    await likes.insertOne(doc);
    liked = true;

    // Only a new like notifies, and only while the last one is still unread —
    // otherwise unliking and re-liking rings the bell as fast as you can tap.
    await notify(
      db,
      {
        user_id: target.user_id,
        actor_id: userId,
        type: 'like',
        target_type: targetType,
        target_id: String(targetId),
        preview: trim(target.title, 80),
        link: linkFor(targetType, targetId),
      },
      { dedupeUnread: true }
    );
  }

  const count = await likes.countDocuments(targetFilter(targetType, targetId));
  return { message: liked ? 'liked' : 'unliked', liked, likes: count };
}

// GET /likes/count/:targetType/:targetId  (public)
export async function likeCountOn(request, env, { targetType, targetId }, getDb) {
  if (!TYPES[targetType]) throw bad('Unknown target type');
  const db = await getDb();
  const likes = await db.collection('likes').countDocuments(targetFilter(targetType, targetId));
  return { likes };
}

// GET /likes/state/:targetType/:targetId
export async function likeStatusOn(request, env, { targetType, targetId }, getDb) {
  const userId = await requireAuth(request, env);
  if (!TYPES[targetType]) throw bad('Unknown target type');
  const db = await getDb();
  const found = await db
    .collection('likes')
    .findOne({ user_id: userId, ...targetFilter(targetType, targetId) });
  return { liked: Boolean(found) };
}

// ── Legacy video-only routes, kept so existing clients keep working ──
export const toggleLike = (request, env, { videoId }, getDb) =>
  toggleLikeOn(request, env, { targetType: 'video', targetId: videoId }, getDb);

export const likeCount = (request, env, { videoId }, getDb) =>
  likeCountOn(request, env, { targetType: 'video', targetId: videoId }, getDb);

export const likeStatus = (request, env, { videoId }, getDb) =>
  likeStatusOn(request, env, { targetType: 'video', targetId: videoId }, getDb);
