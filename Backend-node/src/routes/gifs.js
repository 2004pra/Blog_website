// GET /gifs?q=<search>&page=<n>  — the GIF picker, backed by Klipy
// (what Discord, WhatsApp and Bluesky moved to when Google closed the Tenor
// API). The key stays here; the browser only sees a trimmed list.
// No database, so this costs almost no CPU.

import { requireAuth } from '../lib/auth.js';
import { HttpError } from '../lib/respond.js';

const PER_PAGE = 24;

// Klipy sizes each GIF as hd / md / sm / xs, each in gif / webp / mp4.
// Pick the first that exists from a preference list.
function pick(file, sizes, formats) {
  for (const size of sizes) {
    for (const format of formats) {
      const f = file?.[size]?.[format];
      if (f?.url) return { url: f.url, width: Number(f.width) || 0, height: Number(f.height) || 0 };
    }
  }
  return null;
}

// Klipy wants a stable id per person for its suggestions; a hash of ours,
// so it never sees a real account id.
async function customerId(userId) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`koma:${userId}`));
  return Array.from(new Uint8Array(digest).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function searchGifs(request, env) {
  const userId = await requireAuth(request, env);
  if (!env.KLIPY_API_KEY) throw new HttpError(503, 'GIFs are not set up yet.');

  const params = new URL(request.url).searchParams;
  const q = (params.get('q') || '').trim().slice(0, 60);
  const page = Math.max(1, Math.min(50, Number(params.get('page')) || 1));

  const url = new URL(`https://api.klipy.com/api/v1/${env.KLIPY_API_KEY}/gifs/${q ? 'search' : 'trending'}`);
  url.searchParams.set('page', String(page));
  url.searchParams.set('per_page', String(PER_PAGE));
  url.searchParams.set('customer_id', await customerId(userId));
  url.searchParams.set('content_filter', 'medium');
  if (q) url.searchParams.set('q', q);

  const res = await fetch(url, { cf: { cacheTtl: q ? 300 : 900, cacheEverything: true } });
  if (!res.ok) {
    console.error('Klipy failed', res.status, (await res.text().catch(() => '')).slice(0, 300));
    throw new HttpError(502, 'GIF search is having a moment. Try again.');
  }
  const body = await res.json();
  const list = body?.data?.data || body?.data || [];

  const gifs = (Array.isArray(list) ? list : [])
    .filter((g) => g && g.type !== 'ad')
    .map((g) => {
      const preview = pick(g.file, ['sm', 'xs', 'md'], ['webp', 'gif']);
      // The file a profile links to for good: animated WebP where Klipy has
      // it (a fraction of the GIF's size), medium size is plenty for a
      // photo or cover.
      const full = pick(g.file, ['md', 'hd'], ['webp', 'gif']);
      if (!preview || !full) return null;
      return { id: String(g.id ?? g.slug), title: g.title || '', preview: preview.url, url: full.url, width: full.width, height: full.height };
    })
    .filter(Boolean);

  return { gifs, page, has_next: Boolean(body?.data?.has_next ?? gifs.length === PER_PAGE) };
}
