// Passwords: rules, hashing and checking.
//
// Hashing is PBKDF2-SHA256 through WebCrypto, which Workers run natively
// (bcrypt in JavaScript is far too slow for the CPU budget). 100,000
// iterations is the most Workers allow. Stored as
//   pbkdf2_sha256$<iterations>$<salt b64>$<hash b64>
// so the cost can be raised later without breaking older hashes.

const ITERATIONS = 100000;
const enc = new TextEncoder();

const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await derive(password, salt, ITERATIONS);
  return `pbkdf2_sha256$${ITERATIONS}$${b64(salt)}$${b64(bits)}`;
}

// Constant-time compare, so timing never hints how much matched.
function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function checkPassword(password, stored) {
  const [scheme, iter, salt, hash] = String(stored || '').split('$');
  if (scheme !== 'pbkdf2_sha256' || !salt || !hash) return false;
  const bits = await derive(password, unb64(salt), Number(iter));
  return same(new Uint8Array(bits), unb64(hash));
}

// Passwords people pick first; a real list is much longer, these are the
// ones that also pass the character rules.
const COMMON = new Set([
  'password1!', 'password123!', 'p@ssw0rd123', 'qwerty123!', 'welcome123!', 'admin@1234', 'letmein123!',
  'iloveyou123!', 'abc@123456', 'passw0rd!23', 'naruto@1234', 'onepiece@123', 'india@12345',
]);

// The rules, also shown live on the sign-up form (keep the two in step).
// Returns a list of what's wrong; empty means fine.
export function passwordProblems(password, { email = '', username = '' } = {}) {
  const p = String(password || '');
  const problems = [];
  if (p.length < 10) problems.push('at least 10 characters');
  if (p.length > 128) problems.push('at most 128 characters');
  if (!/[a-z]/.test(p)) problems.push('a lowercase letter');
  if (!/[A-Z]/.test(p)) problems.push('an uppercase letter');
  if (!/[0-9]/.test(p)) problems.push('a number');
  if (!/[^A-Za-z0-9]/.test(p)) problems.push('a symbol');
  if (/\s/.test(p)) problems.push('no spaces');
  const lower = p.toLowerCase();
  const local = email.split('@')[0].toLowerCase();
  if ((local.length >= 3 && lower.includes(local)) || (username.length >= 3 && lower.includes(username.toLowerCase()))) {
    problems.push('not your username or email');
  }
  if (/(.)\1\1\1/.test(p)) problems.push('no character 4 times in a row');
  if (COMMON.has(lower)) problems.push('not a common password');
  return problems;
}
