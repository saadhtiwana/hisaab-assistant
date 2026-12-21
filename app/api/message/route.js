import { getDb } from '@/lib/server/db.js';
import { handleMessage } from '@/lib/pipeline/handleMessage.js';
import { sameOrigin, shopFrom } from '@/lib/server/session.js';
import { messageSchema } from '@/lib/server/schemas.js';
import { clientIp, rateLimit } from '@/lib/server/rateLimit.js';

const bad = (error, status = 400) => Response.json({ error }, { status });

export async function POST(req) {
  const from = shopFrom(req);
  if (!from) return bad('not signed in', 401);
  if (!sameOrigin(req)) return bad('forbidden', 403);

  // 20 messages a minute per address is far above what a person speaking can send
  const limit = rateLimit('msg:' + clientIp(req));
  if (!limit.ok) {
    return Response.json({ error: 'too many requests, try again shortly' }, {
      status: 429, headers: { 'Retry-After': String(limit.retryAfter) },
    });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return bad('body must be JSON');
  }
  const input = messageSchema.safeParse(body);
  if (!input.success) return bad(input.error.issues.map(i => (i.path.length ? i.path.join('.') + ': ' : '') + i.message).join('; '));
  const { text, audioBase64, mime } = input.data;

  try {
    const out = await handleMessage(await getDb(), {
      channel: 'simulator', from, kind: audioBase64 ? 'audio' : 'text',
      text: text || '', audio: audioBase64 ? Buffer.from(audioBase64, 'base64') : undefined, mime,
    });
    return Response.json({
      transcript: out.transcript, reply: out.reply, speech: out.speech, language: out.language,
      intent: out.intent, parser: out.parser, parsed: out.parsed,
      audioBase64: out.audio ? out.audio.toString('base64') : null,
    });
  } catch (err) {
    console.error('[message]', err);
    return bad('could not process the message', 500);
  }
}
