import { cleanSpoiler } from '../lib/spoiler.js';
import { countsFor, likedSet, oid, profilePicMap, pyDate, usernameMap } from '../lib/db.js';
import { optionalAuth, requireAuth } from '../lib/auth.js';
import { bad, forbidden, notFound, readJson } from '../lib/respond.js';
import { linkFor, notify, trim } from '../lib/notify.js';

/* Communities are a first-class entity with their own membership join table:
 *
 *   communities  _id, slug, name, description, avatar_url, banner_url, rules,
 *                tags[], questions[], owner_id, created_at
 *   memberships  community_id, user_id, role, tags[], answers[], created_at
 *
 * Posts and videos carry an optional community_id, so a community feed is a
 * plain filtered read rather than a copy of the content.
 *
 * A ban is a membership row with role 'banned' rather than its own collection:
 * the row we already fetch to answer "are you a member?" also answers "are you
 * banned?", which keeps every join, post and feed read at the same query count.
 * Everything that counts members therefore has to exclude that role — see
 * ACTIVE below, which is the only place that rule is written down.
 */

const RESERVED = new Set(['new', 'all', 'me', 'admin', 'api', 'about', 'search']);

const MAX_OWNED = 2; // communities one account may create
const MAX_TAGS = 12;
const MAX_QUESTIONS = 5;
const MAX_OPTIONS = 6;

// Banned rows live in `memberships`, so "a member" always means "not banned".
const ACTIVE = { $ne: 'banned' };

const ROLES = new Set(['member', 'mod']);
const canModerate = (role) => role === 'owner' || role === 'mod';

function toSlug(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

// Short ids for tags, questions and options. They only have to be unique
// inside one community document, so 6 random characters is plenty.
const rid = () => Math.random().toString(36).slice(2, 8);

const text = (value, max) => String(value ?? '').trim().slice(0, max);

/* ── Owner-defined tags and questions ─────────────────────────────
 * Both arrive from the owner's settings form as whole arrays, so each is
 * rewritten from scratch and normalised here. Existing ids are kept when the
 * client sends them back, so editing a label does not detach the members who
 * already carry that tag.
 */
function cleanTags(input) {
  if (!Array.isArray(input)) return [];
  const out = [];
  const seen = new Set();

  for (const raw of input) {
    const label = text(raw?.label, 24);
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    out.push({ id: text(raw?.id, 12) || rid(), label });
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

function cleanQuestions(input, tags) {
  if (!Array.isArray(input)) return [];
  const tagIds = new Set(tags.map((t) => t.id));
  const out = [];

  for (const raw of input) {
    const prompt = text(raw?.prompt, 140);
    if (!prompt) continue;

    const type = raw?.type === 'text' ? 'text' : 'choice';
    const question = {
      id: text(raw?.id, 12) || rid(),
      prompt,
      type,
      required: raw?.required !== false,
      options: [],
    };

    if (type === 'choice') {
      const options = Array.isArray(raw?.options) ? raw.options : [];
      for (const option of options) {
        const label = text(option?.label, 48);
        if (!label) continue;
        // A tag that was deleted from the set must not stay wired to an answer.
        const tagId = text(option?.tag_id, 12);
        question.options.push({
          id: text(option?.id, 12) || rid(),
          label,
          tag_id: tagIds.has(tagId) ? tagId : null,
        });
        if (question.options.length >= MAX_OPTIONS) break;
      }
      // A choice with nothing to choose between would deadlock the join screen.
      if (question.options.length < 2) continue;
    }

    out.push(question);
    if (out.length >= MAX_QUESTIONS) break;
  }
  return out;
}

const shape = (c, extra = {}) => ({
  id: String(c._id),
  slug: c.slug,
  name: c.name,
  description: c.description || '',
  rules: c.rules || '',
  avatar_url: c.avatar_url ?? null,
  banner_url: c.banner_url ?? null,
  tags: Array.isArray(c.tags) ? c.tags : [],
  questions: Array.isArray(c.questions) ? c.questions : [],
  owner_id: c.owner_id,
  created_at: pyDate(c.created_at),
  ...extra,
});

// What the viewer is allowed to do, decided once on the server so the frontend
// never has to re-derive it from role strings.
function viewerState(community, membership) {
  const role = membership?.role ?? null;
  const banned = role === 'banned';
  return {
    is_member: Boolean(role) && !banned,
    is_banned: banned,
    is_owner: Boolean(membership) && community.owner_id === membership.user_id,
    can_moderate: canModerate(role),
    role: banned ? null : role,
    my_tags: banned ? [] : membership?.tags ?? [],
  };
}

/* ── Reads ────────────────────────────────────────────────────── */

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
        { $match: { community_id: { $in: ids }, role: ACTIVE } },
        { $group: { _id: '$community_id', n: { $sum: 1 } } },
      ])
      .toArray(),
    viewerId
      ? db.collection('memberships').find({ user_id: viewerId, community_id: { $in: ids } }).toArray()
      : [],
  ]);

  const memberCount = Object.fromEntries(counts.map((r) => [String(r._id), r.n]));
  const byId = Object.fromEntries(mine.map((m) => [m.community_id, m]));

  return communities.map((c) => {
    const id = String(c._id);
    const membership = byId[id];
    const state = viewerState(c, membership && { ...membership, user_id: viewerId });
    return {
      // The list only needs a card's worth of data — the question set and
      // rules can be large, and are fetched with the community itself.
      ...shape(c, { questions: undefined, rules: undefined }),
      questions_count: Array.isArray(c.questions) ? c.questions.length : 0,
      members: memberCount[id] || 0,
      is_member: state.is_member,
      is_banned: state.is_banned,
      role: state.role,
    };
  });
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
    db.collection('memberships').countDocuments({ community_id: communityId, role: ACTIVE }),
    viewerId
      ? db.collection('memberships').findOne({ community_id: communityId, user_id: viewerId })
      : null,
  ]);

  const userIds = [...posts, ...videos].map((d) => d.user_id);
  const postIds = posts.map((p) => String(p._id));
  const videoIds = videos.map((v) => String(v._id));
  const [names, pics, likeCounts, commentCounts, liked, videoLikes, videoComments, videoLiked] =
    await Promise.all([
      usernameMap(db, userIds),
      profilePicMap(db, userIds),
      countsFor(db, 'likes', 'post', postIds),
      countsFor(db, 'comments', 'post', postIds),
      likedSet(db, viewerId, 'post', postIds),
      countsFor(db, 'likes', 'video', videoIds),
      countsFor(db, 'comments', 'video', videoIds),
      likedSet(db, viewerId, 'video', videoIds),
    ]);

  const state = viewerState(community, membership && { ...membership, user_id: viewerId });

  return {
    ...shape(community, { members, ...state }),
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
      spoiler: cleanSpoiler(video.spoiler),
      user_id: video.user_id,
      username: names[video.user_id] || 'Unknown',
      profile_pic_url: pics[video.user_id] ?? null,
      community_id: communityId,
      created_at: pyDate(video.created_at),
      views: Number(video.views || 0),
      likes: videoLikes[String(video._id)] || 0,
      comments: videoComments[String(video._id)] || 0,
      liked: videoLiked.has(String(video._id)),
    })),
  };
}

// GET /communities/:communityId/members  — the roster, public (#5).
// Moderators additionally get the banned rows, in the same response, so the
// manage panel costs one request rather than two.
export async function listMembers(request, env, { communityId }, getDb) {
  const viewerId = await optionalAuth(request, env);
  const db = await getDb();
  const community = await db
    .collection('communities')
    .findOne({ _id: oid(communityId, 'community id') });
  if (!community) throw notFound('Community not found');

  const id = String(community._id);
  const rows = await db
    .collection('memberships')
    .find({ community_id: id })
    .sort({ created_at: 1 })
    .toArray();

  const viewer = rows.find((r) => r.user_id === viewerId);
  const moderator = canModerate(viewer?.role);

  const userIds = rows.map((r) => r.user_id);
  const [names, pics] = await Promise.all([usernameMap(db, userIds), profilePicMap(db, userIds)]);

  const tagLabels = Object.fromEntries((community.tags || []).map((t) => [t.id, t.label]));
  const person = (row) => ({
    user_id: row.user_id,
    username: names[row.user_id] || 'Unknown',
    profile_pic_url: pics[row.user_id] ?? null,
    role: row.role,
    // Tags a member carries can outlive the tag that defined them, so drop
    // any whose definition the owner has since deleted.
    tags: (row.tags || []).filter((t) => tagLabels[t]).map((t) => ({ id: t, label: tagLabels[t] })),
    joined_at: pyDate(row.created_at),
    // Screening answers are the owner's business, not the whole roster's.
    answers: moderator ? row.answers || [] : undefined,
    reason: moderator ? row.ban_reason : undefined,
  });

  const members = rows.filter((r) => r.role !== 'banned');
  return {
    community_id: id,
    members: members.map(person),
    total: members.length,
    banned: moderator ? rows.filter((r) => r.role === 'banned').map(person) : [],
    can_moderate: moderator,
  };
}

/* ── Create and edit ──────────────────────────────────────────── */

// POST /communities  { name, description, rules, avatar_url, banner_url, tags, questions }
export async function createCommunity(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const body = await readJson(request);

  const clean = text(body.name, 41);
  if (clean.length < 3) throw bad('Name must be at least 3 characters');
  if (clean.length > 40) throw bad('Name must be 40 characters or fewer');

  const slug = toSlug(clean);
  if (!slug) throw bad('Name needs at least one letter or number');
  if (RESERVED.has(slug)) throw bad('That name is reserved');

  const db = await getDb();
  const [clash, owned] = await Promise.all([
    db.collection('communities').findOne({ slug }),
    db.collection('communities').countDocuments({ owner_id: userId }),
  ]);
  if (clash) throw bad('A community with a similar name already exists');
  if (owned >= MAX_OWNED) {
    throw bad(`You can create up to ${MAX_OWNED} communities. Edit or delete one first.`);
  }

  const tags = cleanTags(body.tags);
  const now = new Date();
  const result = await db.collection('communities').insertOne({
    slug,
    name: clean,
    description: text(body.description, 240),
    rules: text(body.rules, 1000),
    avatar_url: body.avatar_url || null,
    banner_url: body.banner_url || null,
    tags,
    questions: cleanQuestions(body.questions, tags),
    owner_id: userId,
    created_at: now,
  });

  // The creator is the first member, and owns it.
  await db.collection('memberships').insertOne({
    community_id: String(result.insertedId),
    user_id: userId,
    role: 'owner',
    tags: [],
    created_at: now,
  });

  return { message: 'Community created', id: String(result.insertedId), slug };
}

// Load a community and assert the caller owns it.
async function ownedBy(db, communityId, userId) {
  const community = await db
    .collection('communities')
    .findOne({ _id: oid(communityId, 'community id') });
  if (!community) throw notFound('Community not found');
  if (community.owner_id !== userId) throw forbidden('Only the owner can do that');
  return community;
}

// PATCH /communities/:communityId  — owner edits the whole setup
export async function updateCommunity(request, env, { communityId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const community = await ownedBy(db, communityId, userId);

  const body = await readJson(request);
  const patch = {};

  if (body.name !== undefined) {
    const clean = text(body.name, 41);
    if (clean.length < 3 || clean.length > 40) throw bad('Name must be 3-40 characters');
    patch.name = clean;
    // The slug is the public link, so it stays put once created.
  }
  if (body.description !== undefined) patch.description = text(body.description, 240);
  if (body.rules !== undefined) patch.rules = text(body.rules, 1000);
  if (body.avatar_url !== undefined) patch.avatar_url = body.avatar_url || null;
  if (body.banner_url !== undefined) patch.banner_url = body.banner_url || null;

  // Questions point at tags, so when either changes both are re-normalised
  // together against the tag set that is about to be stored.
  if (body.tags !== undefined || body.questions !== undefined) {
    const tags = body.tags !== undefined ? cleanTags(body.tags) : community.tags || [];
    patch.tags = tags;
    patch.questions = cleanQuestions(
      body.questions !== undefined ? body.questions : community.questions,
      tags
    );
  }

  if (Object.keys(patch).length) {
    await db.collection('communities').updateOne({ _id: community._id }, { $set: patch });
  }

  return { message: 'Community updated', ...shape({ ...community, ...patch }) };
}

/* ── Joining ──────────────────────────────────────────────────── */

// Turn screening answers into the tags the new member carries. The question
// set is the same for everyone, so this mapping is purely the owner's.
function resolveAnswers(questions, input) {
  const given = new Map(
    (Array.isArray(input) ? input : []).map((a) => [String(a?.question_id ?? ''), a?.value])
  );
  const tags = new Set();
  const stored = [];

  for (const question of questions) {
    const value = given.get(question.id);

    if (question.type === 'choice') {
      const option = question.options.find((o) => o.id === value);
      if (!option) {
        if (question.required) throw bad(`Answer required: ${question.prompt}`);
        continue;
      }
      if (option.tag_id) tags.add(option.tag_id);
      stored.push({ question_id: question.id, prompt: question.prompt, value: option.label });
    } else {
      const answer = text(value, 280);
      if (!answer) {
        if (question.required) throw bad(`Answer required: ${question.prompt}`);
        continue;
      }
      stored.push({ question_id: question.id, prompt: question.prompt, value: answer });
    }
  }

  return { tags: [...tags], answers: stored };
}

// POST /communities/:communityId/join  { answers: [{ question_id, value }] }
// Idempotent: joining twice is not an error, it just reports the state.
export async function joinCommunity(request, env, { communityId }, getDb) {
  const userId = await requireAuth(request, env);
  const body = await readJson(request);

  const db = await getDb();
  const community = await db
    .collection('communities')
    .findOne({ _id: oid(communityId, 'community id') });
  if (!community) throw notFound('Community not found');

  const id = String(community._id);
  const memberships = db.collection('memberships');
  const existing = await memberships.findOne({ community_id: id, user_id: userId });

  if (existing?.role === 'banned') {
    throw forbidden('You are banned from this community. Only an owner can let you back in.');
  }

  if (!existing) {
    const { tags, answers } = resolveAnswers(
      Array.isArray(community.questions) ? community.questions : [],
      body.answers
    );
    await memberships.insertOne({
      community_id: id,
      user_id: userId,
      role: 'member',
      tags,
      answers,
      created_at: new Date(),
    });
  }

  const [members, row] = await Promise.all([
    memberships.countDocuments({ community_id: id, role: ACTIVE }),
    memberships.findOne({ community_id: id, user_id: userId }),
  ]);

  return {
    message: existing ? 'Already a member' : 'joined',
    is_member: true,
    members,
    role: row?.role ?? 'member',
    my_tags: row?.tags ?? [],
  };
}

// POST /communities/:communityId/leave
export async function leaveCommunity(request, env, { communityId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const memberships = db.collection('memberships');
  const id = String(oid(communityId, 'community id'));

  const existing = await memberships.findOne({ community_id: id, user_id: userId });
  if (!existing) throw bad('You are not in this community');
  // An owner leaving would orphan the community, so block it.
  if (existing.role === 'owner') throw forbidden('An owner cannot leave their own community');
  // Leaving must not shake off a ban.
  if (existing.role === 'banned') throw forbidden('You are banned from this community');

  await memberships.deleteOne({ _id: existing._id });
  const members = await memberships.countDocuments({ community_id: id, role: ACTIVE });
  return { message: 'left', is_member: false, members };
}

// Shared by the post and video routes: you may only publish into a community
// you have joined, and a banned row must never read as membership.
export async function assertCanPost(db, communityId, userId) {
  const row = await db
    .collection('memberships')
    .findOne({ community_id: String(communityId), user_id: userId });
  if (!row) throw forbidden('Join the community before posting in it');
  if (row.role === 'banned') throw forbidden('You are banned from this community');
  return row;
}

// Tell a community that something landed in it. Fan-out on write: one row per
// member. That is the simple shape and it is one insertMany either way, but it
// does mean a very large community pays at post time — notify() caps the batch
// so a runaway membership list cannot stall the request.
export async function notifyCommunityPost(db, communityId, actorId, item) {
  const id = String(communityId);
  const [community, members] = await Promise.all([
    db.collection('communities').findOne({ _id: oid(id, 'community id') }),
    db
      .collection('memberships')
      .find({ community_id: id, role: ACTIVE })
      .project({ user_id: 1 })
      .toArray(),
  ]);
  if (!community) return 0;

  return notify(
    db,
    members.map((member) => ({
      user_id: member.user_id,
      actor_id: actorId,
      type: 'community_post',
      target_type: item.target_type,
      target_id: item.target_id,
      community_id: id,
      preview: trim(item.preview),
      context: trim(community.name, 40),
      link: linkFor(item.target_type, item.target_id, community.slug),
    }))
  );
}

/* ── Moderation ───────────────────────────────────────────────── */

// Load the community plus the acting member's row, for the moderation routes.
async function asModerator(db, communityId, userId, { ownerOnly = false } = {}) {
  const community = await db
    .collection('communities')
    .findOne({ _id: oid(communityId, 'community id') });
  if (!community) throw notFound('Community not found');

  const id = String(community._id);
  const me = await db.collection('memberships').findOne({ community_id: id, user_id: userId });

  if (ownerOnly ? me?.role !== 'owner' : !canModerate(me?.role)) {
    throw forbidden(ownerOnly ? 'Only the owner can do that' : 'Only moderators can do that');
  }
  return { community, id, me };
}

// The target row, with the rules that protect owners and peers.
async function targetMember(db, id, targetId, actorRole, { allowBanned = false } = {}) {
  oid(targetId, 'user id');
  const row = await db.collection('memberships').findOne({ community_id: id, user_id: targetId });
  if (!row || (row.role === 'banned' && !allowBanned)) throw notFound('Not a member');
  if (row.role === 'owner') throw forbidden('The owner cannot be moderated');
  // Mods are peers: only the owner outranks them.
  if (row.role === 'mod' && actorRole !== 'owner') throw forbidden('Only the owner can do that');
  return row;
}

// PATCH /communities/:communityId/members/:userId  { role?, tags? }
// The owner's post-join control: who is a mod, and which tags they carry.
export async function updateMember(request, env, { communityId, userId: targetId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const { community, id } = await asModerator(db, communityId, userId, { ownerOnly: true });
  if (targetId === userId) throw bad('You cannot change your own role');

  const row = await targetMember(db, id, targetId, 'owner');
  const body = await readJson(request);
  const patch = {};

  if (body.role !== undefined) {
    if (!ROLES.has(body.role)) throw bad('Role must be member or mod');
    patch.role = body.role;
  }

  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags)) throw bad('Tags must be a list');
    const known = new Set((community.tags || []).map((t) => t.id));
    patch.tags = [...new Set(body.tags.map(String))].filter((t) => known.has(t)).slice(0, MAX_TAGS);
  }

  if (Object.keys(patch).length) {
    await db.collection('memberships').updateOne({ _id: row._id }, { $set: patch });
  }

  return { message: 'Member updated', user_id: targetId, ...patch };
}

// DELETE /communities/:communityId/members/:userId  — remove, free to rejoin
export async function removeMember(request, env, { communityId, userId: targetId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const { id, me } = await asModerator(db, communityId, userId);
  if (targetId === userId) throw bad('Use leave instead');

  const row = await targetMember(db, id, targetId, me.role);
  await db.collection('memberships').deleteOne({ _id: row._id });

  const members = await db
    .collection('memberships')
    .countDocuments({ community_id: id, role: ACTIVE });
  return { message: 'Member removed', user_id: targetId, members };
}

// POST /communities/:communityId/members/:userId/ban  { reason? }
// The row stays, with role 'banned', so rejoining is refused until an owner
// lifts it (#8). Their posts stay too — removing content is a separate call.
export async function banMember(request, env, { communityId, userId: targetId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const { id, me } = await asModerator(db, communityId, userId);
  if (targetId === userId) throw bad('You cannot ban yourself');

  const row = await targetMember(db, id, targetId, me.role);
  const { reason } = await readJson(request);

  await db.collection('memberships').updateOne(
    { _id: row._id },
    {
      $set: {
        role: 'banned',
        previous_role: row.role,
        ban_reason: text(reason, 200),
        banned_by: userId,
        banned_at: new Date(),
      },
    }
  );

  const members = await db
    .collection('memberships')
    .countDocuments({ community_id: id, role: ACTIVE });
  return { message: 'Member banned', user_id: targetId, members };
}

// POST /communities/:communityId/members/:userId/unban  — owner only (#8)
export async function unbanMember(request, env, { communityId, userId: targetId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const { id } = await asModerator(db, communityId, userId, { ownerOnly: true });

  oid(targetId, 'user id');
  const row = await db
    .collection('memberships')
    .findOne({ community_id: id, user_id: targetId, role: 'banned' });
  if (!row) throw notFound('That person is not banned');

  // Lifting a ban clears the row entirely: they come back through the join
  // screen like anyone else, so the current questions apply.
  await db.collection('memberships').deleteOne({ _id: row._id });
  return { message: 'Ban lifted', user_id: targetId };
}
