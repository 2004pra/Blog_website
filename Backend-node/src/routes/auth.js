import { getDb } from '../lib/db.js';
import { signSession, verifyGoogleToken } from '../lib/auth.js';
import { readJson } from '../lib/respond.js';

// Turn a Google display name or email into a Koma username, then make it unique.
async function pickUsername(db, profile) {
  const base =
    (profile.name || profile.email.split('@')[0] || 'user')
      .toLowerCase()
      .replace(/[^a-z0-9_.]+/g, '')
      .slice(0, 18) || 'user';

  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}${attempt + 1}`;
    const taken = await db.collection('users').findOne({ username: candidate });
    if (!taken) return candidate;
  }
  return `${base}${Date.now().toString().slice(-5)}`;
}

// POST /auth/google  { credential }  →  { status, token, user, isNew }
export async function googleSignIn(request, env) {
  const { credential } = await readJson(request);
  const profile = await verifyGoogleToken(credential, env);
  const db = await getDb(env);
  const users = db.collection('users');

  let user = await users.findOne({ google_sub: profile.sub });
  let isNew = false;

  if (!user) {
    // Same person coming back after we linked their old password account.
    if (profile.email) user = await users.findOne({ email: profile.email });
  }

  if (user) {
    const patch = { google_sub: profile.sub, last_login: new Date() };
    if (profile.email && !user.email) patch.email = profile.email;
    await users.updateOne({ _id: user._id }, { $set: patch });
  } else {
    isNew = true;
    const username = await pickUsername(db, profile);
    const inserted = await users.insertOne({
      username,
      email: profile.email,
      google_sub: profile.sub,
      created_at: new Date(),
      last_login: new Date(),
    });
    user = { _id: inserted.insertedId, username };
  }

  const userId = String(user._id);

  // Use the Google avatar as a starting profile photo if they have none yet.
  if (profile.picture) {
    await db
      .collection('profiles')
      .updateOne(
        { user_id: userId, profile_pic_url: { $in: [null, ''] } },
        { $set: { user_id: userId, profile_pic_url: profile.picture } },
        { upsert: false }
      );
    await db
      .collection('profiles')
      .updateOne(
        { user_id: userId },
        { $setOnInsert: { user_id: userId, profile_pic_url: profile.picture } },
        { upsert: true }
      );
  }

  const token = await signSession(userId, env);

  // Same response shape Flask's /login returned, so the frontend barely changes.
  return {
    status: 'success',
    token,
    isNew,
    user: { id: userId, username: user.username },
  };
}
