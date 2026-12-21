// Speech to text. WhatsApp voice notes arrive as OGG/Opus; the simulator sends WebM/Opus.
import { config, hasAI } from '../config.js';

// A short vocabulary prompt helps the model spell shop words consistently.
const PROMPT = 'Dukaan ka hisaab: cheeni, aata, chawal, daal, ghee, kilo, darjan, rupay, udhaar, becha, khareeda, kharcha. چینی، آٹا، کلو، روپے، ادھار۔';

export const sttAvailable = () => hasAI();

export async function transcribe(buffer, mime = 'audio/ogg') {
  if (!hasAI()) throw Object.assign(new Error('Speech-to-text is not configured'), { code: 'STT_UNAVAILABLE' });
  const ext = mime.includes('webm') ? 'webm' : mime.includes('mp4') || mime.includes('m4a') ? 'm4a' : mime.includes('wav') ? 'wav' : 'ogg';
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mime }), `voice.${ext}`);
  form.append('model', config.ai.sttModel);
  form.append('prompt', PROMPT);
  const res = await fetch(`${config.ai.baseUrl}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.ai.apiKey}` },
    body: form,
  });
  if (!res.ok) throw new Error(`Transcription failed: ${res.status}`);
  const data = await res.json();
  return (data.text || '').trim();
}
