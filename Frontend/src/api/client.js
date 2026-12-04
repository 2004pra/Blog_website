// One place that talks to the Flask backend.
// - adds the base URL and the JWT
// - turns error responses into readable Error messages
// - tells the app when the session has expired (401)

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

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
  { method = 'GET', body, auth = false, authOptional = false } = {}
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
    response = await fetch(`${API_BASE_URL}${path}`, {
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

// Signed upload straight to Cloudinary (the backend only signs the request).
// Reports progress through onProgress(0–100).
// One signed upload. Progress sits at 100 while Cloudinary compresses.
async function sendToCloudinary(file, kind, onProgress, plain) {
  const query = `?kind=${kind}${plain ? '&plain=1' : ''}`;
  const signature = await request(`/get-signature${query}`, { auth: true });

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signature.api_key);
  form.append('signature', signature.signature);
  // Exactly the params the Worker signed (timestamp, and folder +
  // transformation when compressing) — anything else breaks the signature.
  Object.entries(signature.params || { timestamp: signature.timestamp }).forEach(([key, value]) =>
    form.append(key, value)
  );

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${signature.cloud_name}/${kind}/upload`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.upload.onload = () => onProgress?.(100);
    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* ignore */
      }
      if (xhr.status >= 200 && xhr.status < 300 && data?.secure_url) resolve(data.secure_url);
      else reject(new ApiError(data?.error?.message || 'Upload failed. Try again.', xhr.status));
    };
    xhr.onerror = () => reject(new ApiError('Upload failed. Check your connection.', 0));
    xhr.send(form);
  });
}

// Uploads are compressed by Cloudinary on the way in (see the Worker's
// /get-signature). If it ever refuses that — a 4xx about the transformation
// — upload the file as it is rather than fail. `onProgress` gets 0–100.
export async function uploadToCloudinary(file, kind, onProgress) {
  try {
    return await sendToCloudinary(file, kind, onProgress, false);
  } catch (err) {
    const rejected = err?.status >= 400 && err?.status < 500 && err.status !== 401;
    if (kind === 'raw' || !rejected) throw err;
    onProgress?.(0);
    return sendToCloudinary(file, kind, onProgress, true);
  }
}
