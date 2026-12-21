import { z } from 'zod';

// About 1.5 MB of audio once base64 encoded; a 60 second voice note is far smaller.
const MAX_AUDIO_B64 = 2_000_000;

export const messageSchema = z
  .object({
    text: z.string().trim().max(500, 'text is longer than 500 characters').optional(),
    audioBase64: z.string().max(MAX_AUDIO_B64, 'audio is too large').regex(/^[A-Za-z0-9+/=]*$/, 'audio must be base64').optional(),
    mime: z.string().regex(/^audio\/[a-z0-9.+-]+(;\s*codecs=[a-z0-9.,-]+)?$/i, 'mime must be an audio type').optional(),
  })
  .strict()
  .refine(m => m.text || m.audioBase64, { message: 'send text or audioBase64' });
