import { getDb } from '@/lib/server/db.js';
import { getOrCreateBusiness, listProducts } from '@/lib/business/ledger.js';
import * as reports from '@/lib/business/reports.js';

// The books for one shop, for the side panel of the test chat.
export async function GET(req) {
  const from = new URL(req.url).searchParams.get('from') || '923001234567';
  const db = await getDb();
  const b = await getOrCreateBusiness(db, from);
  return Response.json({
    shop: b,
    products: await listProducts(db, b.id),
    today: await reports.report(db, b.id, 'today'),
    receivables: await reports.dues(db, b.id, 'customer'),
    payables: await reports.dues(db, b.id, 'supplier'),
    cash: await reports.cashInHand(db, b.id),
    recent: await reports.recentTransactions(db, b.id, 10),
  });
}
