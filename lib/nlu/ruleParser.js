// Offline parser: turns a transcript into a command using the lexicon and a few
// positional rules (number + unit = quantity, number + rupay + "kilo/hisaab" = rate, ...).
// It covers Roman Urdu, Urdu script, Hindi and common Punjabi forms. Anything it is unsure
// about lowers the confidence, so the dialogue layer asks before recording.
import { normalize } from './normalize.js';
import { commandSchema } from './command.js';
import {
  UNIT_WORDS, SPECIAL_QTY, MONEY_WORDS, RATE_WORDS, TOTAL_WORDS, PRODUCTS, INTENT_WORDS, PERIOD_WORDS,
  EXPENSE_CATEGORY, SUPPLIER_HINTS, PARTY_MARKERS, STOPWORDS, YES_WORDS, NO_WORDS,
} from './lexicon.js';

const UNIT_OF = new Map(Object.entries(UNIT_WORDS).flatMap(([u, ws]) => ws.map(w => [w, u])));
const MONEY = new Set(MONEY_WORDS);
const RATE = new Set(RATE_WORDS);
const TOTAL = new Set(TOTAL_WORDS);
const EACH = new Set(['wala', 'wali', 'walay', 'wale', 'each', 'har', 'والا', 'والی', 'والے', 'वाला', 'वाली', 'वाले']);
const HONORIFICS = new Set(['bhai', 'bhaijan', 'sahab', 'sahib', 'sb', 'saab', 'ji', 'baji', 'chacha', 'uncle', 'bhaiya', 'bhayya', 'صاحب', 'بھائی', 'جی', 'चाचा', 'भाई', 'साहब', 'जी']);
const ALL_INTENT_WORDS = new Set(Object.values(INTENT_WORDS).flat().flatMap(w => w.split(' ')));
const isNum = t => /^\d+(\.\d+)?$/.test(t);
const titleCase = s => s.replace(/\b[a-z]/g, c => c.toUpperCase());

function phraseSet(words) { return words.map(w => w.split(' ')); }
function hasAny(tokens, words) {
  for (const p of phraseSet(words)) {
    for (let i = 0; i + p.length <= tokens.length; i++) if (p.every((w, k) => tokens[i + k] === w)) return true;
  }
  return false;
}

/** Product vocabulary = built-in lexicon + products this shop has already added. */
function productIndex(known = []) {
  const idx = [];
  for (const [name, p] of Object.entries(PRODUCTS)) for (const a of p.aliases) idx.push({ alias: a.split(' '), name, unit: p.unit, lexicon: true });
  for (const k of known) {
    const words = k.name.toLowerCase().split(' ');
    if (!idx.some(e => e.name === k.name)) idx.push({ alias: words, name: k.name, unit: k.unit, lexicon: false });
  }
  return idx.sort((a, b) => b.alias.length - a.alias.length);
}

function findProduct(tokens, index, used) {
  for (const e of index) {
    for (let i = 0; i + e.alias.length <= tokens.length; i++) {
      if (e.alias.every((w, k) => tokens[i + k] === w && !used.has(i + k))) {
        return { name: e.name, unit: e.unit, start: i, end: i + e.alias.length - 1, known: true };
      }
    }
  }
  return null;
}

const plausibleWord = t =>
  t && !isNum(t) && !STOPWORDS.has(t) && !UNIT_OF.has(t) && !MONEY.has(t) && !RATE.has(t) && !TOTAL.has(t) &&
  !ALL_INTENT_WORDS.has(t) && !HONORIFICS.has(t) && /^[\p{L}][\p{L}\p{M}-]*$/u.test(t) && t.length > 1;

function findParty(tokens, used, productSpan) {
  const markers = Object.entries(PARTY_MARKERS);
  for (const [role, words] of markers) {
    for (let i = 1; i < tokens.length; i++) {
      if (!words.includes(tokens[i])) continue;
      let j = i - 1;
      if (HONORIFICS.has(tokens[j]) && j > 0) j--;
      const inProduct = productSpan && j >= productSpan.start && j <= productSpan.end;
      if (!plausibleWord(tokens[j]) || used.has(j) || inProduct) continue;
      // allow a two-word name such as "hameed traders" or "ali raza"
      let name = tokens[j];
      if (j > 0 && plausibleWord(tokens[j - 1]) && !used.has(j - 1) && !(productSpan && j - 1 <= productSpan.end && j - 1 >= productSpan.start) && SUPPLIER_HINTS.includes(tokens[j])) name = `${tokens[j - 1]} ${name}`;
      return { name, marker: role, index: j };
    }
  }
  return null;
}

function detectPeriod(tokens) {
  for (const [p, words] of Object.entries(PERIOD_WORDS)) if (hasAny(tokens, words)) return p;
  return 'today';
}

/**
 * @param {string} text transcript
 * @param {{ products?: {name:string, unit:string}[], parties?: {name:string, kind:string}[] }} ctx
 */
export function parseRules(text, ctx = {}) {
  const { tokens, script } = normalize(text);
  const raw = text || '';
  const used = new Set();
  const notes = [];

  // ---- quantities: "<number> <unit>", "pao", "<number> pao"
  const qtys = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (isNum(t) && UNIT_OF.has(tokens[i + 1])) { qtys.push({ value: Number(t), unit: UNIT_OF.get(tokens[i + 1]), idx: i }); used.add(i); used.add(i + 1); i++; continue; }
    if (SPECIAL_QTY[t]) {
      const prev = isNum(tokens[i - 1]) && !used.has(i - 1) ? Number(tokens[i - 1]) : 1;
      if (prev !== 1 || !isNum(tokens[i - 1])) { /* plain "pao" */ }
      if (isNum(tokens[i - 1]) && !used.has(i - 1)) used.add(i - 1);
      qtys.push({ value: prev * SPECIAL_QTY[t].qty, unit: SPECIAL_QTY[t].unit, idx: i }); used.add(i);
    }
  }

  // ---- product
  const index = productIndex(ctx.products);
  // "daal do" usually means "put it in" (a verb), not lentils: try other products first
  const PUT_NEXT = new Set(['do', 'dein', 'den', 'dena', 'diya', 'دو', 'دیں', 'دیا', 'दो', 'दें']);
  const verbish = new Set(tokens.map((t, i) => (['daal', 'dal', 'ڈال', 'डाल'].includes(t) && PUT_NEXT.has(tokens[i + 1]) ? i : -1)).filter(i => i >= 0));
  let product = verbish.size ? findProduct(tokens, index, new Set([...used, ...verbish])) : null;
  if (!product) product = findProduct(tokens, index, used);
  else for (const i of verbish) used.add(i);
  if (product) for (let k = product.start; k <= product.end; k++) used.add(k);

  // ---- money: numbers next to a money word, or after "rs"
  const money = [];
  for (let i = 0; i < tokens.length; i++) {
    if (!isNum(tokens[i]) || used.has(i)) continue;
    const labelled = MONEY.has(tokens[i + 1]) || tokens[i - 1] === 'rs' || tokens[i - 1] === 'pkr' || MONEY.has(tokens[i - 1]);
    if (!labelled) continue;
    money.push({ value: Number(tokens[i]), idx: i, labelled: true });
    used.add(i);
  }
  // remaining bare numbers
  const bare = tokens.map((t, i) => ({ t, i })).filter(({ t, i }) => isNum(t) && !used.has(i));

  // ---- intent signals
  const has = key => hasAny(tokens, INTENT_WORDS[key]);
  const isQuestion = /[?؟]/.test(raw) || has('question');
  const sign = {
    sale: has('sale'), purchase: has('purchase'), give: has('give'), take: has('take'), credit: has('credit'),
    expense: has('expense'), paid: has('paid'), stockIn: has('stockIn'), newProduct: has('newProduct'),
    undo: has('undo'), help: has('help'), setPrice: has('setPrice'), setVerb: has('setVerb'),
    dues: has('dues'), payable: has('payable'), stockQ: has('stockQ'), cash: has('cash'), report: has('report'),
  };

  // bare number directly before a known product = quantity in that product's default unit ("5 sabun")
  if (!qtys.length && product) {
    const b = bare.find(({ i }) => i === product.start - 1);
    if (b) { qtys.push({ value: Number(b.t), unit: product.unit, idx: b.i }); used.add(b.i); }
  }
  // guess an unknown product: the word right after "<qty> <unit>" or right before the quantity
  if (!product && qtys.length) {
    const q = qtys[0];
    const after = q.idx + 2;
    const cand = [after, q.idx - 1].find(k => plausibleWord(tokens[k]) && !used.has(k));
    if (cand !== undefined) {
      product = { name: tokens[cand], unit: q.unit, start: cand, end: cand, known: false };
      used.add(cand);
      notes.push(`new product "${tokens[cand]}"`);
    }
  }
  const bareLeft = tokens.map((t, i) => ({ t, i })).filter(({ t, i }) => isNum(t) && !used.has(i));
  for (const b of bareLeft) money.push({ value: Number(b.t), idx: b.i, labelled: false });
  money.sort((a, b) => a.idx - b.idx);

  // rate or total? look right of the money until the next number: a unit or rate word = rate
  const classify = m => {
    const before = tokens.slice(Math.max(0, m.idx - 2), m.idx);
    if (before.some(t => TOTAL.has(t))) return 'total';
    if (before.some(t => t === 'fi' || t === 'per' || t === 'فی' || t === 'प्रति' || t === 'rate' || t === 'ریٹ')) return 'rate';
    for (let k = m.idx + 1; k < Math.min(tokens.length, m.idx + 5); k++) {
      const t = tokens[k];
      if (isNum(t)) break;
      if (UNIT_OF.has(t) || RATE.has(t) || EACH.has(t) || SPECIAL_QTY[t]) return 'rate';
      if (TOTAL.has(t)) return 'total';
    }
    return 'total';
  };

  const party = findParty(tokens, used, product);
  const period = detectPeriod(tokens);
  const qty = qtys[0] || null;
  let cmd = { intent: 'unknown', confidence: 0.9, period };
  const setProduct = () => {
    if (product) cmd.product = product.name;
    if (qty) { cmd.quantity = qty.value; cmd.unit = qty.unit; } else if (product) cmd.unit = product.unit;
    if (product && !product.known) { cmd.confidence -= 0.25; cmd.ambiguity = 'new_product'; }
    const m = money[0];
    if (m) {
      const kind = classify(m);
      if (kind === 'rate') cmd.unitPrice = m.value; else cmd.total = m.value;
      if (!m.labelled) cmd.confidence -= 0.1;
      if (money[1] && classify(money[1]) !== kind) { if (kind === 'rate') cmd.total = money[1].value; else cmd.unitPrice = money[1].value; }
    }
  };
  const amount = () => (money.length ? money[0].value : null);

  if (sign.undo && !qty && !money.length) {
    cmd.intent = 'undo';
  } else if (isQuestion && !(sign.sale && qty) && !(sign.purchase && qty)) {
    if (sign.dues || sign.payable) {
      const payable = sign.payable && !sign.dues ? true : sign.payable;
      cmd.intent = payable ? 'query_payables' : 'query_dues';
      if (party) cmd.party = titleCase(party.name);
    } else if (sign.cash && !sign.report) {
      cmd.intent = 'query_cash';
    } else if (product && (sign.stockQ || !sign.report)) {
      cmd.intent = 'query_stock';
      cmd.product = product.name;
    } else if (sign.report || /\b(aaj|kal|hafte|mahine)\b/.test(tokens.join(' '))) {
      cmd.intent = 'query_report';
    } else if (sign.stockQ) {
      cmd.intent = 'query_stock';
    } else if (sign.help) {
      cmd.intent = 'help';
    }
  } else if (sign.setPrice && sign.setVerb && product && money.length && !qty) {
    cmd.intent = 'set_price'; cmd.product = product.name; cmd.unitPrice = money[0].value; cmd.unit = product.unit;
  } else if ((sign.sale || ((sign.give || sign.credit) && product && qty && !sign.take && !sign.purchase)) && !(sign.purchase && !sign.sale)) {
    cmd.intent = 'sale'; setProduct();
    if (sign.credit) cmd.paymentMode = 'credit';
    if (party) { cmd.party = titleCase(party.name); cmd.partyRole = 'customer'; }
  } else if (sign.purchase || (sign.take && product && qty)) {
    cmd.intent = 'purchase'; setProduct();
    if (sign.credit) cmd.paymentMode = 'credit';
    if (party) { cmd.party = titleCase(party.name); cmd.partyRole = 'supplier'; }
  } else if (party && money.length && (sign.paid || sign.take || sign.give)) {
    const name = titleCase(party.name);
    const known = (ctx.parties || []).find(p => p.name.toLowerCase() === party.name.toLowerCase());
    if (party.marker === 'by' || (party.marker === 'from' && sign.take)) {
      cmd.intent = 'payment_in'; cmd.party = name; cmd.partyRole = 'customer'; cmd.amount = amount();
    } else if (sign.expense) {
      cmd.intent = 'expense'; cmd.amount = amount(); cmd.category = expenseCategory(tokens); cmd.party = name;
    } else {
      cmd.intent = 'payment_out'; cmd.party = name; cmd.partyRole = 'supplier'; cmd.amount = amount();
      const looksSupplier = known?.kind === 'supplier' || SUPPLIER_HINTS.some(h => party.name.includes(h)) || hasAny(tokens, SUPPLIER_HINTS);
      if (!looksSupplier) { cmd.confidence = 0.6; cmd.ambiguity = 'payment_or_expense'; }
    }
  } else if (sign.expense && money.length) {
    cmd.intent = 'expense'; cmd.amount = amount(); cmd.category = expenseCategory(tokens);
  } else if (sign.newProduct && (product || money.length)) {
    if (!product) {
      const start = tokens.findIndex(t => INTENT_WORDS.newProduct.includes(t));
      const k = tokens.findIndex((t, i) => i > start && plausibleWord(t) && !used.has(i));
      if (k >= 0) product = { name: tokens[k], unit: 'pcs', start: k, end: k, known: false };
    }
    const anyUnit = tokens.map(t => UNIT_OF.get(t)).find(Boolean);
    cmd.intent = 'add_product'; cmd.product = product?.name ?? null; cmd.unit = qty?.unit || anyUnit || product?.unit || 'pcs';
    if (money.length) cmd.unitPrice = money[0].value;
  } else if (sign.stockIn && product && qty) {
    cmd.intent = 'stock_in'; cmd.product = product.name; cmd.quantity = qty.value; cmd.unit = qty.unit;
    if (!product.known) { cmd.confidence -= 0.25; cmd.ambiguity = 'new_product'; }
  } else if (sign.help) {
    cmd.intent = 'help';
  } else if (product && qty && money.length) {
    // numbers and an item but no verb: most likely a sale, but ask first
    cmd.intent = 'sale'; setProduct(); cmd.confidence = 0.55; cmd.ambiguity = 'no_verb';
  }

  cmd.language = script;
  cmd.notes = notes;
  const parsed = commandSchema.parse({ ...cmd, confidence: Math.max(0, Math.min(1, cmd.confidence)) });
  return { ...parsed, language: script, parser: 'rules' };
}

function expenseCategory(tokens) {
  for (const t of tokens) if (EXPENSE_CATEGORY[t]) return EXPENSE_CATEGORY[t];
  return 'other';
}

/** Interprets a short reply to a clarification question ("haan", "180", "Ahmed", ...). */
export function parseSlot(text, field, ctx = {}) {
  const { tokens } = normalize(text);
  if (field === 'confirm') {
    if (hasAny(tokens, NO_WORDS)) return { value: false };
    if (hasAny(tokens, YES_WORDS)) return { value: true };
    return null;
  }
  const nums = tokens.filter(isNum).map(Number);
  if (field === 'quantity') {
    if (!nums.length) return null;
    const i = tokens.findIndex(isNum);
    return { value: nums[0], unit: UNIT_OF.get(tokens[i + 1]) || null };
  }
  if (field === 'price') {
    if (!nums.length) return null;
    const isTotal = tokens.some(t => TOTAL.has(t));
    return isTotal ? { total: nums[0] } : { unitPrice: nums[0] };
  }
  if (field === 'amount') return nums.length ? { value: nums[0] } : null;
  if (field === 'product') {
    const p = findProduct(tokens, productIndex(ctx.products), new Set());
    if (p) return { value: p.name, unit: p.unit };
    const w = tokens.find(plausibleWord);
    return w ? { value: w, unit: null } : null;
  }
  if (field === 'party') {
    const w = tokens.filter(plausibleWord);
    return w.length ? { value: titleCase(w.slice(0, 2).join(' ')) } : null;
  }
  if (field === 'payment_kind') {
    if (hasAny(tokens, ['supplier', 'adaigi', 'maal', 'سپلائر', 'ادائیگی', 'सप्लायर'])) return { value: 'payment_out' };
    if (hasAny(tokens, INTENT_WORDS.expense) || hasAny(tokens, ['kharcha', 'kharch'])) return { value: 'expense' };
    return null;
  }
  return null;
}
