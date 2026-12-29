import { buildWhatsappUrl } from './format';

export const DEFAULT_SUPPORT_WHATSAPP = '573503443140';

export interface ClientErrorTelemetryPayload {
  event: 'client_error_boundary';
  name: string;
  message: string;
  digest: string | null;
  path: string | null;
  timestamp: string;
}

export function buildErrorSupportPayload(
  error: Error & { digest?: string },
  pathname?: string | null,
): ClientErrorTelemetryPayload {
  return {
    event: 'client_error_boundary',
    name: error.name || 'Error',
    message: error.message || 'Error inesperado',
    digest: error.digest?.trim() || null,
    path: pathname?.trim() || null,
    timestamp: new Date().toISOString(),
  };
}

export function reportClientBoundaryError(
  error: Error & { digest?: string },
  pathname?: string | null,
): ClientErrorTelemetryPayload {
  const payload = buildErrorSupportPayload(error, pathname);
  console.error('[Client Error Boundary]', payload);

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    void fetch('/api/public/client-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        name: payload.name,
        message: payload.message,
        stack: error.stack ? error.stack.slice(0, 4000) : null,
        digest: payload.digest,
        path: payload.path,
      }),
    }).catch(() => {
      // Best-effort: nunca afectar la pantalla de recuperación del usuario
    });
  }

  return payload;
}

export function buildErrorWhatsappSupportUrl(options: {
  phone?: string | null;
  digest?: string | null;
  pathname?: string | null;
}): string {
  const phone =
    options.phone?.trim() ||
    process.env.NEXT_PUBLIC_WHATSAPP_CONTACT?.trim() ||
    DEFAULT_SUPPORT_WHATSAPP;
  const cleanPath = options.pathname?.trim() || '';
  const cleanDigest = options.digest?.trim() || '';

  const parts = [
    'Hola, tuve un inconveniente técnico al abrir la invitación del baby shower y necesito ayuda.',
  ];
  if (cleanPath) {
    parts.push(`Pantalla: ${cleanPath}.`);
  }
  if (cleanDigest) {
    parts.push(`(Ref: ${cleanDigest})`);
  }

  return buildWhatsappUrl(phone, parts.join(' '));
}
