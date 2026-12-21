import { getDb } from '@/lib/server/db.js';
import { getOrCreateBusiness, listProducts } from '@/lib/business/ledger.js';
import * as reports from '@/lib/business/reports.js';
import { shopFrom } from '@/lib/server/session.js';

// The books of the shop in the session cookie, for the side panel. Only the fields it shows.
export async function GET(req) {
  const from = shopFrom(req);
  if (!from) return Response.json({ error: 'not signed in' }, { status: 401 });
  const db = await getDb();
  const b = await getOrCreateBusiness(db, from);
  const recent = await reports.recentTransactions(db, b.id, 10);
  return Response.json({
    products: (await listProducts(db, b.id)).map(p => ({
      id: p.id, name: p.name, unit: p.unit, stock_qty: p.stock_qty, avg_cost: p.avg_cost, low_stock_at: p.low_stock_at,
    })),
    today: await reports.report(db, b.id, 'today'),
    receivables: (await reports.dues(db, b.id, 'customer')).map(({ name, balance }) => ({ name, balance })),
    payables: (await reports.dues(db, b.id, 'supplier')).map(({ name, balance }) => ({ name, balance })),
    cash: await reports.cashInHand(db, b.id),
    recent: recent.map(t => ({
      id: t.id, kind: t.kind, payment_mode: t.payment_mode, product: t.product, quantity: t.quantity,
      unit: t.unit, category: t.category, party: t.party, amount: t.amount, voided_at: t.voided_at,
    })),
  });
}
