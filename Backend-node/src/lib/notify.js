/* Notifications.
 *
 * Every row is written on the connection the triggering request already
 * opened, so a notification costs one extra round trip rather than a fresh
 * TCP+TLS handshake (see the note in db.js — the handshake is most of the
 * 1.3s, the extra query is not).
 *
 * Rows carry `preview`, `context` and `link` denormalised at write time. That
 * is deliberate: the notification list is the one read that would otherwise
 * need to join four collections to render a single line of text. The actor's
 * username and photo are NOT stored, because those change and a stale name in
 * someone's bell is worse than one extra lookup.
 *
 *   notifications  _id, user_id (recipient), actor_id, type, target_type,
 *                  target_id, community_id, preview, context, link,
 *                  read, created_at
 */

// One community post should not write ten thousand rows. Past this, the
// newest members simply do not get told — a cap is better than a timeout.
const MAX_FANOUT = 500;

export const trim = (value, max = 140) => String(value ?? '').trim().slice(0, max);

/* Write a batch. Rows addressed to their own actor are dropped, so liking your
 * own post or posting in your own community never notifies you.
 *
 * `dedupeUnread` collapses repeats while the first one is still unread. Likes
 * need it: the heart is a toggle, so without it anyone could unlike and
 * re-like to ring your bell as fast as they can tap. Comments do not use it —
 * two comments really are two things to read.
 */
export async function notify(db, rows, { dedupeUnread = false } = {}) {
  const clean = (Array.isArray(rows) ? rows : [rows])
    .filter((row) => row?.user_id && row.actor_id && row.user_id !== row.actor_id)
    .slice(0, MAX_FANOUT)
    .map((row) => ({
      community_id: null,
      context: '',
      preview: '',
      link: '/',
      ...row,
      read: false,
      created_at: new Date(),
    }));

  if (!clean.length) return 0;
  const collection = db.collection('notifications');

  if (dedupeUnread) {
    const row = clean[0]; // only ever used for single rows
    const already = await collection.findOne({
      user_id: row.user_id,
      actor_id: row.actor_id,
      type: row.type,
      target_id: row.target_id,
      read: false,
    });
    if (already) return 0;
  }

  // Unordered: one bad row must not stop the rest of the fan-out.
  await collection.insertMany(clean, { ordered: false });
  return clean.length;
}

// Where a notification takes you. Posts have no page of their own, so a
// reaction to one lands on the profile that holds it.
export function linkFor(targetType, targetId, communitySlug) {
  if (targetType === 'video') return `/watch/${targetId}`;
  if (targetType === 'chapter') return `/read/${targetId}`;
  if (communitySlug) return `/communities/${communitySlug}`;
  return '/profile';
}
