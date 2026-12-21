import { cookies } from 'next/headers';
import { COOKIE, cookieOptions, newShopNumber, sameOrigin, sign, verify } from '@/lib/server/session.js';

// Gives this browser its own demo shop in a signed, httpOnly cookie (or keeps the one it has).
export async function POST(req) {
  if (!sameOrigin(req)) return Response.json({ error: 'forbidden' }, { status: 403 });
  const jar = await cookies();
  let shop = verify(jar.get(COOKIE)?.value);
  if (!shop) {
    shop = newShopNumber();
    jar.set(COOKIE, sign(shop), cookieOptions);
  }
  return Response.json({ shop });
}
