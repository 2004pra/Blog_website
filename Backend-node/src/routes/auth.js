import { signSession, verifyGoogleToken } from '../lib/auth.js';
import { HttpError, bad, readJson } from '../lib/respond.js';
import { checkPassword, hashPassword, passwordProblems } from '../lib/password.js';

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
export async function googleSignIn(request, env, _params, getDb) {
  const { credential } = await readJson(request);
  const profile = await verifyGoogleToken(credential, env);
  const db = await getDb();
  const users = db.collection('users');

  let user = await users.findOne({ google_sub: profile.sub });
  let isNew = false;

  if (!user) {
    // Same person coming back after we linked their old password account.
    if (profile.email) user = await users.findOne({ email: profile.email });
  }

  if (user) {
    const patch = { google_sub: profile.sub, last_login: new Date(), email_verified: true };
    if (profile.email && !user.email) patch.email = profile.email;
    const unset = {};
    // A password account nobody had proved the email of, now claimed by the
    // email's real owner through Google: drop that password, so whoever
    // signed up with someone else's address can't get back in with it.
    if (user.password_hash && !user.email_verified) unset.password_hash = '';
    await users.updateOne({ _id: user._id }, { $set: patch, ...(Object.keys(unset).length && { $unset: unset }) });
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

// ── Email and password ─────────────────────────────────────────────────

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;
const USERNAME = /^[a-z0-9_.]{3,20}$/;
const MAX_TRIES = 5;
const LOCK_MINUTES = 15;

const session = async (user, env, isNew) => ({
  status: 'success',
  token: await signSession(String(user._id), env),
  isNew,
  user: { id: String(user._id), username: user.username },
});

// POST /auth/register  { username, email, password }
export async function registerWithPassword(request, env, _params, getDb) {
  const body = await readJson(request);
  const email = String(body.email || '').trim().toLowerCase();
  const username = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!EMAIL.test(email)) throw bad('Enter a valid email address.');
  if (!USERNAME.test(username)) throw bad('Usernames are 3–20 characters: letters, numbers, _ and . only.');
  const problems = passwordProblems(password, { email, username });
  if (problems.length) throw bad(`Your password needs ${problems.join(', ')}.`);

  const db = await getDb();
  const users = db.collection('users');
  const [byEmail, byName] = await Promise.all([users.findOne({ email }), users.findOne({ username })]);
  if (byEmail) {
    throw new HttpError(
      409,
      byEmail.google_sub && !byEmail.password_hash
        ? 'This email already has a Koma account. Continue with Google instead.'
        : 'This email already has a Koma account. Log in instead.'
    );
  }
  if (byName) throw new HttpError(409, 'That username is taken. Try another.');

  const doc = {
    username,
    email,
    password_hash: await hashPassword(password),
    email_verified: false,
    created_at: new Date(),
    last_login: new Date(),
  };
  const inserted = await users.insertOne(doc);
  return session({ _id: inserted.insertedId, username }, env, true);
}

// POST /auth/login  { email, password }
// One answer for "no such email" and "wrong password", and a lock after
// five wrong tries in a row, so guessing is slow and tells nothing.
export async function loginWithPassword(request, env, _params, getDb) {
  const body = await readJson(request);
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!email || !password) throw bad('Enter your email and password.');

  const db = await getDb();
  const users = db.collection('users');
  const user = await users.findOne({ email });
  const wrong = new HttpError(401, 'That email and password don’t match.');

  if (!user) throw wrong;
  if (user.lock_until && new Date(user.lock_until) > new Date()) {
    const mins = Math.ceil((new Date(user.lock_until) - Date.now()) / 60000);
    throw new HttpError(429, `Too many wrong tries. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`);
  }
  if (!user.password_hash) {
    throw new HttpError(400, user.google_sub ? 'This account signs in with Google. Use Continue with Google.' : 'That email and password don’t match.');
  }

  if (!(await checkPassword(password, user.password_hash))) {
    const tries = Number(user.failed_logins || 0) + 1;
    const set = { failed_logins: tries >= MAX_TRIES ? 0 : tries };
    if (tries >= MAX_TRIES) set.lock_until = new Date(Date.now() + LOCK_MINUTES * 60000);
    await users.updateOne({ _id: user._id }, { $set: set });
    if (tries >= MAX_TRIES) throw new HttpError(429, `Too many wrong tries. Try again in ${LOCK_MINUTES} minutes.`);
    throw wrong;
  }

  await users.updateOne({ _id: user._id }, { $set: { last_login: new Date(), failed_logins: 0 }, $unset: { lock_until: '' } });
  return session(user, env, false);
}
