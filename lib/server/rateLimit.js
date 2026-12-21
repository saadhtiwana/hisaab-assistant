// shortcut: counts live in this server instance's memory, so each Vercel instance has its own
// budget and a cold start resets it. Move to a shared store (Upstash Redis, Vercel KV) if abuse
// becomes real.
const hits = new Map();

/** Fixed window: at most `limit` calls per `windowMs` for one key. */
export function rateLimit(key, { limit = 20, windowMs = 60_000, now = Date.now() } = {}) {
  let entry = hits.get(key);
  if (!entry || now >= entry.reset) {
    entry = { count: 0, reset: now + windowMs };
    hits.set(key, entry);
  }
  entry.count++;
  if (hits.size > 10_000) for (const [k, v] of hits) if (now >= v.reset) hits.delete(k);
  return { ok: entry.count <= limit, remaining: Math.max(0, limit - entry.count), retryAfter: Math.ceil((entry.reset - now) / 1000) };
}

export const clientIp = req => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
