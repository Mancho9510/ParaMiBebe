import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export const ADMIN_COOKIE_NAME = 'bebe_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 días

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  // Secreto determinista de desarrollo local cuando no hay .env.local configurado
  return crypto
    .createHash('sha256')
    .update(`bebe-gabriel-dev-secret:${process.cwd()}`)
    .digest('hex');
}

export function getAdminPasswordConfig(): {
  password: string;
  usingDefaultPassword: boolean;
} {
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  if (envPassword && envPassword.length > 0) {
    return { password: envPassword, usingDefaultPassword: false };
  }
  return { password: 'gabriel2026', usingDefaultPassword: true };
}

export function verifyAdminPassword(candidate: string): boolean {
  const { password } = getAdminPasswordConfig();
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(password, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createSessionToken(nowSeconds = Math.floor(Date.now() / 1000)): string {
  const exp = nowSeconds + SESSION_TTL_SECONDS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('hex');
  return `${payload}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [expRaw, nonce, signature] = parts;
  if (!expRaw || !nonce || !signature) return false;

  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < nowSeconds) return false;

  const payload = `${expRaw}.${nonce}`;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function unauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { error: 'No autorizado. Inicia sesión en el Panel de Papás.' },
    { status: 401 },
  );
}

export function getSessionCookieOptions() {
  return {
    name: ADMIN_COOKIE_NAME,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}
