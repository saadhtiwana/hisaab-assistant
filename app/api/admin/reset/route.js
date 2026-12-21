import { getDb } from '@/lib/server/db.js';

// Wipes every shop's books. The admin check happens in proxy.js.
export async function POST() {
  const db = await getDb();
  await db.exec('TRUNCATE messages, transactions, parties, products, businesses RESTART IDENTITY CASCADE');
  return Response.json({ ok: true });
}
