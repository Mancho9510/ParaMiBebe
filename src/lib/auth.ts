import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export const ADMIN_COOKIE_NAME = 'bebe_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 días

function getConfiguredSessionSecret(): string | null {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  return null;
}

function getSessionSecret(isProd = process.env.NODE_ENV === 'production'): string | null {
  const configured = getConfiguredSessionSecret();
  if (configured) {
    return configured;
  }
  if (isProd) {
    return null;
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

export function isProductionAuthMisconfigured(
  isProd = process.env.NODE_ENV === 'production',
): boolean {
  if (!isProd) return false;
  const { usingDefaultPassword } = getAdminPasswordConfig();
  return usingDefaultPassword || getConfiguredSessionSecret() === null;
}

export function verifyAdminPassword(
  candidate: string,
  isProd = process.env.NODE_ENV === 'production',
): boolean {
  const { password, usingDefaultPassword } = getAdminPasswordConfig();
  if (isProd && usingDefaultPassword) {
    return false;
  }
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(password, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createSessionToken(
  nowSeconds = Math.floor(Date.now() / 1000),
  isProd = process.env.NODE_ENV === 'production',
): string {
  const secret = getSessionSecret(isProd);
  if (!secret) {
    throw new Error('SESSION_SECRET debe estar configurado en producción.');
  }
  const exp = nowSeconds + SESSION_TTL_SECONDS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  return `${payload}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  nowSeconds = Math.floor(Date.now() / 1000),
  isProd = process.env.NODE_ENV === 'production',
): boolean {
  if (!token || typeof token !== 'string') return false;
  const secret = getSessionSecret(isProd);
  if (!secret) return false;

  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [expRaw, nonce, signature] = parts;
  if (!expRaw || !nonce || !signature) return false;

  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < nowSeconds) return false;

  const payload = `${expRaw}.${nonce}`;
  const expectedSig = crypto
    .createHmac('sha256', secret)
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

export function isSameOriginRequest(request: Request): boolean {
  const host = (
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  const origin = request.headers.get('origin');
  if (origin) {
    try {
      return Boolean(host) && new URL(origin).host.toLowerCase() === host;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get('referer');
  if (referer) {
    try {
      return Boolean(host) && new URL(referer).host.toLowerCase() === host;
    } catch {
      return false;
    }
  }

  return true;
}

export function unauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { error: 'No autorizado. Inicia sesión en el Panel de Papás.' },
    { status: 401 },
  );
}

export function forbiddenOriginResponse(): NextResponse {
  return NextResponse.json(
    { error: 'Origen de solicitud no permitido.' },
    { status: 403 },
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

const GUEST_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 180; // 180 días

function getGuestTokenSecret(isProd = process.env.NODE_ENV === 'production'): string | null {
  const configured =
    process.env.SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    '';
  if (configured.length >= 16) {
    return configured;
  }
  if (isProd) {
    return null;
  }
  return crypto
    .createHash('sha256')
    .update(`bebe-gabriel-guest-dev-secret:${process.cwd()}`)
    .digest('hex');
}

export function createGuestRsvpToken(
  rsvpId: string,
  phoneDigits: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  isProd = process.env.NODE_ENV === 'production',
): string {
  const secret = getGuestTokenSecret(isProd);
  if (!secret) {
    throw new Error('SESSION_SECRET o clave de Supabase debe estar configurada en producción.');
  }
  const exp = nowSeconds + GUEST_TOKEN_TTL_SECONDS;
  const payload = `guest-rsvp-v1:${rsvpId}:${exp}:${phoneDigits}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  return `${rsvpId}.${exp}.${signature}`;
}

export function parseGuestRsvpTokenId(token: string | null | undefined): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  const [rsvpId, expRaw, signature] = parts;
  if (!rsvpId || !expRaw || !signature) return null;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp)) return null;
  return rsvpId;
}

export function verifyGuestRsvpToken(
  token: string | null | undefined,
  expectedRsvpId: string,
  expectedPhoneDigits: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  isProd = process.env.NODE_ENV === 'production',
): boolean {
  if (!token || typeof token !== 'string') return false;
  const secret = getGuestTokenSecret(isProd);
  if (!secret) return false;

  const parts = token.trim().split('.');
  if (parts.length !== 3) return false;

  const [rsvpId, expRaw, signature] = parts;
  if (!rsvpId || !expRaw || !signature) return false;
  if (rsvpId !== expectedRsvpId) return false;

  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < nowSeconds) return false;

  const payload = `guest-rsvp-v1:${rsvpId}:${expRaw}:${expectedPhoneDigits}`;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

