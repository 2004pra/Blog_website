import { cleanSpoiler } from '../lib/spoiler.js';
import { communityBadges, countsFor, likedSet, oid, pyDate } from '../lib/db.js';
import { optionalAuth, requireAuth } from '../lib/auth.js';
import { bad, notFound, readJson } from '../lib/respond.js';
import { signUploadParams } from '../lib/cloudinary.js';

// GET /profile  — the signed-in user, with their own posts and videos
export async function myProfile(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const user = await db.collection('users').findOne({ _id: oid(userId, 'user id') });
  if (!user) throw notFound('User not found');

  const [posts, videos, profile, communities] = await Promise.all([
    db.collection('posts').find({ user_id: userId }).toArray(),
    db.collection('videos').find({ user_id: userId }).toArray(),
    db.collection('profiles').findOne({ user_id: userId }),
    communityBadges(db, userId),
  ]);

  const postIds = posts.map((p) => String(p._id));
  const [likeCounts, commentCounts, liked] = await Promise.all([
    countsFor(db, 'likes', 'post', postIds),
    countsFor(db, 'comments', 'post', postIds),
    likedSet(db, userId, 'post', postIds),
  ]);

  return {
    user: {
      id: userId,
      username: user.username,
      profile_pic_url: profile?.profile_pic_url ?? null,
      banner_url: profile?.banner_url ?? null,
      bio: profile?.bio ?? '',
      style: cleanStyle(profile?.style),
    },
    // Communities you are in, and the tags each one gave you.
    communities,
    posts: posts.map((post) => {
      const id = String(post._id);
      return {
        id,
        title: post.title,
        content: post.content,
        images: Array.isArray(post.images) ? post.images : [],
        files: Array.isArray(post.files) ? post.files : [],
        spoiler: cleanSpoiler(post.spoiler),
        user_id: post.user_id,
        username: user.username,
        profile_pic_url: profile?.profile_pic_url ?? null,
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
      spoiler: cleanSpoiler(video.spoiler),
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
  const viewerId = await optionalAuth(request, env);
  const db = await getDb();
  const target = await db.collection('users').findOne({ _id: oid(targetId, 'user id') });
  if (!target) throw notFound('User Not found');

  const [profile, posts, videos, following, communities] = await Promise.all([
    db.collection('profiles').findOne({ user_id: targetId }),
    db.collection('posts').find({ user_id: targetId }).sort({ created_at: -1 }).toArray(),
    db.collection('videos').find({ user_id: targetId }).sort({ created_at: -1 }).toArray(),
    viewerId
      ? db.collection('followers').findOne({ follower_id: viewerId, following_id: targetId })
      : null,
    communityBadges(db, targetId),
  ]);

  const pic = profile?.profile_pic_url ?? null;
  const postIds = posts.map((p) => String(p._id));
  const [likeCounts, commentCounts, liked] = await Promise.all([
    countsFor(db, 'likes', 'post', postIds),
    countsFor(db, 'comments', 'post', postIds),
    likedSet(db, viewerId, 'post', postIds),
  ]);

  return {
    profile_user_id: targetId,
    profile_username: target.username || 'Unknown',
    profile_pic: pic,
    profile_banner: profile?.banner_url ?? null,
    profile_bio: profile?.bio ?? '',
    profile_style: cleanStyle(profile?.style),
    is_following: Boolean(following),
    communities,
    // These used to come back without ids, so the frontend had to match them
    // against the global lists by title. They carry ids now.
    profile_post: posts.map((post) => {
      const id = String(post._id);
      return {
        id,
        title: post.title,
        content: post.content,
        images: Array.isArray(post.images) ? post.images : [],
        files: Array.isArray(post.files) ? post.files : [],
        spoiler: cleanSpoiler(post.spoiler),
        user_id: targetId,
        username: target.username || 'Unknown',
        profile_pic_url: pic,
        created_at: pyDate(post.created_at),
        likes: likeCounts[id] || 0,
        comments: commentCounts[id] || 0,
        liked: liked.has(id),
      };
    }),
    profile_videos: videos.map((video) => ({
      id: String(video._id),
      title: video.title,
      description: video.description,
      video_url: video.video_url,
      spoiler: cleanSpoiler(video.spoiler),
      user_id: targetId,
      username: target.username || 'Unknown',
      profile_pic_url: pic,
      created_at: pyDate(video.created_at),
      likes: Number(video.likes || 0),
      views: Number(video.views || 0),
    })),
  };
}

// How someone has dressed their profile. Every field is checked against a
// fixed list, so nothing a client sends ends up in a page as is.
const ACCENTS = ['ember', 'ink', 'sakura', 'jade', 'gold', 'violet'];
const FRAMES = ['clean', 'ink', 'double'];
const LAYOUTS = ['panels', 'list'];
const ID_RE = /^[a-f0-9]{24}$/;
const SONG_RE = /^[\w-]{11}$/;

export function cleanStyle(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    accent: ACCENTS.includes(s.accent) ? s.accent : 'ember',
    frame: FRAMES.includes(s.frame) ? s.frame : 'clean',
    layout: LAYOUTS.includes(s.layout) ? s.layout : 'panels',
    pinned: typeof s.pinned === 'string' && ID_RE.test(s.pinned) ? s.pinned : null,
    song: typeof s.song === 'string' && SONG_RE.test(s.song) ? s.song : null,
  };
}

// PATCH /profile  { username?, bio?, style? }
const USERNAME_RE = /^[a-zA-Z0-9_.]{3,20}$/;

export async function updateProfile(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const { username, bio, style } = await readJson(request);
  const db = await getDb();

  if (username !== undefined) {
    const clean = String(username).trim();
    if (!USERNAME_RE.test(clean)) {
      throw bad('Usernames are 3-20 characters: letters, numbers, dot or underscore');
    }
    // Case-insensitive uniqueness, excluding yourself. Collation strength 2
    // compares letters while ignoring case, so no regex escaping is needed.
    const taken = await db.collection('users').findOne(
      { _id: { $ne: oid(userId, 'user id') }, username: clean },
      { collation: { locale: 'en', strength: 2 } }
    );
    if (taken) throw bad('That username is taken');

    await db.collection('users').updateOne({ _id: oid(userId, 'user id') }, { $set: { username: clean } });
  }

  const set = {};
  if (bio !== undefined) set.bio = String(bio).trim().slice(0, 200);
  if (style !== undefined) set.style = cleanStyle(style);
  if (Object.keys(set).length) {
    await db
      .collection('profiles')
      .updateOne({ user_id: userId }, { $set: { user_id: userId, ...set } }, { upsert: true });
  }

  const user = await db.collection('users').findOne({ _id: oid(userId, 'user id') });
  const profile = await db.collection('profiles').findOne({ user_id: userId });

  return {
    message: 'Profile updated',
    user: {
      id: userId,
      username: user?.username,
      profile_pic_url: profile?.profile_pic_url ?? null,
      banner_url: profile?.banner_url ?? null,
      bio: profile?.bio ?? '',
      style: cleanStyle(profile?.style),
    },
  };
}

// POST /profile/banner  { banner_url }
export async function setBanner(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const { banner_url: url } = await readJson(request);
  if (url !== null && !url) throw bad('No banner uploaded');

  const db = await getDb();
  await db
    .collection('profiles')
    .updateOne({ user_id: userId }, { $set: { user_id: userId, banner_url: url } }, { upsert: true });

  return { message: 'Banner updated', banner_url: url };
}

// GET /get-signature?kind=video|image|raw[&plain=1]
// Lets the browser upload straight to Cloudinary. The signed params include
// an incoming transformation, so Cloudinary stores one compressed file
// instead of the phone's full-size original — that file is then served as
// is, with no extra versions made later. Everything lands in "koma/", which
// is how the frontend knows a file is already compressed.
// `plain=1` signs a bare upload: the client's fallback if compression is
// ever rejected, so uploading never breaks outright.
// No database here on purpose: every connection costs more CPU than the
// Workers free plan allows per request.
const INCOMING = {
  // 720p (long side 1280), H.264 at ~600 kbps: about 5 MB a minute.
  video: 'w_1280,h_1280,c_limit,vc_h264,br_600k',
  // Photos: long side 1600px, Cloudinary picks the quality.
  image: 'w_1600,h_1600,c_limit,q_auto:good',
};

export async function uploadSignature(request, env) {
  const userId = await requireAuth(request, env);
  const url = new URL(request.url);
  const kind = url.searchParams.get('kind');
  const plain = url.searchParams.get('plain') === '1';

  const params = { timestamp: Math.floor(Date.now() / 1000) };
  if (!plain && INCOMING[kind]) {
    params.folder = 'koma';
    params.transformation = INCOMING[kind];
  }
  const signature = await signUploadParams(params, env.CLOUDINARY_API_SECRET);

  return {
    ...params,
    params,
    signature,
    api_key: env.CLOUDINARY_API_KEY,
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    user_id: userId,
  };
}
