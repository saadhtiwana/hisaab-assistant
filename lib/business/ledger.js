// All writes to the books. Each operation runs inside one database transaction so stock,
// cost and the ledger row always change together.
import { nums } from '../db/index.js';
import { PRODUCTS } from '../nlu/lexicon.js';
import { convertQty, round2, round3 } from './units.js';

const P = r => nums(r, 'stock_qty', 'avg_cost', 'sale_price', 'low_stock_at');
const T = r => nums(r, 'quantity', 'unit_price', 'amount', 'cogs');

export async function getOrCreateBusiness(db, waNumber) {
  const found = await db.query('SELECT * FROM businesses WHERE wa_number = $1', [waNumber]);
  if (found.rows[0]) return found.rows[0];
  const ins = await db.query('INSERT INTO businesses (wa_number) VALUES ($1) ON CONFLICT (wa_number) DO UPDATE SET wa_number = EXCLUDED.wa_number RETURNING *', [waNumber]);
  return ins.rows[0];
}

export async function listProducts(db, bid) {
  return (await db.query('SELECT * FROM products WHERE business_id = $1 ORDER BY name', [bid])).rows.map(P);
}
export async function listParties(db, bid) {
  return (await db.query('SELECT * FROM parties WHERE business_id = $1 ORDER BY name', [bid])).rows;
}
export async function findProduct(db, bid, name) {
  if (!name) return null;
  return P((await db.query('SELECT * FROM products WHERE business_id = $1 AND lower(name) = lower($2)', [bid, name])).rows[0]) || null;
}
export const isLexiconProduct = name => Boolean(name && PRODUCTS[name.toLowerCase()]);

async function ensureProduct(tx, bid, name, unit) {
  const unitToUse = unit || PRODUCTS[name]?.unit || 'pcs';
  const r = await tx.query(
    `INSERT INTO products (business_id, name, unit) VALUES ($1, lower($2), $3)
     ON CONFLICT (business_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING *`, [bid, name, unitToUse]);
  return P(r.rows[0]);
}
async function ensureParty(tx, bid, name, kind) {
  if (!name) return null;
  const existing = await tx.query('SELECT * FROM parties WHERE business_id = $1 AND lower(name) = lower($2) AND kind = $3', [bid, name, kind]);
  if (existing.rows[0]) return existing.rows[0];
  return (await tx.query('INSERT INTO parties (business_id, name, kind) VALUES ($1, $2, $3) RETURNING *', [bid, name, kind])).rows[0];
}

/** Works out quantity (in stock unit), rate and amount from what was said. */
export function priceLine(cmd, product) {
  const qty = convertQty(cmd.quantity, cmd.unit, product.unit);
  let rate = cmd.unitPrice;
  let amount = cmd.total;
  if (rate !== null && cmd.unit && cmd.unit !== product.unit) rate = round2(rate / convertQty(1, cmd.unit, product.unit));
  if (amount === null && rate !== null) amount = round2(rate * qty);
  if (rate === null && amount !== null) rate = qty ? round2(amount / qty) : 0;
  return { qty: round3(qty), rate, amount };
}

export async function recordSale(db, bid, cmd, messageId) {
  return db.transaction(async tx => {
    const product = await ensureProduct(tx, bid, cmd.product, cmd.unit);
    const { qty, rate, amount } = priceLine(cmd, product);
    const party = await ensureParty(tx, bid, cmd.party, 'customer');
    const cogs = round2(qty * product.avg_cost);
    const after = P((await tx.query('UPDATE products SET stock_qty = stock_qty - $1 WHERE id = $2 RETURNING *', [qty, product.id])).rows[0]);
    const row = T((await tx.query(
      `INSERT INTO transactions (business_id, kind, payment_mode, product_id, party_id, quantity, unit, unit_price, amount, cogs, message_id)
       VALUES ($1,'sale',$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [bid, cmd.paymentMode, product.id, party?.id ?? null, qty, product.unit, rate, amount, cogs, messageId ?? null])).rows[0]);
    return { tx: row, product: after, party };
  });
}

export async function recordPurchase(db, bid, cmd, messageId) {
  return db.transaction(async tx => {
    const product = await ensureProduct(tx, bid, cmd.product, cmd.unit);
    const { qty, rate, amount } = priceLine(cmd, product);
    const party = await ensureParty(tx, bid, cmd.party, 'supplier');
    // moving average cost: what the stock on hand cost us, per unit
    const oldQty = Math.max(0, product.stock_qty);
    const newAvg = oldQty + qty > 0 ? round2((oldQty * product.avg_cost + qty * rate) / (oldQty + qty)) : rate;
    const after = P((await tx.query('UPDATE products SET stock_qty = stock_qty + $1, avg_cost = $2 WHERE id = $3 RETURNING *', [qty, newAvg, product.id])).rows[0]);
    const row = T((await tx.query(
      `INSERT INTO transactions (business_id, kind, payment_mode, product_id, party_id, quantity, unit, unit_price, amount, message_id)
       VALUES ($1,'purchase',$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [bid, cmd.paymentMode, product.id, party?.id ?? null, qty, product.unit, rate, amount, messageId ?? null])).rows[0]);
    return { tx: row, product: after, party };
  });
}

export async function recordStockIn(db, bid, cmd, messageId) {
  return db.transaction(async tx => {
    const product = await ensureProduct(tx, bid, cmd.product, cmd.unit);
    const qty = convertQty(cmd.quantity, cmd.unit, product.unit);
    const after = P((await tx.query('UPDATE products SET stock_qty = stock_qty + $1 WHERE id = $2 RETURNING *', [qty, product.id])).rows[0]);
    const row = T((await tx.query(
      `INSERT INTO transactions (business_id, kind, payment_mode, product_id, quantity, unit, amount, message_id)
       VALUES ($1,'stock_in','none',$2,$3,$4,0,$5) RETURNING *`, [bid, product.id, qty, product.unit, messageId ?? null])).rows[0]);
    return { tx: row, product: after };
  });
}

export async function recordExpense(db, bid, cmd, messageId) {
  const row = T((await db.query(
    `INSERT INTO transactions (business_id, kind, amount, category, note, message_id) VALUES ($1,'expense',$2,$3,$4,$5) RETURNING *`,
    [bid, cmd.amount, cmd.category || 'other', cmd.party, messageId ?? null])).rows[0]);
  return { tx: row };
}

export async function recordPayment(db, bid, cmd, messageId) {
  const kind = cmd.intent; // payment_in | payment_out
  return db.transaction(async tx => {
    const party = await ensureParty(tx, bid, cmd.party, kind === 'payment_in' ? 'customer' : 'supplier');
    const row = T((await tx.query(
      `INSERT INTO transactions (business_id, kind, party_id, amount, message_id) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [bid, kind, party.id, cmd.amount, messageId ?? null])).rows[0]);
    return { tx: row, party };
  });
}

export async function addProduct(db, bid, cmd) {
  return db.transaction(async tx => {
    const product = await ensureProduct(tx, bid, cmd.product, cmd.unit);
    if (cmd.unitPrice !== null) await tx.query('UPDATE products SET sale_price = $1 WHERE id = $2', [cmd.unitPrice, product.id]);
    return { product: P((await tx.query('SELECT * FROM products WHERE id = $1', [product.id])).rows[0]) };
  });
}

export async function setPrice(db, bid, cmd) {
  return addProduct(db, bid, cmd);
}

/** Voids the latest entry and reverses its stock effect. Nothing is deleted. */
export async function undoLast(db, bid) {
  return db.transaction(async tx => {
    const last = T((await tx.query(
      `SELECT t.*, p.name AS product_name, pa.name AS party_name FROM transactions t
       LEFT JOIN products p ON p.id = t.product_id LEFT JOIN parties pa ON pa.id = t.party_id
       WHERE t.business_id = $1 AND t.voided_at IS NULL ORDER BY t.id DESC LIMIT 1`, [bid])).rows[0]);
    if (!last) return null;
    await tx.query('UPDATE transactions SET voided_at = now() WHERE id = $1', [last.id]);
    if (last.product_id) {
      const delta = last.kind === 'sale' ? last.quantity : last.kind === 'purchase' || last.kind === 'stock_in' ? -last.quantity : 0;
      if (delta) await tx.query('UPDATE products SET stock_qty = stock_qty + $1 WHERE id = $2', [delta, last.product_id]);
    }
    return last;
  });
}

export async function partyBalance(db, bid, partyId) {
  const r = await db.query(
    `SELECT
       COALESCE(SUM(CASE WHEN kind = 'sale' AND payment_mode = 'credit' THEN amount END), 0)
     - COALESCE(SUM(CASE WHEN kind = 'payment_in' THEN amount END), 0) AS receivable,
       COALESCE(SUM(CASE WHEN kind = 'purchase' AND payment_mode = 'credit' THEN amount END), 0)
     - COALESCE(SUM(CASE WHEN kind = 'payment_out' THEN amount END), 0) AS payable
     FROM transactions WHERE business_id = $1 AND party_id = $2 AND voided_at IS NULL`, [bid, partyId]);
  return { receivable: Number(r.rows[0].receivable), payable: Number(r.rows[0].payable) };
}
