// Media files (photos, videos, PDFs, video posters) live in a private
// Backblaze B2 bucket. The browser never talks to B2: uploads come through
// PUT /media/upload and files are served from GET /media/<key>, both here.
//
// That keeps the database free of storage URLs — it stores
// https://<this worker>/media/<key> — so moving to another S3-style store
// (Cloudflare R2, say) means changing this file and copying the files,
// nothing else. Downloads from B2 to Cloudflare don't count against B2's
// free download allowance.
//
// CPU: signing a request is a few HMACs, and the file bytes are streamed
// through untouched, so both routes stay well inside the free plan's budget.

import { AwsClient } from 'aws4fetch';
import { requireAuth } from './auth.js';
import { HttpError, bad, corsHeaders } from './respond.js';

const MB = 1024 * 1024;

// What may be uploaded, how big, and as what.
const KINDS = {
  image: { max: 10 * MB, types: /^image\/(jpeg|png|webp|gif|avif)$/ },
  // Room above the site's 40 MB cap for older, bigger files; Workers takes 100 MB at most.
  video: { max: 95 * MB, types: /^video\/(mp4|webm|quicktime|x-m4v|3gpp)$/ },
  raw: { max: 15 * MB, types: /^application\/pdf$/ },
  poster: { max: 2 * MB, types: /^image\/(jpeg|webp)$/ },
};

const EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'video/3gpp': '3gp',
  'application/pdf': 'pdf',
};

// Folder per kind: i/ photos, v/ videos, f/ files. Posters sit next to their
// video as "<video key>.jpg", so the frontend can find one from the other.
const FOLDER = { image: 'i', video: 'v', raw: 'f' };

let client;
function b2(env) {
  if (!env.B2_KEY_ID || !env.B2_APP_KEY) throw new HttpError(503, 'Uploads are not set up yet.');
  if (!client) {
    client = new AwsClient({
      accessKeyId: env.B2_KEY_ID,
      secretAccessKey: env.B2_APP_KEY,
      service: 's3',
      region: env.B2_REGION,
    });
  }
  return client;
}

const objectUrl = (env, key) => `https://${env.B2_BUCKET}.${env.B2_ENDPOINT}/${key.split('/').map(encodeURIComponent).join('/')}`;

const randomId = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  return Date.now().toString(36) + Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 12);
};

// PUT /media/upload?kind=image|video|raw|poster[&for=<video key>]
// Body: the file itself, with its Content-Type. Answers { url, key }.
export async function uploadMedia(request, env) {
  const userId = await requireAuth(request, env);
  const params = new URL(request.url).searchParams;
  const kind = params.get('kind');
  const rule = KINDS[kind];
  if (!rule) throw bad('Unknown upload kind');

  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!rule.types.test(type)) throw bad('That file type isn’t supported');

  const size = Number(request.headers.get('content-length'));
  if (!size) throw bad('Empty upload');
  if (size > rule.max) throw new HttpError(413, `Files of this kind can be up to ${rule.max / MB} MB`);

  let key;
  if (kind === 'poster') {
    // Only for your own video, and only right beside it.
    const of = params.get('for') || '';
    if (!new RegExp(`^v/${userId}/[a-z0-9]+\\.[a-z0-9]+$`).test(of)) throw bad('Poster needs its video');
    key = `${of}.jpg`;
  } else {
    key = `${FOLDER[kind]}/${userId}/${randomId()}.${EXT[type] || 'bin'}`;
  }

  // Stream straight through; FixedLengthStream gives B2 the Content-Length
  // an S3 PUT needs without holding the file in memory.
  const { readable, writable } = new FixedLengthStream(size);
  request.body.pipeTo(writable).catch(() => {});

  const res = await b2(env).fetch(objectUrl(env, key), {
    method: 'PUT',
    headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable' },
    body: readable,
  });
  if (!res.ok) {
    console.error('B2 upload failed', res.status, await res.text().catch(() => ''));
    throw new HttpError(502, 'Upload failed. Try again.');
  }

  const origin = new URL(request.url).origin;
  return { url: `${origin}/media/${key}`, key };
}

// POST /media/import  { url }
// Keeps a copy of a GIF picked from Klipy, so a profile photo or cover never
// breaks if Klipy drops or moves the file. Only Klipy's own media hosts.
const IMPORT_HOSTS = /(^|\.)klipy\.com$/;

export async function importMedia(request, env) {
  const userId = await requireAuth(request, env);
  let source;
  try {
    source = new URL((await request.json()).url);
  } catch {
    throw bad('Missing url');
  }
  if (source.protocol !== 'https:' || !IMPORT_HOSTS.test(source.hostname)) throw bad('Only Klipy GIFs can be imported');

  const res = await fetch(source.toString());
  if (!res.ok) throw new HttpError(502, 'Couldn’t fetch that GIF');
  const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!/^image\/(gif|webp)$/.test(type)) throw bad('That isn’t a GIF');
  const body = await res.arrayBuffer();
  if (body.byteLength > KINDS.image.max) throw new HttpError(413, 'That GIF is too big');

  const key = `i/${userId}/${randomId()}.${EXT[type]}`;
  const put = await b2(env).fetch(objectUrl(env, key), {
    method: 'PUT',
    headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable' },
    body,
  });
  if (!put.ok) {
    console.error('B2 import failed', put.status, await put.text().catch(() => ''));
    throw new HttpError(502, 'Couldn’t save that GIF. Try again.');
  }
  return { url: `${new URL(request.url).origin}/media/${key}`, key };
}

// GET|HEAD /media/<key> — public. Range requests pass through so videos can
// seek; browsers keep the file for a year (keys never change content).
const PASS_UP = ['range', 'if-none-match', 'if-modified-since'];
const PASS_DOWN = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified'];

export async function serveMedia(request, env, key, origin) {
  if (!/^(i|v|f)\/[a-f0-9]{24}\/[a-z0-9]+\.[a-z0-9]+(\.jpg)?$/.test(key)) {
    return new Response('Not found', { status: 404 });
  }

  const headers = {};
  for (const h of PASS_UP) {
    const v = request.headers.get(h);
    if (v) headers[h] = v;
  }
  const res = await b2(env).fetch(objectUrl(env, key), { method: request.method, headers });

  const out = new Headers(corsHeaders(origin));
  if (res.ok || res.status === 304) {
    for (const h of PASS_DOWN) {
      const v = res.headers.get(h);
      if (v) out.set(h, v);
    }
    out.set('cache-control', 'public, max-age=31536000, immutable');
    if (!out.has('accept-ranges')) out.set('accept-ranges', 'bytes');
    // PDFs open in the browser rather than download as "<random>.pdf".
    if (key.startsWith('f/')) out.set('content-disposition', 'inline');
    return new Response(request.method === 'HEAD' ? null : res.body, { status: res.status, headers: out });
  }
  if (res.status === 404) return new Response('Not found', { status: 404, headers: out });
  console.error('B2 read failed', res.status, key);
  return new Response('Media unavailable', { status: 502, headers: out });
}
