// Read-only questions about the books. Balances and totals are always computed from
// the ledger, so they can never drift away from the entries.
import { nums } from '../db/index.js';

const TZ_OFFSET_MIN = 5 * 60; // Pakistan Standard Time, UTC+5, no daylight saving

/** Start and end (UTC) of today / yesterday / this week / this month in Pakistan time. */
export function periodRange(period, now = new Date()) {
  const local = new Date(now.getTime() + TZ_OFFSET_MIN * 60000);
  const startLocal = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
  let start = startLocal, end = new Date(startLocal.getTime() + 86400000);
  if (period === 'yesterday') { end = startLocal; start = new Date(startLocal.getTime() - 86400000); }
  if (period === 'week') start = new Date(startLocal.getTime() - 6 * 86400000);
  if (period === 'month') start = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1));
  const toUtc = d => new Date(d.getTime() - TZ_OFFSET_MIN * 60000);
  return { start: toUtc(start), end: toUtc(end) };
}

export async function report(db, bid, period = 'today', now = new Date()) {
  const { start, end } = periodRange(period, now);
  const r = nums((await db.query(
    `SELECT
       COALESCE(SUM(amount) FILTER (WHERE kind = 'sale'), 0) AS sales,
       COALESCE(SUM(amount) FILTER (WHERE kind = 'sale' AND payment_mode = 'credit'), 0) AS credit_sales,
       COUNT(*) FILTER (WHERE kind = 'sale') AS sale_count,
       COALESCE(SUM(cogs) FILTER (WHERE kind = 'sale'), 0) AS cogs,
       COALESCE(SUM(amount) FILTER (WHERE kind = 'purchase'), 0) AS purchases,
       COALESCE(SUM(amount) FILTER (WHERE kind = 'expense'), 0) AS expenses,
       COALESCE(SUM(amount) FILTER (WHERE kind = 'payment_in'), 0) AS received
     FROM transactions WHERE business_id = $1 AND voided_at IS NULL AND created_at >= $2 AND created_at < $3`,
    [bid, start.toISOString(), end.toISOString()])).rows[0], 'sales', 'credit_sales', 'sale_count', 'cogs', 'purchases', 'expenses', 'received');
  const top = (await db.query(
    `SELECT p.name, SUM(t.amount) AS amount FROM transactions t JOIN products p ON p.id = t.product_id
     WHERE t.business_id = $1 AND t.kind = 'sale' AND t.voided_at IS NULL AND t.created_at >= $2 AND t.created_at < $3
     GROUP BY p.name ORDER BY 2 DESC LIMIT 1`, [bid, start.toISOString(), end.toISOString()])).rows[0];
  const grossProfit = r.sales - r.cogs;
  return { period, ...r, grossProfit, netProfit: grossProfit - r.expenses, topProduct: top ? top.name : null };
}

export async function dues(db, bid, kind = 'customer') {
  const rows = (await db.query(
    `SELECT pa.id, pa.name,
       COALESCE(SUM(CASE WHEN t.kind IN ('sale','purchase') AND t.payment_mode = 'credit' THEN t.amount END), 0)
     - COALESCE(SUM(CASE WHEN t.kind IN ('payment_in','payment_out') THEN t.amount END), 0) AS balance
     FROM parties pa LEFT JOIN transactions t ON t.party_id = pa.id AND t.voided_at IS NULL
     WHERE pa.business_id = $1 AND pa.kind = $2
     GROUP BY pa.id, pa.name ORDER BY balance DESC`, [bid, kind])).rows.map(r => nums(r, 'balance'));
  return rows.filter(r => Math.abs(r.balance) >= 0.01);
}

export async function cashInHand(db, bid) {
  const r = (await db.query(
    `SELECT
       COALESCE(SUM(amount) FILTER (WHERE kind = 'sale' AND payment_mode = 'cash'), 0)
     + COALESCE(SUM(amount) FILTER (WHERE kind = 'payment_in'), 0)
     - COALESCE(SUM(amount) FILTER (WHERE kind = 'purchase' AND payment_mode = 'cash'), 0)
     - COALESCE(SUM(amount) FILTER (WHERE kind IN ('expense','payment_out')), 0) AS cash
     FROM transactions WHERE business_id = $1 AND voided_at IS NULL`, [bid])).rows[0];
  return Number(r.cash);
}

export async function recentTransactions(db, bid, limit = 12) {
  return (await db.query(
    `SELECT t.id, t.kind, t.payment_mode, t.quantity, t.unit, t.unit_price, t.amount, t.category, t.created_at, t.voided_at,
            p.name AS product, pa.name AS party
     FROM transactions t LEFT JOIN products p ON p.id = t.product_id LEFT JOIN parties pa ON pa.id = t.party_id
     WHERE t.business_id = $1 ORDER BY t.id DESC LIMIT $2`, [bid, limit])).rows.map(r => nums(r, 'quantity', 'unit_price', 'amount'));
}
