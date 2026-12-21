import { getDb } from '@/lib/server/db.js';
import { handleMessage } from '@/lib/pipeline/handleMessage.js';
import { sameOrigin, shopFrom } from '@/lib/server/session.js';

export async function POST(req) {
  const from = shopFrom(req);
  if (!from) return Response.json({ error: 'not signed in' }, { status: 401 });
  if (!sameOrigin(req)) return Response.json({ error: 'forbidden' }, { status: 403 });
  const body = await req.json();
  const { text, audioBase64, mime } = body;
  try {
    const out = await handleMessage(await getDb(), {
      channel: 'simulator', from, kind: audioBase64 ? 'audio' : 'text',
      text: text ? text.trim() : '', audio: audioBase64 ? Buffer.from(audioBase64, 'base64') : undefined, mime,
    });
    return Response.json({
      transcript: out.transcript, reply: out.reply, speech: out.speech, language: out.language,
      intent: out.intent, parser: out.parser, parsed: out.parsed,
      audioBase64: out.audio ? out.audio.toString('base64') : null,
    });
  } catch (err) {
    return Response.json({ error: err.message, stack: err.stack }, { status: 500 });
  }
}
