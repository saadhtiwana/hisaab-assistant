// Decides what to do with a parsed command: ask for a missing detail, ask for a yes/no,
// or execute it. The rule from the brief: never record a transaction that is unclear.
import { missingFields } from '../nlu/command.js';
import { parseSlot } from '../nlu/ruleParser.js';
import * as ledger from '../business/ledger.js';
import * as reports from '../business/reports.js';
import { reply, summary } from './replies.js';
import { getPending, setPending, clearPending } from './state.js';
import { convertQty } from '../business/units.js';

const TRANSACTIONAL = new Set(['sale', 'purchase', 'expense', 'payment_in', 'payment_out', 'stock_in', 'add_product', 'set_price']);
const CONFIDENCE_FLOOR = 0.7;

/**
 * @returns {{ text: string, intent: string, recorded?: object }}
 */
export async function respond(db, business, parsed, rawText, ctx) {
  const bid = business.id;
  const lang = parsed.language || business.language || 'roman';
  const pending = await getPending(db, bid);

  if (pending) {
    const handled = await continuePending(db, business, pending, parsed, rawText, ctx, lang);
    if (handled) return handled;
  }
  return startCommand(db, business, parsed, lang, ctx);
}

async function continuePending(db, business, pending, parsed, rawText, ctx, lang) {
  const bid = business.id;
  const cmd = pending.command;
  const l = cmd.language || lang;

  if (pending.awaiting.startsWith('confirm')) {
    const ans = parseSlot(rawText, 'confirm');
    if (ans?.value === true) {
      await clearPending(db, bid);
      return execute(db, business, cmd, l, ctx, { force: true });
    }
    if (ans?.value === false) {
      await clearPending(db, bid);
      return { text: reply('cancelled', l), intent: 'cancelled' };
    }
    if (parsed.intent !== 'unknown') { await clearPending(db, bid); return null; } // a new command replaces it
    return { text: reply('confirm', l, { text: summary(cmd, l) }), intent: 'confirm' };
  }

  // a complete new command (e.g. the user starts over) replaces the half-finished one
  if (parsed.intent !== 'unknown' && parsed.intent !== 'help' && missingFields(parsed).length === 0) {
    await clearPending(db, bid);
    return null;
  }

  const field = pending.awaiting;
  const slot = parseSlot(rawText, field, ctx);
  if (!slot) return { text: ask(field, cmd, l), intent: 'clarify' };
  if (field === 'quantity') { cmd.quantity = slot.value; if (slot.unit) cmd.unit = slot.unit; }
  if (field === 'price') { cmd.unitPrice = slot.unitPrice ?? null; cmd.total = slot.total ?? null; }
  if (field === 'amount') cmd.amount = slot.value;
  if (field === 'product') { cmd.product = slot.value; if (!cmd.unit && slot.unit) cmd.unit = slot.unit; }
  if (field === 'party') cmd.party = slot.value;
  if (field === 'payment_kind') {
    cmd.intent = slot.value;
    if (slot.value === 'expense') { cmd.category = 'other'; }
    cmd.ambiguity = null; cmd.confidence = 0.9;
  }
  await clearPending(db, bid);
  return startCommand(db, business, cmd, l, ctx, { fromClarification: true });
}

async function startCommand(db, business, cmd, lang, ctx, opts = {}) {
  const bid = business.id;
  if (cmd.intent === 'unknown') return { text: reply('unknown', lang), intent: 'unknown' };
  if (!TRANSACTIONAL.has(cmd.intent)) return answerQuery(db, business, cmd, lang);
  if (cmd.intent === 'undo') return answerQuery(db, business, cmd, lang);

  // use the shop's rate list when the price was not said
  if ((cmd.intent === 'sale') && cmd.unitPrice === null && cmd.total === null && cmd.product) {
    const p = await ledger.findProduct(db, bid, cmd.product);
    if (p?.sale_price) { cmd.unitPrice = p.sale_price; cmd.unit = cmd.unit || p.unit; cmd.priceFromList = true; }
  }

  if (cmd.ambiguity === 'payment_or_expense') {
    await setPending(db, bid, { ...cmd, language: lang }, 'payment_kind');
    return { text: reply('ask_payment_kind', lang, { party: cmd.party, amount: cmd.amount }), intent: 'clarify' };
  }

  const missing = missingFields(cmd);
  if (missing.length) {
    await setPending(db, bid, { ...cmd, language: lang }, missing[0]);
    return { text: ask(missing[0], cmd, lang), intent: 'clarify' };
  }
  if (!opts.fromClarification && (cmd.confidence < CONFIDENCE_FLOOR || cmd.ambiguity === 'no_verb')) {
    await setPending(db, bid, { ...cmd, language: lang }, 'confirm');
    return { text: reply('confirm', lang, { text: summary(cmd, lang) }), intent: 'confirm' };
  }
  return execute(db, business, { ...cmd, language: lang }, lang, ctx, opts);
}

function ask(field, cmd, lang) {
  const key = { product: 'ask_product', quantity: 'ask_quantity', price: 'ask_price', party: 'ask_party', amount: 'ask_amount', payment_kind: 'ask_payment_kind' }[field];
  return reply(key, lang, cmd);
}

async function execute(db, business, cmd, lang, ctx, { force = false } = {}) {
  const bid = business.id;
  const messageId = ctx.messageId;

  if (['sale', 'purchase', 'stock_in'].includes(cmd.intent) && !force) {
    const existing = await ledger.findProduct(db, bid, cmd.product);
    if (!existing && !ledger.isLexiconProduct(cmd.product)) {
      await setPending(db, bid, cmd, 'confirm_new_product');
      return { text: reply('confirm_new_product', lang, cmd), intent: 'confirm' };
    }
    if (cmd.intent === 'sale') {
      const unit = existing?.unit || cmd.unit;
      const have = existing?.stock_qty ?? 0;
      const need = convertQty(cmd.quantity, cmd.unit, unit);
      if (need > have) {
        await setPending(db, bid, cmd, 'confirm_low_stock');
        const key = have > 0 ? 'confirm_low_stock' : 'confirm_no_stock';
        return { text: reply(key, lang, { product: cmd.product, stock: have, unit, qty: need }), intent: 'confirm' };
      }
    }
  }

  switch (cmd.intent) {
    case 'sale': {
      const r = await ledger.recordSale(db, bid, cmd, messageId);
      return done('sale', { qty: r.tx.quantity, unit: r.product.unit, product: r.product.name, rate: r.tx.unit_price, amount: r.tx.amount, credit: cmd.paymentMode === 'credit', party: r.party?.name, stock: r.product.stock_qty, low: r.product.stock_qty <= r.product.low_stock_at, fromList: cmd.priceFromList }, r);
    }
    case 'purchase': {
      const r = await ledger.recordPurchase(db, bid, cmd, messageId);
      return done('purchase', { qty: r.tx.quantity, unit: r.product.unit, product: r.product.name, rate: r.tx.unit_price, amount: r.tx.amount, credit: cmd.paymentMode === 'credit', party: r.party?.name, stock: r.product.stock_qty }, r);
    }
    case 'stock_in': {
      const r = await ledger.recordStockIn(db, bid, cmd, messageId);
      return done('stock_in', { qty: r.tx.quantity, unit: r.product.unit, product: r.product.name, stock: r.product.stock_qty }, r);
    }
    case 'expense': {
      const r = await ledger.recordExpense(db, bid, cmd, messageId);
      return done('expense', { amount: r.tx.amount, category: r.tx.category }, r);
    }
    case 'payment_in':
    case 'payment_out': {
      const r = await ledger.recordPayment(db, bid, cmd, messageId);
      const bal = await ledger.partyBalance(db, bid, r.party.id);
      return done(cmd.intent, { party: r.party.name, amount: r.tx.amount, balance: cmd.intent === 'payment_in' ? bal.receivable : bal.payable }, r);
    }
    case 'add_product':
    case 'set_price': {
      const r = await ledger.addProduct(db, bid, cmd);
      return done(cmd.intent, { product: r.product.name, unit: r.product.unit, price: r.product.sale_price }, r);
    }
    default:
      return { text: reply('unknown', lang), intent: 'unknown' };
  }

  function done(key, vars, recorded) {
    return { text: reply(key, lang, vars), intent: cmd.intent, recorded };
  }
}

async function answerQuery(db, business, cmd, lang) {
  const bid = business.id;
  switch (cmd.intent) {
    case 'help':
      return { text: reply('help', lang), intent: 'help' };
    case 'undo': {
      const last = await ledger.undoLast(db, bid);
      if (!last) return { text: reply('undo_none', lang), intent: 'undo' };
      const text = summary({
        intent: last.kind === 'payment_in' || last.kind === 'payment_out' || last.kind === 'expense' ? last.kind : last.kind,
        product: last.product_name, quantity: last.quantity, unit: last.unit, unitPrice: last.unit_price, total: null,
        amount: last.amount, party: last.party_name, paymentMode: last.payment_mode === 'credit' ? 'credit' : 'cash',
      }, lang);
      return { text: reply('undo', lang, { text }), intent: 'undo' };
    }
    case 'query_stock': {
      if (cmd.product) {
        const p = await ledger.findProduct(db, bid, cmd.product);
        if (!p) return { text: reply('stock_none', lang, { product: cmd.product }), intent: cmd.intent };
        return { text: reply('stock_one', lang, { product: p.name, stock: p.stock_qty, unit: p.unit, low: p.stock_qty <= p.low_stock_at }), intent: cmd.intent };
      }
      const items = await ledger.listProducts(db, bid);
      return { text: reply('stock_all', lang, { items, low: items.filter(i => i.stock_qty <= i.low_stock_at) }), intent: cmd.intent };
    }
    case 'query_report': {
      const r = await reports.report(db, bid, cmd.period);
      return { text: reply('report', lang, r), intent: cmd.intent };
    }
    case 'query_dues': {
      const rows = await reports.dues(db, bid, 'customer');
      if (cmd.party) {
        const row = rows.find(r => r.name.toLowerCase() === cmd.party.toLowerCase());
        return { text: reply('dues_one', lang, { party: row?.name || cmd.party, balance: row?.balance || 0 }), intent: cmd.intent };
      }
      const pos = rows.filter(r => r.balance > 0);
      return { text: reply('dues_list', lang, { rows: pos, total: pos.reduce((n, r) => n + r.balance, 0) }), intent: cmd.intent };
    }
    case 'query_payables': {
      const rows = (await reports.dues(db, bid, 'supplier')).filter(r => r.balance > 0);
      return { text: reply('payables', lang, { rows, total: rows.reduce((n, r) => n + r.balance, 0) }), intent: cmd.intent };
    }
    case 'query_cash':
      return { text: reply('cash', lang, { cash: await reports.cashInHand(db, bid) }), intent: cmd.intent };
    default:
      return { text: reply('unknown', lang), intent: 'unknown' };
  }
}
