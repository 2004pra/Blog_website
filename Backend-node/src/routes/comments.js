import { oid, profilePicMap, pyDate, targetFilter, usernameMap } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { bad, forbidden, notFound, readJson } from '../lib/respond.js';
import { linkFor, notify, trim } from '../lib/notify.js';

const TYPES = { post: 'posts', video: 'videos', chapter: 'chapters' };
const MAX_LENGTH = 300;

async function resolveTarget(db, type, id) {
  const collection = TYPES[type];
  if (!collection) throw bad('Unknown target type');
  const doc = await db.collection(collection).findOne({ _id: oid(id, `${type} id`) });
  if (!doc) throw notFound(`No ${type} found`);
  return doc;
}

// GET /comments/:targetType/:targetId
export async function listCommentsOn(request, env, { targetType, targetId }, getDb) {
  await requireAuth(request, env);
  if (!TYPES[targetType]) throw bad('Unknown target type');

  const db = await getDb();
  const comments = await db
    .collection('comments')
    .find(targetFilter(targetType, targetId))
    .sort({ created_at: -1 })
    .toArray();

  if (!comments.length) return [];

  const ids = comments.map((c) => c.user_id);
  const [names, pics] = await Promise.all([usernameMap(db, ids), profilePicMap(db, ids)]);

  return comments.map((comment) => ({
    id: String(comment._id),
    comment: comment.comment || '',
    user_id: comment.user_id,
    username: names[comment.user_id] || 'Unknown',
    profile_pic_url: pics[comment.user_id] ?? null,
    target_type: comment.target_type || 'video',
    target_id: String(comment.target_id || comment.video_id || ''),
    video_id: comment.video_id,
    created_at: pyDate(comment.created_at),
  }));
}

// POST /comments/:targetType/:targetId  { comment }
export async function addCommentOn(request, env, { targetType, targetId }, getDb) {
  const userId = await requireAuth(request, env);
  const { comment } = await readJson(request);
  const text = String(comment || '').trim();
  if (!text) throw bad('comment is empty');

  const db = await getDb();
  const target = await resolveTarget(db, targetType, targetId);

  const doc = {
    comment: text.slice(0, MAX_LENGTH),
    user_id: userId,
    target_type: targetType,
    target_id: String(targetId),
    created_at: new Date(),
  };
  if (targetType === 'video') doc.video_id = String(targetId);

  const result = await db.collection('comments').insertOne(doc);

  // The comment itself is the preview; what it is on is the context.
  await notify(db, {
    user_id: target.user_id,
    actor_id: userId,
    type: 'comment',
    target_type: targetType,
    target_id: String(targetId),
    preview: trim(doc.comment, 100),
    context: trim(target.title, 60),
    link: linkFor(targetType, targetId),
  });

  return { message: 'comment added', id: String(result.insertedId) };
}

// DELETE /comments/:commentId  — author only
export async function deleteComment(request, env, { commentId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const comment = await db.collection('comments').findOne({ _id: oid(commentId, 'comment id') });
  if (!comment) throw notFound('Comment not found');
  if (comment.user_id !== userId) throw forbidden();

  await db.collection('comments').deleteOne({ _id: comment._id });
  return { message: 'comment deleted' };
}
