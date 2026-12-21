// LLM parser: same output shape as the rule parser, but it understands every language in
// the brief (Pashto, Sindhi, Saraiki, Balochi, ...) and free-form phrasing. The model only
// extracts; it never writes to the books. Its output is validated before anything is done.
import { config } from '../config.js';
import { commandSchema, INTENTS, UNITS } from './command.js';
import { detectScript } from './normalize.js';

const nullable = type => ({ type: [type, 'null'] });

const JSON_SCHEMA = {
  name: 'shop_command',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['intent', 'product', 'quantity', 'unit', 'unitPrice', 'total', 'amount', 'party', 'partyRole', 'paymentMode', 'category', 'period', 'confidence', 'ambiguity', 'language'],
    properties: {
      intent: { type: 'string', enum: INTENTS },
      product: nullable('string'),
      quantity: nullable('number'),
      unit: { type: ['string', 'null'], enum: [...UNITS, null] },
      unitPrice: nullable('number'),
      total: nullable('number'),
      amount: nullable('number'),
      party: nullable('string'),
      partyRole: { type: ['string', 'null'], enum: ['customer', 'supplier', null] },
      paymentMode: { type: 'string', enum: ['cash', 'credit'] },
      category: nullable('string'),
      period: { type: 'string', enum: ['today', 'yesterday', 'week', 'month'] },
      confidence: { type: 'number' },
      ambiguity: nullable('string'),
      language: { type: 'string', description: 'ISO 639 code of the spoken language, e.g. ur, ur-Latn, pa, ps, sd, skr, bal, hi, en' },
    },
  },
};

function systemPrompt(ctx) {
  const products = (ctx.products || []).map(p => `${p.name} (${p.unit})`).join(', ') || 'none yet';
  const parties = (ctx.parties || []).map(p => `${p.name} (${p.kind})`).join(', ') || 'none yet';
  return [
    'You extract one bookkeeping command from a Pakistani shopkeeper\'s message. The message is a speech transcript and may be in Urdu, Roman Urdu, Punjabi, Pashto, Sindhi, Saraiki, Balochi, Hindi or English, often mixed.',
    'Return only the JSON object. Never invent numbers: if a quantity, price or name was not said, return null.',
    'Intents: sale (goods sold; paymentMode credit if "udhaar"), purchase (goods bought), expense (shop costs: bijli, kiraya, tankhwah...), payment_in (a customer paid us), payment_out (we paid a supplier), stock_in (stock added without a price), add_product, set_price, query_stock, query_report, query_dues (money customers owe us), query_payables (money we owe suppliers), query_cash, undo (cancel the last entry), help, unknown.',
    'unitPrice is the price of ONE unit ("180 rupay kilo"); total is the whole amount ("1800 ki"). For payments and expenses use amount.',
    'product: a short lowercase Roman Urdu name (cheeni, aata, chawal, daal, ghee, tel, doodh...). Prefer a name from the shop\'s product list when it matches.',
    'Units: kg, g, l, ml, pcs, dozen, packet, bag (bori), box (dabba/peti), bottle. "pao" is 0.25 kg.',
    'confidence: 0.9 or more only when every number and the intent are clearly stated; lower it when you had to guess. Put a short reason in ambiguity when unsure.',
    `Shop products: ${products}. Known parties: ${parties}.`,
  ].join('\n');
}

async function openai(path, body) {
  const res = await fetch(`${config.ai.baseUrl}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.ai.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`AI request failed: ${res.status} ${await res.text().catch(() => '')}`.slice(0, 300));
  return res.json();
}

export async function parseLLM(text, ctx = {}) {
  const data = await openai('/chat/completions', {
    model: config.ai.nluModel,
    temperature: 0,
    response_format: { type: 'json_schema', json_schema: JSON_SCHEMA },
    messages: [{ role: 'system', content: systemPrompt(ctx) }, { role: 'user', content: text }],
  });
  const raw = JSON.parse(data.choices[0].message.content);
  const cmd = commandSchema.parse({ ...raw, confidence: Math.max(0, Math.min(1, raw.confidence ?? 0.5)) });
  const script = detectScript(text);
  // replies have hand-written templates for Roman Urdu, Urdu script and Hindi; other languages are translated
  const language = /^(hi)/.test(raw.language) ? 'hindi' : script === 'urdu' && /^ur$/.test(raw.language) ? 'urdu' : /^(ur-latn|ur|en)$/i.test(raw.language) && script === 'roman' ? 'roman' : raw.language;
  return { ...cmd, language, spokenLanguage: raw.language, parser: 'llm' };
}

/** Translates a finished Roman Urdu reply into the user's language (e.g. Pashto, Sindhi). */
export async function translateReply(text, languageCode) {
  const data = await openai('/chat/completions', {
    model: config.ai.nluModel,
    temperature: 0,
    messages: [
      { role: 'system', content: `Translate this shop assistant reply into the language with ISO code "${languageCode}", in that language's usual script, simple spoken words for a shopkeeper. Keep every number exactly. Return only the translation.` },
      { role: 'user', content: text },
    ],
  });
  return data.choices[0].message.content.trim();
}
