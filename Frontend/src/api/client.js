// One place that talks to the Flask backend.
// - adds the base URL and the JWT
// - turns error responses into readable Error messages
// - tells the app when the session has expired (401)

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
// Uploads and GIF search need storage and Klipy keys. A local Worker usually
// has neither, so local development can send just these to the deployed API
// (VITE_MEDIA_API_URL); everywhere else they go to the same API as the rest.
export const MEDIA_API_URL = import.meta.env.VITE_MEDIA_API_URL || API_BASE_URL;

const TOKEN_KEY = 'authToken';

export function getToken() {
  const token = (localStorage.getItem(TOKEN_KEY) || '').trim();
  return token && token !== 'null' && token !== 'undefined' ? token : '';
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export const SESSION_EXPIRED_EVENT = 'koma:session-expired';

export async function request(
  path,
  { method = 'GET', body, auth = false, authOptional = false, base = API_BASE_URL } = {}
) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  if (auth) {
    const token = getToken();
    if (!token) throw new ApiError('Log in to continue.', 401);
    headers.Authorization = `Bearer ${token}`;
  } else if (authOptional) {
    // Public route that answers more fully when it knows who is asking —
    // signed out is a valid answer, not an error.
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Can’t reach Koma right now. Check your connection.', 0);
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && auth) {
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
      throw new ApiError('Your session expired. Log in again.', 401);
    }
    const message =
      payload?.error || payload?.message || `Something went wrong (${response.status}).`;
    throw new ApiError(message, response.status);
  }

  return payload;
}

// ── Uploads ────────────────────────────────────────────────────────────
// Files go to the API (PUT /media/upload), which streams them into storage
// and answers with the file's URL. Photos are shrunk here first, and a video
// gets a poster frame uploaded beside it, because storage does neither.

const MAX_SIDE = 1600;

// Long side 1600px, WebP. GIFs keep their animation; anything that comes out
// bigger than it went in is sent as it was.
// `maxWidth` instead limits only the width: webtoon strips are meant to be
// very tall.
async function shrinkImage(file, maxWidth) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = maxWidth
      ? Math.min(1, maxWidth / bitmap.width)
      : Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82));
    return blob && blob.type === 'image/webp' && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

// A frame a little way in, 960px wide, as JPEG. Null if the browser can't
// decode the video (the upload still goes ahead without a poster).
function posterFrame(file) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    const src = URL.createObjectURL(file);
    const done = (blob) => {
      URL.revokeObjectURL(src);
      resolve(blob);
    };
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(Math.max(video.duration * 0.15, 0.5), Math.max(video.duration - 0.1, 0));
    };
    video.onseeked = () => {
      try {
        const scale = Math.min(1, 960 / Math.max(video.videoWidth, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => done(blob), 'image/jpeg', 0.8);
      } catch {
        done(null);
      }
    };
    video.onerror = () => done(null);
    setTimeout(() => done(null), 15000);
    video.src = src;
  });
}

function put(body, query, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `${MEDIA_API_URL}/media/upload?${query}`);
    xhr.setRequestHeader('Authorization', `Bearer ${getToken()}`);
    xhr.setRequestHeader('Content-Type', body.type);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* ignore */
      }
      if (xhr.status === 401) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      if (xhr.status >= 200 && xhr.status < 300 && data?.url) resolve(data);
      else reject(new ApiError(data?.error || 'Upload failed. Try again.', xhr.status));
    };
    xhr.onerror = () => reject(new ApiError('Upload failed. Check your connection.', 0));
    xhr.send(body);
  });
}

// kind: 'image' | 'video' | 'raw' (PDF). Resolves to the file's URL.
// `onProgress` gets 0–100.
// `keep` sends a photo exactly as it is (animated GIF / WebP would lose
// their animation going through the canvas).
export async function uploadMedia(file, kind, onProgress, { keep = false, maxWidth = 0 } = {}) {
  const body = kind === 'image' && !keep ? await shrinkImage(file, maxWidth) : file;
  const { url, key } = await put(body, `kind=${kind}`, onProgress);
  if (kind === 'video') {
    const poster = await posterFrame(file);
    if (poster) await put(poster, `kind=poster&for=${encodeURIComponent(key)}`).catch(() => {});
  }
  return url;
}
