import { cleanSpoiler } from '../lib/spoiler.js';
import { countsFor, likedSet, oid, profilePicMap, pyDate, usernameMap } from '../lib/db.js';
import { optionalAuth, requireAuth } from '../lib/auth.js';
import { bad, forbidden, notFound, readJson } from '../lib/respond.js';
import { assertCanPost, notifyCommunityPost } from './communities.js';

const MAX_IMAGES = 6;
const MAX_FILES = 3;

// Our own /media/ files, or older ones still on Cloudinary.
const CLOUDINARY = /^(https:\/\/(res\.cloudinary\.com\/|[a-z0-9.-]+\.workers\.dev\/media\/)|http:\/\/(localhost|127\.0\.0\.1):\d+\/media\/)/;

// Only accept media URLs we could have produced, and cap the count.
function cleanImages(input) {
  if (!Array.isArray(input)) return [];
  return input.filter((u) => typeof u === 'string' && CLOUDINARY.test(u)).slice(0, MAX_IMAGES);
}

// PDF attachments. The file itself lives in Cloudinary's raw store; the post
// keeps only the URL plus what a download chip needs to label itself, so the
// feed never pays to learn a document's name or size.
function cleanFiles(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((f) => f && typeof f.url === 'string' && CLOUDINARY.test(f.url))
    .slice(0, MAX_FILES)
    .map((f) => ({
      url: f.url,
      name: String(f.name || 'document.pdf').trim().slice(0, 120) || 'document.pdf',
      size: Number.isFinite(Number(f.size)) ? Math.max(0, Math.round(Number(f.size))) : 0,
    }));
}

// GET /posts/  (public; richer when signed in)
export async function listPosts(request, env, _params, getDb) {
  const viewerId = await optionalAuth(request, env);
  const db = await getDb();
  const posts = await db.collection('posts').find().sort({ created_at: -1 }).toArray();

  const userIds = posts.map((p) => p.user_id);
  const postIds = posts.map((p) => String(p._id));

  const [names, pics, likes, comments, liked] = await Promise.all([
    usernameMap(db, userIds),
    profilePicMap(db, userIds),
    countsFor(db, 'likes', 'post', postIds),
    countsFor(db, 'comments', 'post', postIds),
    likedSet(db, viewerId, 'post', postIds),
  ]);

  return posts.map((post) => {
    const id = String(post._id);
    return {
      id,
      title: post.title,
      content: post.content,
      images: Array.isArray(post.images) ? post.images : [],
      files: Array.isArray(post.files) ? post.files : [],
      spoiler: cleanSpoiler(post.spoiler),
      user_id: post.user_id,
      username: names[post.user_id] || 'Unknown',
      // Carried on every post now, so avatars resolve everywhere and not
      // only for people who happen to have uploaded a video.
      profile_pic_url: pics[post.user_id] ?? null,
      community_id: post.community_id ?? null,
      created_at: pyDate(post.created_at),
      likes: likes[id] || 0,
      comments: comments[id] || 0,
      liked: liked.has(id),
    };
  });
}

// POST /posts/create_post
export async function createPost(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const { title, content, images, files, spoiler, community_id: communityId } = await readJson(request);
  if (!title || !content) throw bad('Missing fields');

  const db = await getDb();

  // Members post, not just owners — but only into a community they are in.
  if (communityId) await assertCanPost(db, communityId, userId);

  const result = await db.collection('posts').insertOne({
    title,
    content,
    images: cleanImages(images),
    files: cleanFiles(files),
    spoiler: cleanSpoiler(spoiler),
    user_id: userId,
    community_id: communityId ? String(communityId) : null,
    created_at: new Date(),
  });

  // Everyone in the community hears about it; the author does not.
  if (communityId) {
    await notifyCommunityPost(db, communityId, userId, {
      target_type: 'post',
      target_id: String(result.insertedId),
      preview: title,
    });
  }

  return { message: 'Post created ✌️', id: String(result.insertedId) };
}

// PUT /posts/update/:postId
export async function updatePost(request, env, { postId }, getDb) {
  const userId = await requireAuth(request, env);
  const { title, content, images, files, spoiler } = await readJson(request);
  if (!title || !content) throw bad('Missing fields');

  const db = await getDb();
  const post = await db.collection('posts').findOne({ _id: oid(postId, 'post id') });
  if (!post) throw notFound('Post not found');
  if (post.user_id !== userId) throw forbidden();

  const patch = { title, content };
  // Absent `images` means "leave them alone"; an empty array means "remove".
  if (images !== undefined) patch.images = cleanImages(images);
  if (files !== undefined) patch.files = cleanFiles(files);
  if (spoiler !== undefined) patch.spoiler = cleanSpoiler(spoiler);

  await db.collection('posts').updateOne({ _id: post._id }, { $set: patch });
  return { message: 'Post updated successfully' };
}

// DELETE /posts/delete/:postId
export async function deletePost(request, env, { postId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const post = await db.collection('posts').findOne({ _id: oid(postId, 'post id') });
  if (!post) throw notFound('Post not found');
  if (post.user_id !== userId) throw forbidden();

  const id = String(post._id);
  await Promise.all([
    db.collection('posts').deleteOne({ _id: post._id }),
    db.collection('likes').deleteMany({ target_type: 'post', target_id: id }),
    db.collection('comments').deleteMany({ target_type: 'post', target_id: id }),
  ]);

  return { message: 'Post deleted successfully' };
}
