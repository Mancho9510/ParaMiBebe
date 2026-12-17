import { buildWhatsappUrl, formatEventDate } from './format';
import type { EventSettings, InvitationGroup } from './types';

export type DispatchChannel = 'manual_pc_clipboard' | 'render_webhook';

export interface DispatchPayload {
  inviteeId: string;
  inviteeName: string;
  phone: string;
  message: string;
  cardImageUrl: string;
  inviteUrl: string;
}

export interface MessageDispatcher {
  channel: DispatchChannel;
  dispatch: (payload: DispatchPayload) => Promise<{ ok: boolean; detail: string }>;
}

export function buildPersonalizedInvitationMessage(params: {
  inviteeName: string;
  group?: InvitationGroup | null;
  settings: Pick<
    EventSettings,
    | 'babyName'
    | 'parentsNames'
    | 'invitationPhrase'
    | 'eventDate'
    | 'eventTimeLabel'
    | 'locationName'
    | 'locationAddress'
  >;
  inviteUrl: string;
}): string {
  const { inviteeName, group, settings, inviteUrl } = params;
  const firstName = inviteeName.trim().split(/\s+/)[0] || inviteeName.trim();
  const formattedDate = formatEventDate(settings.eventDate);
  const whenText = formattedDate
    ? [formattedDate, settings.eventTimeLabel].filter(Boolean).join(' · ')
    : 'Fecha y hora muy pronto por confirmar';
  const whereText = [settings.locationName, settings.locationAddress]
    .filter(Boolean)
    .join(' — ');
  const phrase = group?.customMessage || settings.invitationPhrase;

  const lines = [
    `¡Hola ${firstName}! Con mucha ilusión ${settings.parentsNames} te invitamos al Baby Shower de *${settings.babyName}* ☁️✨`,
    phrase,
    `📅 *Cuándo:* ${whenText}`,
    whereText ? `📍 *Dónde:* ${whereText}` : '',
    `Confirma tu asistencia y mira los detalles aquí: ${inviteUrl}`,
  ].filter(Boolean);

  return lines.join('\n\n');
}

export function buildCardDownloadUrl(params: {
  origin: string;
  groupSlug?: string | null;
  guestName?: string | null;
  version?: string;
  download?: boolean;
}): string {
  const url = new URL('/api/invitacion/tarjeta', params.origin);
  if (params.groupSlug) url.searchParams.set('grupo', params.groupSlug);
  if (params.guestName) url.searchParams.set('guest', params.guestName);
  if (params.version) url.searchParams.set('v', params.version);
  if (params.download) url.searchParams.set('download', '1');
  return url.toString();
}

export async function copyCardImageAndOpenWhatsapp(params: {
  cardUrl: string;
  phone: string;
  message: string;
  fileName: string;
}): Promise<{ copiedToClipboard: boolean; downloadedFallback: boolean }> {
  let copiedToClipboard = false;
  let downloadedFallback = false;

  try {
    const response = await fetch(params.cardUrl, { cache: 'no-store' });
    if (response.ok) {
      const blob = await response.blob();
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof ClipboardItem !== 'undefined'
      ) {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob }),
          ]);
          copiedToClipboard = true;
        } catch {
          copiedToClipboard = false;
        }
      }

      if (!copiedToClipboard && typeof document !== 'undefined') {
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = params.fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(objectUrl);
        downloadedFallback = true;
      }
    }
  } catch {
    // Si falla la descarga de la tarjeta, igual abrir WhatsApp con el mensaje
  }

  const waUrl = buildWhatsappUrl(params.phone, params.message);
  if (typeof window !== 'undefined') {
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }

  return { copiedToClipboard, downloadedFallback };
}

/**
 * Stub desacoplado para Fase 2: envío automático por lotes desde un worker en Render
 * conectado a WhatsApp Business Cloud API cuando se configure `RENDER_DISPATCHER_URL`.
 */
export async function dispatchViaRenderWebhook(
  webhookUrl: string,
  payload: DispatchPayload,
  authToken?: string,
): Promise<{ ok: boolean; detail: string }> {
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    return {
      ok: false,
      detail: `Render dispatcher respondió con estado ${res.status}`,
    };
  }
  return { ok: true, detail: 'Enviado a cola de Render correctamente.' };
}
