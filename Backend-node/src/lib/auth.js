import { SignJWT, jwtVerify, createRemoteJWKSet } from 'jose';
import { unauthorized } from './respond.js';

const SESSION_DAYS = 7;

// ── Our own session tokens ────────────────────────────────────────────────
// Same shape Flask issues ({ user_id, exp }, HS256), so the frontend's existing
// token handling keeps working unchanged.

export async function signSession(userId, env) {
  const secret = new TextEncoder().encode(env.SECRET_KEY);
  return new SignJWT({ user_id: String(userId) })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret);
}

export async function requireAuth(request, env) {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw unauthorized('Token missing');

  try {
    const secret = new TextEncoder().encode(env.SECRET_KEY);
    const { payload } = await jwtVerify(token, secret, { algorithms: ['HS256'] });
    if (!payload.user_id) throw new Error('no subject');
    return String(payload.user_id);
  } catch {
    throw unauthorized('Invalid token');
  }
}

// Same as requireAuth, but a missing or bad token is not an error — it just
// means "signed out". Used by public reads that get richer when you're known
// (e.g. whether you already liked a post).
export async function optionalAuth(request, env) {
  try {
    return await requireAuth(request, env);
  } catch {
    return null;
  }
}

// ── Google Sign-In ────────────────────────────────────────────────────────
// Verifying Google's ID token is a signature check against their public keys.
// The keys are fetched over the network (which costs no CPU time) and cached,
// and the verification itself runs in native crypto — a few milliseconds, well
// inside the Workers free-plan budget. This is why we can drop bcrypt.

const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export async function verifyGoogleToken(credential, env) {
  if (!credential) throw unauthorized('Missing Google credential');
  if (!env.GOOGLE_CLIENT_ID) throw unauthorized('Google sign-in is not configured');

  let payload;
  try {
    ({ payload } = await jwtVerify(credential, GOOGLE_JWKS, {
      issuer: GOOGLE_ISSUERS,
      audience: env.GOOGLE_CLIENT_ID,
    }));
  } catch {
    throw unauthorized('Could not verify that Google account');
  }

  if (!payload.email_verified) throw unauthorized('That Google email is not verified');

  return {
    sub: payload.sub, // Google's stable id for this account
    email: payload.email,
    name: payload.name || '',
    picture: payload.picture || '',
  };
}
