import { NextResponse } from 'next/server';
import { tokenMatches } from './lib/server/session.js';

const dev = process.env.NODE_ENV !== 'production';

function contentSecurityPolicy(nonce) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}' https://fonts.googleapis.com${dev ? " 'unsafe-inline'" : ''}`,
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

export function proxy(req) {
  // First line of defence for /api/admin/*. The route handler checks the token again.
  if (req.nextUrl.pathname.startsWith('/api/admin')) {
    if (!tokenMatches(req.headers.get('x-admin-token'), process.env.ADMIN_TOKEN)) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Pages: a fresh nonce per response, so only scripts Next.js rendered can run.
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = contentSecurityPolicy(nonce);
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('Content-Security-Policy', csp);
  return res;
}

export const config = {
  matcher: [
    '/api/admin/:path*',
    {
      source: '/((?!api|_next/static|_next/image|icon.svg|noise.webp).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
