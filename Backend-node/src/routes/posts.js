import { oid, pyDate, usernameMap } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { bad, forbidden, notFound, readJson } from '../lib/respond.js';

// GET /posts/  (public)
export async function listPosts(request, env, _params, getDb) {
  const db = await getDb();
  const posts = await db.collection('posts').find().sort({ created_at: -1 }).toArray();
  const names = await usernameMap(db, posts.map((p) => p.user_id));

  return posts.map((post) => ({
    id: String(post._id),
    title: post.title,
    content: post.content,
    user_id: post.user_id,
    created_at: pyDate(post.created_at),
    username: names[post.user_id] || 'Unknown',
  }));
}

// POST /posts/create_post
export async function createPost(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const { title, content } = await readJson(request);
  if (!title || !content) throw bad('Missing fields');

  const db = await getDb();
  const result = await db.collection('posts').insertOne({
    title,
    content,
    user_id: userId,
    created_at: new Date(),
  });

  return { message: 'Post created ✌️', id: String(result.insertedId) };
}

// PUT /posts/update/:postId
export async function updatePost(request, env, { postId }, getDb) {
  const userId = await requireAuth(request, env);
  const { title, content } = await readJson(request);
  if (!title || !content) throw bad('Missing fields');

  const db = await getDb();
  const post = await db.collection('posts').findOne({ _id: oid(postId, 'post id') });
  if (!post) throw notFound('Post not found');
  if (post.user_id !== userId) throw forbidden();

  await db.collection('posts').updateOne({ _id: post._id }, { $set: { title, content } });
  return { message: 'Post updated successfully' };
}

// DELETE /posts/delete/:postId
export async function deletePost(request, env, { postId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const post = await db.collection('posts').findOne({ _id: oid(postId, 'post id') });
  if (!post) throw notFound('Post not found');
  if (post.user_id !== userId) throw forbidden();

  await db.collection('posts').deleteOne({ _id: post._id });
  return { message: 'Post deleted successfully' };
}
