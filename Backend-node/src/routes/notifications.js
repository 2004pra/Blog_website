import { ObjectId, oid, profilePicMap, pyDate, usernameMap } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { readJson } from '../lib/respond.js';

// The bell shows a count and the page shows a list, so both come back from one
// request — a second round trip for a badge number is not worth 1.3s.
const PAGE = 40;

// GET /notifications  → { items, unread }
export async function listNotifications(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const collection = db.collection('notifications');

  const [rows, unread] = await Promise.all([
    collection.find({ user_id: userId }).sort({ created_at: -1 }).limit(PAGE).toArray(),
    collection.countDocuments({ user_id: userId, read: false }),
  ]);

  if (!rows.length) return { items: [], unread: 0 };

  // Actor names and photos are resolved now rather than stored, so a rename
  // or a new profile picture shows up in old notifications too.
  const actorIds = rows.map((r) => r.actor_id);
  const [names, pics] = await Promise.all([
    usernameMap(db, actorIds),
    profilePicMap(db, actorIds),
  ]);

  return {
    items: rows.map((row) => ({
      id: String(row._id),
      type: row.type,
      actor_id: row.actor_id,
      actor_username: names[row.actor_id] || 'Someone',
      actor_pic: pics[row.actor_id] ?? null,
      target_type: row.target_type ?? null,
      target_id: row.target_id ?? null,
      community_id: row.community_id ?? null,
      preview: row.preview || '',
      context: row.context || '',
      link: row.link || '/',
      read: Boolean(row.read),
      created_at: pyDate(row.created_at),
    })),
    unread,
  };
}

// POST /notifications/read  { ids?: [] }  — all of them when ids is absent
export async function markNotificationsRead(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const { ids } = await readJson(request);
  const db = await getDb();

  const filter = { user_id: userId, read: false };
  if (Array.isArray(ids) && ids.length) {
    // Ignore anything that is not an id rather than failing the whole call.
    const valid = ids.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
    if (!valid.length) return { message: 'Nothing to mark', unread: await unreadFor(db, userId) };
    filter._id = { $in: valid };
  }

  await db.collection('notifications').updateMany(filter, { $set: { read: true } });
  return { message: 'Marked read', unread: await unreadFor(db, userId) };
}

const unreadFor = (db, userId) =>
  db.collection('notifications').countDocuments({ user_id: userId, read: false });

// DELETE /notifications/:notificationId  — your own only
export async function deleteNotification(request, env, { notificationId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  await db
    .collection('notifications')
    .deleteOne({ _id: oid(notificationId, 'notification id'), user_id: userId });
  return { message: 'Notification removed', unread: await unreadFor(db, userId) };
}
