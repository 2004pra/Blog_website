import { countsFor, likedSet, oid, profilePicMap, pyDate, usernameMap } from '../lib/db.js';
import { optionalAuth, requireAuth } from '../lib/auth.js';
import { bad, forbidden, notFound, readJson } from '../lib/respond.js';

/* Communities are a first-class entity with their own membership join table:
 *
 *   communities  _id, slug, name, description, avatar_url, banner_url,
 *                owner_id, created_at
 *   memberships  community_id, user_id, role, created_at
 *
 * Posts and videos carry an optional community_id, so a community feed is a
 * plain filtered read rather than a copy of the content.
 */

const RESERVED = new Set(['new', 'all', 'me', 'admin', 'api', 'about', 'search']);

function toSlug(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

const shape = (c, extra = {}) => ({
  id: String(c._id),
  slug: c.slug,
  name: c.name,
  description: c.description || '',
  avatar_url: c.avatar_url ?? null,
  banner_url: c.banner_url ?? null,
  owner_id: c.owner_id,
  created_at: pyDate(c.created_at),
  ...extra,
});

// GET /communities  (public)
export async function listCommunities(request, env, _params, getDb) {
  const viewerId = await optionalAuth(request, env);
  const db = await getDb();
  const communities = await db.collection('communities').find().sort({ created_at: -1 }).toArray();
  if (!communities.length) return [];

  const ids = communities.map((c) => String(c._id));
  const [counts, mine] = await Promise.all([
    db
      .collection('memberships')
      .aggregate([
        { $match: { community_id: { $in: ids } } },
        { $group: { _id: '$community_id', n: { $sum: 1 } } },
      ])
      .toArray(),
    viewerId
      ? db.collection('memberships').find({ user_id: viewerId, community_id: { $in: ids } }).toArray()
      : [],
  ]);

  const memberCount = Object.fromEntries(counts.map((r) => [String(r._id), r.n]));
  const joined = new Set(mine.map((m) => m.community_id));

  return communities.map((c) =>
    shape(c, {
      members: memberCount[String(c._id)] || 0,
      is_member: joined.has(String(c._id)),
    })
  );
}

// POST /communities  { name, description, avatar_url, banner_url }
export async function createCommunity(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const { name, description, avatar_url: avatar, banner_url: banner } = await readJson(request);

  const clean = String(name || '').trim();
  if (clean.length < 3) throw bad('Name must be at least 3 characters');
  if (clean.length > 40) throw bad('Name must be 40 characters or fewer');

  const slug = toSlug(clean);
  if (!slug) throw bad('Name needs at least one letter or number');
  if (RESERVED.has(slug)) throw bad('That name is reserved');

  const db = await getDb();
  if (await db.collection('communities').findOne({ slug })) {
    throw bad('A community with a similar name already exists');
  }

  const now = new Date();
  const result = await db.collection('communities').insertOne({
    slug,
    name: clean,
    description: String(description || '').trim().slice(0, 240),
    avatar_url: avatar || null,
    banner_url: banner || null,
    owner_id: userId,
    created_at: now,
  });

  // The creator is the first member, and owns it.
  await db.collection('memberships').insertOne({
    community_id: String(result.insertedId),
    user_id: userId,
    role: 'owner',
    created_at: now,
  });

  return { message: 'Community created', id: String(result.insertedId), slug };
}

// GET /communities/:slug  — the community and its feed
export async function getCommunity(request, env, { slug }, getDb) {
  const viewerId = await optionalAuth(request, env);
  const db = await getDb();
  const community = await db.collection('communities').findOne({ slug });
  if (!community) throw notFound('Community not found');

  const communityId = String(community._id);
  const [posts, videos, members, membership] = await Promise.all([
    db.collection('posts').find({ community_id: communityId }).sort({ created_at: -1 }).toArray(),
    db.collection('videos').find({ community_id: communityId }).sort({ created_at: -1 }).toArray(),
    db.collection('memberships').countDocuments({ community_id: communityId }),
    viewerId
      ? db.collection('memberships').findOne({ community_id: communityId, user_id: viewerId })
      : null,
  ]);

  const userIds = [...posts, ...videos].map((d) => d.user_id);
  const postIds = posts.map((p) => String(p._id));
  const [names, pics, likeCounts, commentCounts, liked] = await Promise.all([
    usernameMap(db, userIds),
    profilePicMap(db, userIds),
    countsFor(db, 'likes', 'post', postIds),
    countsFor(db, 'comments', 'post', postIds),
    likedSet(db, viewerId, 'post', postIds),
  ]);

  return {
    ...shape(community, { members, is_member: Boolean(membership), role: membership?.role ?? null }),
    posts: posts.map((post) => {
      const id = String(post._id);
      return {
        id,
        title: post.title,
        content: post.content,
        images: Array.isArray(post.images) ? post.images : [],
        user_id: post.user_id,
        username: names[post.user_id] || 'Unknown',
        profile_pic_url: pics[post.user_id] ?? null,
        community_id: communityId,
        created_at: pyDate(post.created_at),
        likes: likeCounts[id] || 0,
        comments: commentCounts[id] || 0,
        liked: liked.has(id),
      };
    }),
    videos: videos.map((video) => ({
      id: String(video._id),
      title: video.title,
      description: video.description,
      video_url: video.video_url,
      user_id: video.user_id,
      username: names[video.user_id] || 'Unknown',
      profile_pic_url: pics[video.user_id] ?? null,
      community_id: communityId,
      created_at: pyDate(video.created_at),
      views: Number(video.views || 0),
    })),
  };
}

// PATCH /communities/:communityId  — owner edits name, blurb and artwork
export async function updateCommunity(request, env, { communityId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const community = await db
    .collection('communities')
    .findOne({ _id: oid(communityId, 'community id') });
  if (!community) throw notFound('Community not found');
  if (community.owner_id !== userId) throw forbidden('Only the owner can edit this community');

  const { name, description, avatar_url: avatar, banner_url: banner } = await readJson(request);
  const patch = {};

  if (name !== undefined) {
    const clean = String(name).trim();
    if (clean.length < 3 || clean.length > 40) throw bad('Name must be 3-40 characters');
    patch.name = clean;
    // The slug is the public link, so it stays put once created.
  }
  if (description !== undefined) patch.description = String(description).trim().slice(0, 240);
  if (avatar !== undefined) patch.avatar_url = avatar || null;
  if (banner !== undefined) patch.banner_url = banner || null;

  if (Object.keys(patch).length) {
    await db.collection('communities').updateOne({ _id: community._id }, { $set: patch });
  }

  return { message: 'Community updated', ...shape({ ...community, ...patch }) };
}

// POST /communities/:communityId/join  — toggles membership
export async function toggleMembership(request, env, { communityId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const community = await db
    .collection('communities')
    .findOne({ _id: oid(communityId, 'community id') });
  if (!community) throw notFound('Community not found');

  const id = String(community._id);
  const memberships = db.collection('memberships');
  const existing = await memberships.findOne({ community_id: id, user_id: userId });

  if (existing) {
    // An owner leaving would orphan the community, so block it.
    if (existing.role === 'owner') throw forbidden('An owner cannot leave their own community');
    await memberships.deleteOne({ _id: existing._id });
  } else {
    await memberships.insertOne({
      community_id: id,
      user_id: userId,
      role: 'member',
      created_at: new Date(),
    });
  }

  const members = await memberships.countDocuments({ community_id: id });
  return { message: existing ? 'left' : 'joined', is_member: !existing, members };
}
