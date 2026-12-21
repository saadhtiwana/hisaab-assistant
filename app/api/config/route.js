import { capabilities } from '@/lib/pipeline/handleMessage.js';

export function GET() {
  return Response.json(capabilities());
}
