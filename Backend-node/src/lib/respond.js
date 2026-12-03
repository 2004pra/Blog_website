// JSON responses, CORS and the error type routes throw.

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const bad = (message) => new HttpError(400, message);
export const unauthorized = (message = 'Token missing') => new HttpError(401, message);
export const forbidden = (message = 'Unauthorized') => new HttpError(403, message);
export const notFound = (message = 'Not found') => new HttpError(404, message);

// The frontend only ever reads `error` or `message`, so keep both shapes available.
export function json(body, status = 200, origin = '*') {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...corsHeaders(origin),
    },
  });
}

export function corsHeaders(origin) {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-headers': 'Content-Type, Authorization',
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

// Echo back the caller's origin when it is on the allow list, so credentials and
// browsers behave. ALLOWED_ORIGINS = "*" keeps Flask's permissive behaviour.
export function resolveOrigin(request, env) {
  const requestOrigin = request.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS || '*').split(',').map((o) => o.trim());
  if (allowed.includes('*') || !requestOrigin) return '*';
  if (allowed.includes(requestOrigin)) return requestOrigin;
  // Any local dev server port (Vite moves off 5173 when it's taken)
  if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(requestOrigin)) return requestOrigin;
  return allowed[0];
}

export async function readJson(request) {
  try {
    return (await request.json()) || {};
  } catch {
    return {};
  }
}
