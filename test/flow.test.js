import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../lib/db/index.js';
import { handleMessage } from '../lib/pipeline/handleMessage.js';

let db;
let n = 0;
before(async () => { db = await openDb('memory'); });

const shop = () => `9230000${String(++n).padStart(5, '0')}`;
const say = (from, text, extra = {}) => handleMessage(db, { channel: 'simulator', from, kind: 'text', text, wantVoice: false, ...extra });
const stock = async (from, name) => {
  const r = await db.query('SELECT p.stock_qty FROM products p JOIN businesses b ON b.id = p.business_id WHERE b.wa_number = $1 AND p.name = $2', [from, name]);
  return Number(r.rows[0]?.stock_qty);
};

test('brief scenario: purchase then the sugar sale reduces stock and records PKR 1,800', async () => {
  const s = shop();
  await say(s, '50 kilo cheeni 170 rupay kilo khareedi');
  const out = await say(s, 'Aaj 10 kilo cheeni 180 rupay kilo ke hisaab se bechi hai.');
  assert.equal(out.intent, 'sale');
  assert.match(out.reply, /Rs 1,800/);
  assert.equal(await stock(s, 'cheeni'), 40);
  const report = await say(s, 'aaj ka hisaab batao');
  assert.match(report.reply, /Sale Rs 1,800/);
  assert.match(report.reply, /Munafa takreeban Rs 100/); // (180 - 170) x 10
});

test('missing price: asks, then records after the answer', async () => {
  const s = shop();
  await say(s, '10 kilo ghee 500 rupay kilo khareeda');
  const q = await say(s, 'teen kilo ghee becha');
  assert.equal(q.intent, 'clarify');
  assert.match(q.reply, /rate/i);
  const done = await say(s, '600');
  assert.equal(done.intent, 'sale');
  assert.match(done.reply, /Rs 1,800/);
});

test('uses the rate list when the price is not said', async () => {
  const s = shop();
  await say(s, 'naya product surf 120 rupay packet');
  await say(s, 'stock mein 10 packet surf daal do');
  const out = await say(s, '2 packet surf beche');
  assert.equal(out.intent, 'sale');
  assert.match(out.reply, /Rs 240/);
});

test('unknown product needs a yes before it is recorded', async () => {
  const s = shop();
  const q = await say(s, '3 kilo kaju 2000 rupay kilo beche');
  assert.equal(q.intent, 'confirm');
  const yes = await say(s, 'haan');
  assert.equal(yes.intent, 'sale');
  const s2 = shop();
  await say(s2, '3 kilo kaju 2000 rupay kilo beche');
  const no = await say(s2, 'nahi');
  assert.equal(no.intent, 'cancelled');
});

test('selling an item with no recorded stock asks first; "haan" records it', async () => {
  const s = shop();
  const q = await say(s, 'do darjan anday 600 rupay ke beche');
  assert.equal(q.intent, 'confirm');
  assert.match(q.reply, /koi maal darj nahi/);
  assert.equal((await say(s, 'haan')).intent, 'sale');
});

test('"daal do" is read as "put in", not as lentils', async () => {
  const s = shop();
  await say(s, 'naya product surf 120 rupay packet');
  const out = await say(s, 'stock mein 10 packet surf daal do');
  assert.match(out.reply, /Surf ka stock 10 packet/);
});

test('selling more than the stock asks first', async () => {
  const s = shop();
  await say(s, '5 kilo chawal 200 rupay kilo khareede');
  const q = await say(s, '8 kilo chawal 250 rupay kilo beche');
  assert.equal(q.intent, 'confirm');
  assert.match(q.reply, /sirf 5 kilo/);
});

test('credit sale, partial payment, dues', async () => {
  const s = shop();
  await say(s, '20 kilo daal 250 rupay kilo khareedi');
  await say(s, 'Ahmed ko 2 kilo daal udhaar di 300 rupay kilo');
  const paid = await say(s, 'Ahmed ne 200 rupay diye');
  assert.match(paid.reply, /baqaya Rs 400/);
  const dues = await say(s, 'kis kis ka udhaar hai');
  assert.match(dues.reply, /Ahmed Rs 400/);
});

test('supplier credit and payment', async () => {
  const s = shop();
  await say(s, 'Hameed traders se 50 kilo cheeni 170 rupay kilo udhaar li');
  await say(s, 'Hameed traders ko 5000 rupay ada kiye');
  const out = await say(s, 'mujhe supplier ko kitne paise dene hain');
  assert.match(out.reply, /Hameed Traders Rs 3,500/);
});

test('unclear payment: asks whether it was a supplier or an expense', async () => {
  const s = shop();
  const q = await say(s, 'Ali ko 1000 rupay diye');
  assert.equal(q.intent, 'clarify');
  const out = await say(s, 'kharcha tha');
  assert.equal(out.intent, 'expense');
});

test('undo voids the last entry and restores stock', async () => {
  const s = shop();
  await say(s, '20 kilo aata 90 rupay kilo khareeda');
  await say(s, '5 kilo aata 110 rupay kilo becha');
  assert.equal(await stock(s, 'aata'), 15);
  const u = await say(s, 'pichli entry galat thi cancel karo');
  assert.equal(u.intent, 'undo');
  assert.equal(await stock(s, 'aata'), 20);
});

test('reply language follows the message: Urdu script and Hindi', async () => {
  const s = shop();
  await say(s, '50 kilo cheeni 170 rupay kilo khareedi');
  await say(s, '5 darjan anday 250 rupay darjan khareede');
  const ur = await say(s, 'آج دس کلو چینی ایک سو اسی روپے کلو کے حساب سے بیچی');
  assert.equal(ur.language, 'urdu');
  assert.match(ur.reply, /فروخت درج ہو گئی/);
  const hi = await say(s, 'आज दो दर्जन अंडे 600 रुपये के बेचे');
  assert.equal(hi.language, 'hindi');
  assert.match(hi.reply, /बिक्री दर्ज/);
});

test('the same WhatsApp message delivered twice is recorded once', async () => {
  const s = shop();
  await say(s, '50 kilo cheeni 170 rupay kilo khareedi');
  const a = await say(s, '10 kilo cheeni 180 rupay kilo bechi', { messageId: 'wamid.TEST1', channel: 'whatsapp' });
  const b = await say(s, '10 kilo cheeni 180 rupay kilo bechi', { messageId: 'wamid.TEST1', channel: 'whatsapp' });
  assert.equal(a.intent, 'sale');
  assert.equal(b.duplicate, true);
  const r = await db.query("SELECT count(*)::int AS c FROM transactions t JOIN businesses b ON b.id = t.business_id WHERE b.wa_number = $1 AND t.kind = 'sale'", [s]);
  assert.equal(r.rows[0].c, 1);
});

test('shops are isolated from each other', async () => {
  const a = shop(), b = shop();
  await say(a, '10 kilo cheeni 180 rupay kilo bechi');
  const out = await say(b, 'aaj ka hisaab batao');
  assert.match(out.reply, /Sale Rs 0/);
});

test('voice note without speech service gives a clear reply', async () => {
  const out = await handleMessage(db, { channel: 'whatsapp', from: shop(), kind: 'audio', audio: Buffer.from('x'), mime: 'audio/ogg', wantVoice: false });
  assert.match(out.reply, /likh kar bhejein/);
});

