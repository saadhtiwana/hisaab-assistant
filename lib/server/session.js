import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'hisaab_session';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET must be set (32+ chars)');
  return s;
}

const mac = data => createHmac('sha256', secret()).update(data).digest('base64url');

/** "<shop>.<expiry>.<hmac>": the browser can read it but cannot forge or extend it. */
export function sign(shop, now = Date.now()) {
  const data = `${shop}.${Math.floor(now / 1000) + MAX_AGE}`;
  return `${data}.${mac(data)}`;
}

/** Returns the shop number, or null if the token is missing, tampered with or expired. */
export function verify(token, now = Date.now()) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [shop, exp, sig] = parts;
  const expected = Buffer.from(mac(`${shop}.${exp}`));
  const given = Buffer.from(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  if (Number(exp) * 1000 < now) return null;
  return /^\d{12}$/.test(shop) ? shop : null;
}

export const newShopNumber = () => '92300' + String(randomInt(0, 1e7)).padStart(7, '0');

export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: MAX_AGE,
};

/** The shop this request belongs to, from the signed cookie. Never from the request body. */
export const shopFrom = req => verify(req.cookies.get(COOKIE)?.value);

/** Cookie-authenticated POSTs must come from our own pages (CSRF defence on top of SameSite). */
export function sameOrigin(req) {
  const origin = req.headers.get('origin');
  return !origin || origin === new URL(req.url).origin;
}

/** Constant-time comparison for the admin token. */
export function tokenMatches(given, expected) {
  if (!given || !expected) return false;
  const a = Buffer.from(given), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
