import { cleanSpoiler } from '../lib/spoiler.js';
import { countsFor, likedSet, oid, profilePicMap, pyDate, usernameMap } from '../lib/db.js';
import { optionalAuth, requireAuth } from '../lib/auth.js';
import { bad, forbidden, notFound, readJson } from '../lib/respond.js';
import { assertCanPost, notifyCommunityPost } from './communities.js';
import { linkFor, notify, trim } from '../lib/notify.js';

// GET /api/videos/  (public; richer when signed in)
// Carries real like/comment counts and the viewer's own like, so the feed
// does not need three more requests per video — every request here opens a
// database connection, which is what eats the Workers CPU budget.
export async function listVideos(request, env, _params, getDb) {
  const viewerId = await optionalAuth(request, env);
  const db = await getDb();
  const videos = await db.collection('videos').find().sort({ created_at: -1 }).toArray();
  const ids = videos.map((v) => v.user_id);
  const videoIds = videos.map((v) => String(v._id));
  const [names, pics, likes, comments, liked] = await Promise.all([
    usernameMap(db, ids),
    profilePicMap(db, ids),
    countsFor(db, 'likes', 'video', videoIds),
    countsFor(db, 'comments', 'video', videoIds),
    likedSet(db, viewerId, 'video', videoIds),
  ]);

  return videos.map((video) => ({
    id: String(video._id),
    title: video.title,
    description: video.description,
    video_url: video.video_url,
    spoiler: cleanSpoiler(video.spoiler),
    user_id: video.user_id,
    username: names[video.user_id] || 'Unknown',
    profile_pic_url: pics[video.user_id] ?? null,
    community_id: video.community_id ?? null,
    created_at: pyDate(video.created_at),
    likes: likes[String(video._id)] || 0,
    comments: comments[String(video._id)] || 0,
    liked: liked.has(String(video._id)),
    views: Number(video.views || 0),
  }));
}

// POST /api/videos/Upload_video
export async function createVideo(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const {
    title,
    description,
    video_url: videoUrl,
    community_id: communityId,
    spoiler,
  } = await readJson(request);
  if (!videoUrl) throw bad('No video uploaded from user');
  if (!title || !description) throw bad('Missing feilds');

  const db = await getDb();

  // Same rule as posts: a video can be published into a community you are in.
  if (communityId) await assertCanPost(db, communityId, userId);

  const result = await db.collection('videos').insertOne({
    title,
    description,
    video_url: videoUrl,
    spoiler: cleanSpoiler(spoiler),
    user_id: userId,
    community_id: communityId ? String(communityId) : null,
    created_at: new Date(),
    likes: 0,
    views: 0,
  });

  // Everyone in the community hears about it; the author does not.
  if (communityId) {
    await notifyCommunityPost(db, communityId, userId, {
      target_type: 'video',
      target_id: String(result.insertedId),
      preview: title,
    });
  }

  return { message: 'Video created successfully', id: String(result.insertedId) };
}

// DELETE /api/videos/delete/:videoId
export async function deleteVideo(request, env, { videoId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const id = oid(videoId, 'video id');
  const video = await db.collection('videos').findOne({ _id: id });
  if (!video) throw notFound('No video found');
  if (video.user_id !== userId) throw forbidden();

  await db.collection('videos').deleteOne({ _id: id });
  // Flask left these behind; clean them up so counts stay honest.
  await Promise.all([
    db.collection('likes').deleteMany({ video_id: videoId }),
    db.collection('comments').deleteMany({ video_id: videoId }),
  ]);

  return { message: 'video deleted successfully ✅' };
}

// POST /api/videos/videos/views/:videoId
export async function addView(request, env, { videoId }, getDb) {
  await requireAuth(request, env);
  const db = await getDb();
  const id = oid(videoId, 'video id');
  const result = await db.collection('videos').updateOne({ _id: id }, { $inc: { views: 1 } });
  if (!result.matchedCount) throw notFound('video not found');
  return { message: 'count updated successfully' };
}

// GET /api/videos/comment/:videoId
export async function listComments(request, env, { videoId }, getDb) {
  await requireAuth(request, env);
  const db = await getDb();
  const video = await db.collection('videos').findOne({ _id: oid(videoId, 'video id') });
  if (!video) throw notFound('No video found');

  const comments = await db
    .collection('comments')
    .find({ video_id: videoId })
    .sort({ created_at: -1 })
    .toArray();
  if (!comments.length) return [];

  const names = await usernameMap(db, comments.map((c) => c.user_id));
  return comments.map((comment) => ({
    id: String(comment._id),
    comment: comment.comment || '',
    user_id: comment.user_id,
    username: names[comment.user_id] || 'Unknown',
    video_id: comment.video_id,
    created_at: pyDate(comment.created_at),
  }));
}

// POST /api/videos/comment/:videoId
export async function addComment(request, env, { videoId }, getDb) {
  const userId = await requireAuth(request, env);
  const { comment } = await readJson(request);

  const db = await getDb();
  const video = await db.collection('videos').findOne({ _id: oid(videoId, 'video id') });
  if (!video) throw notFound('No video found');
  if (!comment || !String(comment).trim()) throw bad('comment is empty');

  const text = String(comment).trim().slice(0, 300);
  await db.collection('comments').insertOne({
    comment: text,
    user_id: userId,
    video_id: videoId,
    created_at: new Date(),
  });

  // The player still posts through this older route, so it notifies too.
  await notify(db, {
    user_id: video.user_id,
    actor_id: userId,
    type: 'comment',
    target_type: 'video',
    target_id: String(videoId),
    preview: trim(text, 100),
    context: trim(video.title, 60),
    link: linkFor('video', videoId),
  });

  return { message: 'comment done successfully!' };
}
