import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRules } from '../lib/nlu/ruleParser.js';
import { normalize } from '../lib/nlu/normalize.js';

const p = t => parseRules(t, {});

test('the example from the brief: 10 kg sugar at 180 per kg', () => {
  const c = p('Aaj 10 kilo cheeni 180 rupay kilo ke hisaab se bechi hai.');
  assert.equal(c.intent, 'sale');
  assert.equal(c.product, 'cheeni');
  assert.equal(c.quantity, 10);
  assert.equal(c.unit, 'kg');
  assert.equal(c.unitPrice, 180);
  assert.equal(c.total, null);
});

test('the same sentence in Urdu script, with number words', () => {
  const c = p('آج دس کلو چینی ایک سو اسی روپے کلو کے حساب سے بیچی');
  assert.deepEqual([c.intent, c.product, c.quantity, c.unitPrice, c.language], ['sale', 'cheeni', 10, 180, 'urdu']);
});

test('Hindi (Devanagari)', () => {
  const c = p('आज पाँच किलो आटा 90 रुपये किलो बेचा');
  assert.deepEqual([c.intent, c.product, c.quantity, c.unitPrice, c.language], ['sale', 'aata', 5, 90, 'hindi']);
});

test('Punjabi verb form', () => {
  const c = p('aaj 3 kilo besan vechya 250 rupay kilo');
  assert.deepEqual([c.intent, c.product, c.quantity, c.unitPrice], ['sale', 'besan', 3, 250]);
});

test('total price vs unit price', () => {
  assert.equal(p('10 kilo cheeni 1800 ki bechi').total, 1800);
  assert.equal(p('5 sabun beche 80 rupay wala').unitPrice, 80);
  assert.equal(p('do darjan anday 600 rupay ke beche').total, 600);
});

test('number words: do sau, dhai, dedh, ek hazaar paanch sau', () => {
  assert.equal(normalize('do sau rupay').tokens[0], '200');
  assert.equal(normalize('dhai kilo').tokens[0], '2.5');
  assert.equal(normalize('ڈیڑھ کلو').tokens[0], '1.5');
  assert.equal(normalize('ek hazaar paanch sau').tokens[0], '1500');
  assert.equal(normalize('daal do').tokens.join(' '), 'daal do'); // "do" as a verb stays a word
});

test('credit purchase from a supplier', () => {
  const c = p('Hameed traders se 50 kilo cheeni 170 rupay kilo udhaar li');
  assert.deepEqual([c.intent, c.paymentMode, c.party, c.partyRole, c.quantity, c.unitPrice], ['purchase', 'credit', 'Hameed Traders', 'supplier', 50, 170]);
});

test('credit sale to a customer', () => {
  const c = p('Ahmed ko 2 kilo daal udhaar di 300 rupay kilo');
  assert.deepEqual([c.intent, c.paymentMode, c.party, c.product], ['sale', 'credit', 'Ahmed', 'daal']);
});

test('payments and expenses', () => {
  assert.deepEqual((({ intent, party, amount }) => [intent, party, amount])(p('Ahmed ne 500 rupay wapas kiye')), ['payment_in', 'Ahmed', 500]);
  assert.deepEqual((({ intent, category, amount }) => [intent, category, amount])(p('bijli ka bill 3500 rupay diya')), ['expense', 'electricity', 3500]);
  assert.equal(p('Hameed traders ko 5000 rupay ada kiye').intent, 'payment_out');
  const unclear = p('Ali ko 1000 rupay diye');
  assert.equal(unclear.ambiguity, 'payment_or_expense');
});

test('questions', () => {
  assert.equal(p('cheeni kitni bachi hai?').intent, 'query_stock');
  assert.equal(p('aaj ki sale kitni hui').intent, 'query_report');
  assert.equal(p('kal ka hisaab batao').period, 'yesterday');
  assert.deepEqual([p('Ahmed ka kitna udhaar hai').intent, p('Ahmed ka kitna udhaar hai').party], ['query_dues', 'Ahmed']);
  assert.equal(p('mujhe supplier ko kitne paise dene hain').intent, 'query_payables');
  assert.equal(p('galle mein kitne paise hain').intent, 'query_cash');
});

test('undo, help, stock in, new product, set price', () => {
  assert.equal(p('pichli entry galat thi cancel karo').intent, 'undo');
  assert.equal(p('salam').intent, 'help');
  assert.equal(p('stock mein 20 kilo chawal daal do').intent, 'stock_in');
  const np = p('naya product surf 120 rupay packet');
  assert.deepEqual([np.intent, np.product, np.unit, np.unitPrice], ['add_product', 'surf', 'packet', 120]);
  assert.deepEqual((({ intent, product, unitPrice }) => [intent, product, unitPrice])(p('cheeni ka rate 190 kar do')), ['set_price', 'cheeni', 190]);
});

test('missing details are left empty, not guessed', () => {
  const c = p('teen kilo ghee becha');
  assert.equal(c.intent, 'sale');
  assert.equal(c.unitPrice, null);
  assert.equal(c.total, null);
});
