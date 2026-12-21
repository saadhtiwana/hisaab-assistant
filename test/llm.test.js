import { test } from 'node:test';
import assert from 'node:assert/strict';

// The AI services are mocked: the test checks the request we send and that the model's
// answer is validated, without calling a real API.
process.env.OPENAI_API_KEY = 'test-key';
const { parseLLM } = await import('../lib/nlu/llmParser.js');

function mockFetch(content) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }), { status: 200 });
  };
  return calls;
}

test('Pashto voice transcript: structured output is validated and the language kept for the reply', async () => {
  const calls = mockFetch({ intent: 'sale', product: 'cheeni', quantity: 10, unit: 'kg', unitPrice: 180, total: null, amount: null, party: null, partyRole: null, paymentMode: 'cash', category: null, period: 'today', confidence: 0.93, ambiguity: null, language: 'ps' });
  const cmd = await parseLLM('نن مې لس کیلو بوره په یو سل اتیا روپۍ خرڅه کړه', { products: [{ name: 'cheeni', unit: 'kg' }] });
  assert.equal(cmd.intent, 'sale');
  assert.equal(cmd.quantity, 10);
  assert.equal(cmd.language, 'ps');
  assert.equal(cmd.parser, 'llm');
  assert.equal(calls[0].body.response_format.type, 'json_schema');
  assert.match(calls[0].body.messages[0].content, /cheeni \(kg\)/); // the shop's product list is sent as context
});

test('an invalid model answer is rejected, never written to the books', async () => {
  mockFetch({ intent: 'sale', product: 'cheeni', quantity: -5, unit: 'kg', unitPrice: 180, total: null, amount: null, party: null, partyRole: null, paymentMode: 'cash', category: null, period: 'today', confidence: 0.9, ambiguity: null, language: 'ur' });
  await assert.rejects(() => parseLLM('...', {}));
});
