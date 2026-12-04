// Small helpers shared across the app.

// Join class names, skipping falsy values: cn('a', cond && 'b')
export function cn(...parts) {
  return parts.filter(Boolean).join(' ');
}

// The Flask backend returns dates like "2026-04-12 10:22:33.123456" (UTC, no zone).
// Parse them as UTC so "just now" is really just now in every timezone.
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  let text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2} \d/.test(text)) text = text.replace(' ', 'T');
  text = text.replace(/(\.\d{3})\d+/, '$1');
  if (/T\d{2}:\d{2}/.test(text) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(text)) text += 'Z';
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function timestamp(value) {
  return parseDate(value)?.getTime() ?? 0;
}

// "now", "5m", "3h", "2d", "Mar 4", "Mar 4, 2025"
export function timeAgo(value) {
  const date = parseDate(value);
  if (!date) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 45) return 'now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export function fullDate(value) {
  const date = parseDate(value);
  return date
    ? date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : '';
}

// 1234 → "1.2K"
export function compact(n) {
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(
    Number(n) || 0
  );
}

export function plural(n, word, pluralWord = `${word}s`) {
  return `${compact(n)} ${Number(n) === 1 ? word : pluralWord}`;
}

export function fileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(totalSeconds) {
  if (!Number.isFinite(totalSeconds)) return '0:00';
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Only these three poster widths — every distinct width is another derived image
// Cloudinary stores and bills for, so new call sites must reuse one of them.
// Two poster sizes, not three: every distinct size is another file
// Cloudinary generates and stores per video.
export const THUMB = {
  small: 480, // sidebar rows, up-next list, marquee, blurred backdrops
  card: 960, // feed and grid cards
  full: 960, // players and hero banners (same file as card)
};

// Cloudinary tricks: a poster frame and a size/quality-tuned stream from the same URL.
export function videoThumbnail(url = '', width = THUMB.card) {
  if (!url) return '';
  if (url.includes('/upload/')) {
    const withTransform = url.replace(
      '/upload/',
      `/upload/so_15p,w_${width},h_${Math.round((width * 9) / 16)},c_fill,q_auto/`
    );
    return withTransform.replace(/\.[^/.]+$/, '.jpg');
  }
  return url.replace(/\.[^/.]+$/, '.jpg');
}

// Only two stream versions exist, and both are ones the old site already
// generated. Each extra version is another file Cloudinary stores, transcodes
// and counts against the plan — and q_auto:best came out *bigger* than the
// upload (30.8 MB -> 34.9 MB), so it is gone. "auto" picks by screen: phones
// get the 854px data-saver stream, larger screens the 1280px one.
const STREAMS = {
  high: 'q_auto:good,f_auto,w_1280,c_limit',
  saver: 'q_auto:eco,f_auto,w_854,c_limit',
};

// Uploads since compression arrived live in "koma/" and were already
// shrunk on the way in — play that file as is, no second copy.
export function isCompressedUpload(url = '') {
  return /\/upload\/(v\d+\/)?koma\//.test(url);
}

export function videoStream(url = '', quality = 'auto') {
  if (!url || !url.includes('/upload/') || isCompressedUpload(url)) return url;
  const small = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767.98px)').matches;
  const preset = STREAMS[quality] || (small ? STREAMS.saver : STREAMS.high);
  return url.replace('/upload/', `/upload/${preset}/`);
}

// Stable colour for letter avatars and profile banners, picked from the name.
// Two shades of one muted hue each, so avatars read as ink rather than candy.
const PALETTES = [
  ['#7a4a33', '#8f5a3e'],
  ['#3f5a4a', '#4c6b58'],
  ['#4a506b', '#5a6180'],
  ['#6b4a55', '#805a66'],
  ['#5e5a3f', '#726d4c'],
  ['#45555f', '#546772'],
];

export function paletteFor(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTES[hash % PALETTES.length];
}
