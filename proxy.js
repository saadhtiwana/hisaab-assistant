import { NextResponse } from 'next/server';
import { tokenMatches } from './lib/server/session.js';

// First line of defence for /api/admin/*. The route handler checks the token again.
export function proxy(req) {
  if (!tokenMatches(req.headers.get('x-admin-token'), process.env.ADMIN_TOKEN)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  return NextResponse.next();
}

export const config = { matcher: '/api/admin/:path*' };
