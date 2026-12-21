// Text to speech. Returns OGG/Opus, the format WhatsApp plays as a voice note.
import { config, hasAI } from '../config.js';

export const ttsAvailable = () => hasAI();

export async function synthesize(text) {
  if (!hasAI()) return null;
  const res = await fetch(`${config.ai.baseUrl}/audio/speech`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.ai.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: config.ai.ttsModel, voice: config.ai.ttsVoice, input: text, response_format: 'opus' }),
  });
  if (!res.ok) throw new Error(`Speech synthesis failed: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
