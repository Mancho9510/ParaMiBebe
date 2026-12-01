import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import {
  createSessionToken,
  getSessionCookieOptions,
  verifyAdminPassword,
} from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/ratelimit';
import { adminLoginSchema } from '@/lib/validators';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const limit = checkRateLimit(`admin-login:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Demasiados intentos. Espera ${limit.retryAfterSeconds}s antes de reintentar.` },
        { status: 429 },
      );
    }

    const body = await request.json();
    const { password } = adminLoginSchema.parse(body);

    if (!verifyAdminPassword(password)) {
      return NextResponse.json(
        { error: 'Contraseña incorrecta.' },
        { status: 401 },
      );
    }

    const token = createSessionToken();
    const response = NextResponse.json({ ok: true });
    response.cookies.set({
      ...getSessionCookieOptions(),
      value: token,
    });
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
