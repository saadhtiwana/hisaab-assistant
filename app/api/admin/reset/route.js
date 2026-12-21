import { getDb } from '@/lib/server/db.js';
import { tokenMatches } from '@/lib/server/session.js';

// Wipes every shop's books. Admin only: called with curl, never from the browser.
export async function POST(req) {
  // Checked here as well as in proxy.js, so a proxy bypass (CVE-2025-29927) is not enough.
  if (!tokenMatches(req.headers.get('x-admin-token'), process.env.ADMIN_TOKEN)) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  const db = await getDb();
  await db.exec('TRUNCATE messages, transactions, parties, products, businesses RESTART IDENTITY CASCADE');
  return Response.json({ ok: true });
}
