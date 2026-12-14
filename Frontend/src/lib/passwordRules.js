// The password rules, shown live on the sign-up form. The API checks the
// same ones (Backend-node/src/lib/password.js) — keep the two in step.
export function passwordChecks(password = '', { email = '', username = '' } = {}) {
  const p = password;
  const lower = p.toLowerCase();
  const local = email.split('@')[0].toLowerCase();
  return [
    { label: 'At least 10 characters', ok: p.length >= 10 && p.length <= 128 },
    { label: 'An uppercase and a lowercase letter', ok: /[a-z]/.test(p) && /[A-Z]/.test(p) },
    { label: 'A number', ok: /[0-9]/.test(p) },
    { label: 'A symbol, like ! @ # $', ok: /[^A-Za-z0-9\s]/.test(p) },
    { label: 'No spaces, nothing 4 times in a row', ok: p.length > 0 && !/\s/.test(p) && !/(.)\1\1\1/.test(p) },
    {
      label: 'Not your username or email',
      ok: p.length > 0 && !(local.length >= 3 && lower.includes(local)) && !(username.length >= 3 && lower.includes(username.toLowerCase())),
    },
  ];
}
