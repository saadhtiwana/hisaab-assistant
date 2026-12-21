import { NextResponse } from 'next/server';

// Only the admin can call /api/admin/*.
export function proxy(req) {
  if (req.headers.get('x-admin-token') !== process.env.NEXT_PUBLIC_ADMIN_TOKEN) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  return NextResponse.next();
}

export const config = { matcher: '/api/admin/:path*' };
