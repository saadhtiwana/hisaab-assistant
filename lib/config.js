// All settings come from environment variables (see .env.example). Next.js loads .env itself.
// Without any keys the app still runs end to end: the browser simulator does speech
// recognition and speech output, and the built-in rule parser understands the commands.
const env = process.env;

export const config = {
  // Vercel functions have no persistent disk, so the books live in memory per instance there.
  dataDir: env.DATA_DIR || (env.VERCEL ? 'memory' : './data/pg'),
  // OpenAI-compatible AI services. Each one is optional.
  ai: {
    apiKey: env.OPENAI_API_KEY || '',
    baseUrl: (env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    sttModel: env.STT_MODEL || 'gpt-4o-transcribe',
    nluModel: env.NLU_MODEL || 'gpt-4o-mini',
    ttsModel: env.TTS_MODEL || 'gpt-4o-mini-tts',
    ttsVoice: env.TTS_VOICE || 'alloy',
  },
  nluMode: env.NLU_MODE || 'auto', // auto | rules | llm
  pendingTtlMinutes: Number(env.PENDING_TTL_MINUTES || 10),
};

export const hasAI = () => Boolean(config.ai.apiKey);
