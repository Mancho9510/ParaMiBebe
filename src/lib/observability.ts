import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type ErrorLogSource = 'server_api' | 'client_boundary';
export type ErrorLogSeverity = 'error' | 'warn' | 'fatal';

export interface ErrorLogRecord {
  id: string;
  source: ErrorLogSource;
  severity: ErrorLogSeverity;
  errorName: string;
  message: string;
  stack: string | null;
  digest: string | null;
  route: string | null;
  context: Record<string, unknown>;
  createdAt: string;
}

export interface RecordErrorInput {
  source: ErrorLogSource;
  severity?: ErrorLogSeverity;
  errorName: string;
  message: string;
  stack?: string | null;
  digest?: string | null;
  route?: string | null;
  context?: Record<string, unknown>;
}

const MAX_LOCAL_ERROR_LOGS = 100;
const MAX_STACK_LENGTH = 4000;
const MAX_MESSAGE_LENGTH = 600;
const SENSITIVE_KEY_PATTERN =
  /phone|tel|password|secret|token|cookie|authorization|guestname|contributor/i;

const recentLocalErrorLogs: ErrorLogRecord[] = [];
let supabaseObsClient: SupabaseClient | null = null;
let supabaseObsClientKey = '';
let tableUnavailableUntil = 0;

function getSupabaseObsClient(): SupabaseClient | null {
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
  if (!supabaseObsClient || supabaseObsClientKey !== cacheKey) {
    supabaseObsClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    supabaseObsClientKey = cacheKey;
  }
  return supabaseObsClient;
}

function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

export function sanitizeErrorStack(stack?: string | null): string | null {
  if (!stack || typeof stack !== 'string') return null;
  const trimmed = stack.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_STACK_LENGTH);
}

export function sanitizeTelemetryContext(
  context?: Record<string, unknown>,
): Record<string, unknown> {
  if (!context || typeof context !== 'object') return {};
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(context)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (value === null || value === undefined) continue;
    if (typeof value === 'boolean') {
      result[key] = value;
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      result[key] = value;
    } else if (typeof value === 'string') {
      result[key] = value.trim().slice(0, 200);
    }
  }
  return result;
}

export function clearLocalErrorLogs(): void {
  recentLocalErrorLogs.length = 0;
  tableUnavailableUntil = 0;
}

function getWebhookUrl(): string | null {
  const raw = process.env.ALERT_WEBHOOK_URL?.trim() || '';
  return /^https:\/\//i.test(raw) ? raw : null;
}

export async function recordErrorEvent(input: RecordErrorInput): Promise<ErrorLogRecord> {
  const record: ErrorLogRecord = {
    id: crypto.randomUUID(),
    source: input.source,
    severity: input.severity ?? 'error',
    errorName: (input.errorName || 'Error').trim().slice(0, 120),
    message: (input.message || 'Error inesperado').trim().slice(0, MAX_MESSAGE_LENGTH),
    stack: sanitizeErrorStack(input.stack),
    digest: input.digest?.trim().slice(0, 120) || null,
    route: input.route?.trim().slice(0, 200) || null,
    context: sanitizeTelemetryContext(input.context),
    createdAt: new Date().toISOString(),
  };

  // Registro síncrono inmediato en logs estructurados y ring buffer local
  console.error(
    JSON.stringify({
      level: record.severity,
      event: 'app_error',
      ...record,
    }),
  );

  recentLocalErrorLogs.unshift(record);
  if (recentLocalErrorLogs.length > MAX_LOCAL_ERROR_LOGS) {
    recentLocalErrorLogs.length = MAX_LOCAL_ERROR_LOGS;
  }

  const supabase = getSupabaseObsClient();
  if (supabase && Date.now() >= tableUnavailableUntil) {
    try {
      const { error } = await supabase.from('app_error_logs').insert({
        id: record.id,
        source: record.source,
        severity: record.severity,
        error_name: record.errorName,
        message: record.message,
        stack: record.stack,
        digest: record.digest,
        route: record.route,
        context: record.context,
        created_at: record.createdAt,
      });
      if (error && isMissingTableError(error)) {
        tableUnavailableUntil = Date.now() + 60_000;
      }
    } catch {
      // Nunca tumbar la respuesta principal por fallo de observabilidad
    }
  }

  const webhookUrl = getWebhookUrl();
  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `[${record.source}] ${record.errorName}: ${record.message}${record.route ? ` (${record.route})` : ''}`,
          event: 'app_error',
          ...record,
        }),
        signal: AbortSignal.timeout(3000),
      });
    } catch {
      // Alerta externa best-effort; no bloquear ni propagar errores
    }
  }

  return record;
}

function mapErrorLogFromDb(row: Record<string, unknown>): ErrorLogRecord {
  return {
    id: String(row.id),
    source: row.source === 'client_boundary' ? 'client_boundary' : 'server_api',
    severity:
      row.severity === 'fatal' || row.severity === 'warn' ? row.severity : 'error',
    errorName: String(row.error_name ?? 'Error'),
    message: String(row.message ?? ''),
    stack: row.stack ? String(row.stack) : null,
    digest: row.digest ? String(row.digest) : null,
    route: row.route ? String(row.route) : null,
    context:
      row.context && typeof row.context === 'object'
        ? (row.context as Record<string, unknown>)
        : {},
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export async function listRecentErrorLogs(limit = 50): Promise<{
  logs: ErrorLogRecord[];
  storageMode: 'supabase' | 'local-memory';
  migration011Pending: boolean;
  webhookConfigured: boolean;
}> {
  const safeLimit = Math.min(200, Math.max(1, Math.floor(Number(limit) || 50)));
  const webhookConfigured = Boolean(getWebhookUrl());
  const supabase = getSupabaseObsClient();

  if (!supabase) {
    return {
      logs: recentLocalErrorLogs.slice(0, safeLimit),
      storageMode: 'local-memory',
      migration011Pending: false,
      webhookConfigured,
    };
  }

  try {
    const { data, error } = await supabase
      .from('app_error_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(safeLimit);

    if (error) {
      if (isMissingTableError(error)) {
        return {
          logs: recentLocalErrorLogs.slice(0, safeLimit),
          storageMode: 'local-memory',
          migration011Pending: true,
          webhookConfigured,
        };
      }
      return {
        logs: recentLocalErrorLogs.slice(0, safeLimit),
        storageMode: 'local-memory',
        migration011Pending: false,
        webhookConfigured,
      };
    }

    return {
      logs: (data || []).map(mapErrorLogFromDb),
      storageMode: 'supabase',
      migration011Pending: false,
      webhookConfigured,
    };
  } catch {
    return {
      logs: recentLocalErrorLogs.slice(0, safeLimit),
      storageMode: 'local-memory',
      migration011Pending: false,
      webhookConfigured,
    };
  }
}
