import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  forbiddenOriginResponse,
  isSameOriginRequest,
} from '@/lib/auth';

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return forbiddenOriginResponse();
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
