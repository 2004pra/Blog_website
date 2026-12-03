import { oid } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { bad, notFound } from '../lib/respond.js';

// POST /follow/:targetId  — toggles
export async function toggleFollow(request, env, { targetId }, getDb) {
  const userId = await requireAuth(request, env);
  if (userId === targetId) throw bad('cannot follow yourself');

  const db = await getDb();
  const users = db.collection('users');
  const [me, target] = await Promise.all([
    users.findOne({ _id: oid(userId, 'user id') }),
    users.findOne({ _id: oid(targetId, 'user id') }),
  ]);
  if (!me || !target) throw notFound('user not found');

  const followers = db.collection('followers');
  const existing = await followers.findOne({ follower_id: userId, following_id: targetId });

  if (existing) {
    await followers.deleteOne({ _id: existing._id });
    return { message: 'unfollowed successfully', isFollowing: false };
  }

  await followers.insertOne({
    follower_id: userId,
    following_id: targetId,
    follower: me.username,
    following: target.username,
  });
  return { message: 'followed successfully', isFollowing: true };
}

// GET /follow/view/:targetId  — who follows them, and who they follow
export async function followView(request, env, { targetId }, getDb) {
  await requireAuth(request, env);
  const db = await getDb();
  const target = await db.collection('users').findOne({ _id: oid(targetId, 'user id') });
  if (!target) throw notFound('user not found');

  const followers = db.collection('followers');
  const [followerDocs, followingDocs] = await Promise.all([
    followers.find({ following_id: targetId }).toArray(),
    followers.find({ follower_id: targetId }).toArray(),
  ]);

  return {
    profile_user_id: targetId,
    followers: followerDocs.map((doc) => ({
      user_id: doc.follower_id,
      username: doc.follower || 'Unknown',
    })),
    following: followingDocs.map((doc) => ({
      user_id: doc.following_id,
      username: doc.following || 'Unknown',
    })),
    followers_count: followerDocs.length,
    following_count: followingDocs.length,
  };
}
