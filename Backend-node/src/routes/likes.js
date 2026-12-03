import { oid } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { notFound } from '../lib/respond.js';

// POST /likes/likes/:videoId  — toggles
export async function toggleLike(request, env, { videoId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const video = await db.collection('videos').findOne({ _id: oid(videoId, 'video id') });
  if (!video) throw notFound('No video found');

  const likes = db.collection('likes');
  const existing = await likes.findOne({ video_id: videoId, user_id: userId });

  let liked;
  if (existing) {
    await likes.deleteOne({ _id: existing._id });
    liked = false;
  } else {
    await likes.insertOne({ user_id: userId, video_id: videoId, created_at: new Date() });
    liked = true;
  }

  const count = await likes.countDocuments({ video_id: videoId });
  return { message: liked ? 'video liked' : 'unliked', liked, likes: count };
}

// GET /likes/like_count/:videoId  (public)
export async function likeCount(request, env, { videoId }, getDb) {
  const db = await getDb();
  const likes = await db.collection('likes').countDocuments({ video_id: videoId });
  return { likes };
}

// GET /likes/status/:videoId
export async function likeStatus(request, env, { videoId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const found = await db.collection('likes').findOne({ user_id: userId, video_id: videoId });
  return { liked: Boolean(found) };
}
