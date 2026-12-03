import { oid, pyDate } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { bad, notFound, readJson } from '../lib/respond.js';
import { signUploadParams } from '../lib/cloudinary.js';

// GET /profile  — the signed-in user, with their own posts and videos
export async function myProfile(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const user = await db.collection('users').findOne({ _id: oid(userId, 'user id') });
  if (!user) throw notFound('User not found');

  const [posts, videos, profile] = await Promise.all([
    db.collection('posts').find({ user_id: userId }).toArray(),
    db.collection('videos').find({ user_id: userId }).toArray(),
    db.collection('profiles').findOne({ user_id: userId }),
  ]);

  return {
    user: {
      id: userId,
      username: user.username,
      profile_pic_url: profile?.profile_pic_url ?? null,
    },
    posts: posts.map((post) => ({
      id: String(post._id),
      title: post.title,
      content: post.content,
      user_id: post.user_id,
      username: user.username,
      created_at: pyDate(post.created_at),
    })),
    videos: videos.map((video) => ({
      id: String(video._id),
      title: video.title,
      description: video.description,
      video_url: video.video_url,
      user_id: video.user_id,
      username: user.username,
      created_at: pyDate(video.created_at),
    })),
  };
}

// POST /profilepic  { profile_pic_url }
export async function setProfilePic(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const { profile_pic_url: url } = await readJson(request);
  if (!url) throw bad('No profile photo uploaded');

  const db = await getDb();
  await db
    .collection('profiles')
    .updateOne({ user_id: userId }, { $set: { user_id: userId, profile_pic_url: url } }, { upsert: true });

  return { message: 'profile pic updated successfully!', profile_pic_url: url };
}

// GET /users/:userId/profile  — someone else's public profile
export async function userProfile(request, env, { userId: targetId }, getDb) {
  const viewerId = await requireAuth(request, env);
  const db = await getDb();
  const target = await db.collection('users').findOne({ _id: oid(targetId, 'user id') });
  if (!target) throw notFound('User Not found');

  const [profile, posts, videos, following] = await Promise.all([
    db.collection('profiles').findOne({ user_id: targetId }),
    db.collection('posts').find({ user_id: targetId }).sort({ created_at: -1 }).toArray(),
    db.collection('videos').find({ user_id: targetId }).sort({ created_at: -1 }).toArray(),
    db.collection('followers').findOne({ follower_id: viewerId, following_id: targetId }),
  ]);

  return {
    profile_user_id: targetId,
    profile_username: target.username || 'Unknown',
    profile_pic: profile?.profile_pic_url ?? null,
    is_following: Boolean(following),
    profile_post: posts.map((post) => ({
      title: post.title,
      content: post.content,
      created_at: pyDate(post.created_at),
    })),
    profile_videos: videos.map((video) => ({
      title: video.title,
      description: video.description,
      video_url: video.video_url,
      created_at: pyDate(video.created_at),
      likes: Number(video.likes || 0),
      views: Number(video.views || 0),
    })),
  };
}

// GET /get-signature  — lets the browser upload straight to Cloudinary
export async function uploadSignature(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const user = await db.collection('users').findOne({ _id: oid(userId, 'user id') });

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = await signUploadParams({ timestamp }, env.CLOUDINARY_API_SECRET);

  return {
    timestamp,
    signature,
    api_key: env.CLOUDINARY_API_KEY,
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    user_id: userId,
    username: user?.username ?? null,
  };
}
