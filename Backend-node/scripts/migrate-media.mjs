// One-off: copy every file still on Cloudinary into our own storage and point
// the database at the new URLs.
//
//   node scripts/migrate-media.mjs          dry run: lists what would move
//   node scripts/migrate-media.mjs --run    copies and rewrites
//
// Reads MONGO_URI and SECRET_KEY from .dev.vars. Files go up through the live
// API's PUT /media/upload, signed in as each file's owner, so keys and
// checks are exactly what a normal upload gets — no storage keys needed here.
// Video posters are taken from Cloudinary once and stored beside the video.
// Safe to run again: only Cloudinary URLs are touched.

import fs from 'node:fs';
import { MongoClient } from 'mongodb';
import { SignJWT } from 'jose';

const API = process.env.KOMA_API || 'https://koma-api.prashant37364.workers.dev';
const RUN = process.argv.includes('--run');
const CLOUD = /^https:\/\/res\.cloudinary\.com\//;

const vars = Object.fromEntries(
  fs
    .readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]])
);

const secret = new TextEncoder().encode(vars.SECRET_KEY);
const tokens = {};
const tokenFor = async (userId) =>
  (tokens[userId] ||= await new SignJWT({ user_id: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('2h')
    .sign(secret));

const done = new Map(); // old URL -> new URL
let moved = 0;
let failed = 0;

// Cloudinary poster for an old video: the same frame the site showed before.
const posterOf = (url) =>
  url.replace('/upload/', '/upload/so_15p,w_960,c_limit,q_auto/').replace(/\.[^/.]+$/, '.jpg');

async function put(body, type, query, userId) {
  const res = await fetch(`${API}/media/upload?${query}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${await tokenFor(userId)}`, 'Content-Type': type },
    body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${res.status} ${data.error || ''}`);
  return data;
}

const TYPES = { image: /^image\//, video: /^video\//, raw: /^application\/pdf/ };

async function copy(url, kind, userId) {
  if (!url || !CLOUD.test(url)) return url;
  if (done.has(url)) return done.get(url);
  if (!RUN) {
    console.log(`  would move  ${kind.padEnd(5)} ${url}`);
    done.set(url, url);
    return url;
  }
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Cloudinary ${res.status}`);
    let type = (res.headers.get('content-type') || '').split(';')[0];
    if (kind === 'raw') type = 'application/pdf';
    if (!TYPES[kind].test(type)) throw new Error(`unexpected type ${type}`);
    const body = Buffer.from(await res.arrayBuffer());
    const { url: next, key } = await put(body, type, `kind=${kind}`, userId);

    if (kind === 'video') {
      const p = await fetch(posterOf(url));
      if (p.ok) {
        await put(Buffer.from(await p.arrayBuffer()), 'image/jpeg', `kind=poster&for=${encodeURIComponent(key)}`, userId).catch(
          (e) => console.warn(`  poster failed for ${url}: ${e.message}`)
        );
      }
    }
    console.log(`  moved ${kind.padEnd(5)} ${(body.length / 1048576).toFixed(1)} MB  ${url}\n        -> ${next}`);
    done.set(url, next);
    moved += 1;
    return next;
  } catch (e) {
    console.warn(`  FAILED ${url}: ${e.message}`);
    failed += 1;
    return url; // left as it is; a rerun tries again
  }
}

const client = new MongoClient(vars.MONGO_URI);
await client.connect();
const db = client.db('blog_app');

const save = (coll, _id, set) => (RUN && Object.keys(set).length ? db.collection(coll).updateOne({ _id }, { $set: set }) : null);

console.log(RUN ? 'Copying…' : 'Dry run (add --run to copy):');

console.log('\nVideos');
for (const v of await db.collection('videos').find({ video_url: CLOUD }).toArray()) {
  const next = await copy(v.video_url, 'video', String(v.user_id));
  if (next !== v.video_url) await save('videos', v._id, { video_url: next });
}

console.log('\nPosts');
for (const p of await db.collection('posts').find({ $or: [{ images: CLOUD }, { 'files.url': CLOUD }] }).toArray()) {
  const owner = String(p.user_id);
  const set = {};
  if (Array.isArray(p.images) && p.images.some((u) => CLOUD.test(u))) {
    set.images = [];
    for (const u of p.images) set.images.push(await copy(u, 'image', owner));
  }
  if (Array.isArray(p.files) && p.files.some((f) => CLOUD.test(f?.url))) {
    set.files = [];
    for (const f of p.files) set.files.push({ ...f, url: await copy(f.url, 'raw', owner) });
  }
  await save('posts', p._id, set);
}

console.log('\nProfiles');
for (const p of await db.collection('profiles').find({ $or: [{ profile_pic_url: CLOUD }, { banner_url: CLOUD }] }).toArray()) {
  const owner = String(p.user_id);
  const set = {};
  for (const field of ['profile_pic_url', 'banner_url']) {
    if (CLOUD.test(p[field] || '')) {
      const next = await copy(p[field], 'image', owner);
      if (next !== p[field]) set[field] = next;
    }
  }
  await save('profiles', p._id, set);
}

console.log('\nCommunities');
for (const c of await db.collection('communities').find({ $or: [{ avatar_url: CLOUD }, { banner_url: CLOUD }] }).toArray()) {
  const owner = String(c.owner_id);
  const set = {};
  for (const field of ['avatar_url', 'banner_url']) {
    if (CLOUD.test(c[field] || '')) {
      const next = await copy(c[field], 'image', owner);
      if (next !== c[field]) set[field] = next;
    }
  }
  await save('communities', c._id, set);
}

await client.close();
console.log(RUN ? `\nDone: ${moved} moved, ${failed} failed.` : `\n${done.size} files would move.`);
