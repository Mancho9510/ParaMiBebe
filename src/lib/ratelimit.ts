import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 2000;
let lastSweepAt = 0;
let supabaseRateLimitClient: SupabaseClient | null = null;
let supabaseRateLimitClientKey = '';
let rpcUnavailableUntil = 0;

function getSupabaseRateLimitClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    '';
  const configured =
    url.startsWith('https://') &&
    !url.includes('TU-NUEVO-PROYECTO') &&
    key.length > 20 &&
    !key.includes('TU-SERVICE-ROLE-KEY') &&
    !key.includes('TU-SECRET-KEY-PRIVADA');
  if (!configured) return null;

  const cacheKey = `${url}|${key}`;
  if (!supabaseRateLimitClient || supabaseRateLimitClientKey !== cacheKey) {
    supabaseRateLimitClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    supabaseRateLimitClientKey = cacheKey;
  }
  return supabaseRateLimitClient;
}

function isMissingRpcError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === '42883' ||
    error.code === 'PGRST202' ||
    msg.includes('could not find the function')
  );
}

function pruneExpiredBuckets(now: number) {
  if (buckets.size < 500 && now - lastSweepAt < 60_000) {
    return;
  }
  lastSweepAt = now;
  for (const [key, bucket] of buckets.entries()) {
    if (now >= bucket.resetAt) {
      buckets.delete(key);
    }
  }
  // Si aún supera el límite máximo bajo tráfico extremo, elimina las entradas más antiguas
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
}

/**
 * Limitador ligero en memoria por clave (IP + ruta) para entorno local/pruebas
 * y como respaldo automático cuando Supabase no está disponible.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  pruneExpiredBuckets(now);

  const current = buckets.get(key);

  if (!current || now >= current.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  if (current.count >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitBuckets(): void {
  buckets.clear();
  lastSweepAt = 0;
  rpcUnavailableUntil = 0;
}

/**
 * Limitador distribuido respaldado por Supabase (RPC check_api_rate_limit) con
 * degradación limpia al limitador en memoria si no está configurado o aún falta la migración 010.
 */
export async function checkRateLimitDistributed(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const supabase = getSupabaseRateLimitClient();
  if (!supabase || Date.now() < rpcUnavailableUntil) {
    return checkRateLimit(key, limit, windowMs);
  }

  try {
    const { data, error } = await supabase.rpc('check_api_rate_limit', {
      p_key: key,
      p_limit: limit,
      p_window_ms: windowMs,
    });

    if (error) {
      if (isMissingRpcError(error)) {
        rpcUnavailableUntil = Date.now() + 60_000;
      }
      return checkRateLimit(key, limit, windowMs);
    }

    if (data && typeof data === 'object') {
      const payload = data as {
        allowed?: unknown;
        remaining?: unknown;
        retryAfterSeconds?: unknown;
      };
      return {
        allowed: Boolean(payload.allowed),
        remaining: Math.max(0, Number(payload.remaining ?? 0)),
        retryAfterSeconds: Math.max(0, Number(payload.retryAfterSeconds ?? 0)),
      };
    }

    return checkRateLimit(key, limit, windowMs);
  } catch {
    return checkRateLimit(key, limit, windowMs);
  }
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return headers.get('x-real-ip')?.trim() || '127.0.0.1';
}
