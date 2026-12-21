// The end-to-end path for one message:
// dedupe -> transcript -> parse -> clarify/confirm/execute -> reply text -> voice reply.
import { config, hasAI } from '../config.js';
import { getOrCreateBusiness, listProducts, listParties } from '../business/ledger.js';
import { parse } from '../nlu/index.js';
import { translateReply } from '../nlu/llmParser.js';
import { respond } from '../dialogue/manager.js';
import { reply, speakable, langOf } from '../dialogue/replies.js';
import { detectScript } from '../nlu/normalize.js';
import { transcribe } from '../speech/stt.js';
import { synthesize } from '../speech/tts.js';
import { enqueue } from './queue.js';

const TEMPLATE_LANGS = new Set(['roman', 'urdu', 'hindi']);

/**
 * @param {object} db
 * @param {{ channel: 'whatsapp'|'simulator', from: string, messageId?: string, kind: 'audio'|'text',
 *           audio?: Buffer, mime?: string, text?: string, wantVoice?: boolean }} msg
 */
export function handleMessage(db, msg) {
  return enqueue(msg.from, () => process(db, msg));
}

async function process(db, msg) {
  const business = await getOrCreateBusiness(db, msg.from);

  // WhatsApp retries webhooks; the unique message id makes the second delivery a no-op.
  const ins = await db.query(
    `INSERT INTO messages (business_id, wa_message_id, channel, kind) VALUES ($1, $2, $3, $4)
     ON CONFLICT (wa_message_id) DO NOTHING RETURNING id`,
    [business.id, msg.messageId || null, msg.channel, msg.kind]);
  if (!ins.rows[0]) return { duplicate: true };
  const messageId = ins.rows[0].id;

  let transcript = (msg.text || '').trim();
  if (msg.kind === 'audio' && !transcript) {
    try {
      transcript = await transcribe(msg.audio, msg.mime);
    } catch (err) {
      const text = reply(err.code === 'STT_UNAVAILABLE' ? 'voice_unavailable' : 'empty_voice', business.language);
      await finish(db, messageId, { transcript: null, text, intent: 'error', parser: null, language: business.language });
      return { transcript: null, reply: text, speech: speakable(text, business.language), language: business.language, intent: 'error' };
    }
  }
  if (!transcript) {
    const text = reply('empty_voice', business.language);
    return { transcript, reply: text, speech: speakable(text, business.language), language: business.language, intent: 'error' };
  }

  const ctx = { products: await listProducts(db, business.id), parties: await listParties(db, business.id), messageId };
  const parsed = await parse(transcript, ctx);
  const result = await respond(db, business, parsed, transcript, ctx);

  // reply language: the language spoken in this message
  let language = parsed.language || detectScript(transcript);
  let text = result.text;
  if (!TEMPLATE_LANGS.has(language)) {
    if (hasAI()) { try { text = await translateReply(text, language); } catch { language = 'roman'; } }
    else language = 'roman';
  }
  if (TEMPLATE_LANGS.has(language) && language !== business.language) {
    await db.query('UPDATE businesses SET language = $1 WHERE id = $2', [language, business.id]);
  }

  const speech = speakable(text, langOf(language));
  let audio = null;
  if (msg.wantVoice !== false && hasAI()) {
    try { audio = await synthesize(speech); } catch (err) { console.warn('[tts]', err.message); }
  }

  await finish(db, messageId, { transcript, text, intent: result.intent, parser: parsed.parser, language });
  return { transcript, reply: text, speech, language, intent: result.intent, parser: parsed.parser, audio, parsed };
}

async function finish(db, id, { transcript, text, intent, parser, language }) {
  await db.query('UPDATE messages SET transcript = $1, reply = $2, intent = $3, parser = $4, language = $5 WHERE id = $6',
    [transcript, text, intent, parser, language, id]);
}

export const capabilities = () => ({ serverSpeech: hasAI(), nlu: config.nluMode === 'rules' || !hasAI() ? 'rules' : 'llm' });
