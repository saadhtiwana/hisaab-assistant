import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.SESSION_SECRET = 'test-secret-that-is-at-least-32-characters';
const { sign, verify, tokenMatches } = await import('../lib/server/session.js');
const { rateLimit } = await import('../lib/server/rateLimit.js');
const { messageSchema } = await import('../lib/server/schemas.js');

test('session token round-trips and rejects tampering and expiry', () => {
  const t = sign('923001234567', 0);
  assert.equal(verify(t, 0), '923001234567');
  assert.equal(verify(t.replace('923001234567', '923009999999'), 0), null);
  assert.equal(verify(t + 'x', 0), null);
  assert.equal(verify(t, 8 * 24 * 3600 * 1000), null);
  assert.equal(verify('', 0), null);
});

test('admin token comparison', () => {
  assert.equal(tokenMatches('abc', 'abc'), true);
  assert.equal(tokenMatches('abd', 'abc'), false);
  assert.equal(tokenMatches(undefined, 'abc'), false);
  assert.equal(tokenMatches('abc', undefined), false);
});

test('rate limit allows the budget then refuses until the window resets', () => {
  const opts = { limit: 3, windowMs: 1000, now: 0 };
  for (let i = 0; i < 3; i++) assert.equal(rateLimit('k', opts).ok, true);
  assert.equal(rateLimit('k', opts).ok, false);
  assert.equal(rateLimit('k', { ...opts, now: 1000 }).ok, true);
});

test('message schema accepts good input and rejects bad input', () => {
  assert.equal(messageSchema.safeParse({ text: 'cheeni kitni bachi hai?' }).success, true);
  assert.equal(messageSchema.safeParse({ text: 12345 }).success, false);
  assert.equal(messageSchema.safeParse({}).success, false);
  assert.equal(messageSchema.safeParse({ text: 'a'.repeat(501) }).success, false);
  assert.equal(messageSchema.safeParse({ text: 'hi', from: '923001234567' }).success, false);
  assert.equal(messageSchema.safeParse({ audioBase64: 'AAAA', mime: 'text/html' }).success, false);
});
