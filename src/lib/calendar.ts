import { EVENT_TIME_ZONE } from './format';
import type { PublicEventSettings } from './types';

export const EVENT_DURATION_HOURS = 5;
export const EVENT_REMINDER_DAYS = [15, 7, 1] as const;

export interface CalendarLeafParts {
  monthShort: string;
  monthFull: string;
  dayNumber: string;
  year: string;
  weekdayShort: string;
  weekdayFull: string;
}

function formatUtcTimestamp(date: Date): string {
  return `${date.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function buildShortInviteUrl(origin: string, groupSlug?: string | null): string {
  const cleanOrigin = origin.trim().replace(/\/+$/, '');
  if (!cleanOrigin) return '';
  const cleanSlug = groupSlug?.trim().toLowerCase() ?? '';
  if (cleanSlug) {
    return `${cleanOrigin}/i/${encodeURIComponent(cleanSlug)}`;
  }
  return cleanOrigin;
}

export function buildCleanWhatsappLink(phone: string): string {
  const trimmed = phone.trim();
  const hadPlus = trimmed.includes('+');
  let cleanPhone = trimmed.replace(/\D/g, '');
  if (cleanPhone.length < 7) return '';
  if (!hadPlus && cleanPhone.startsWith('00') && cleanPhone.length >= 9) {
    cleanPhone = cleanPhone.slice(2);
  }
  if (cleanPhone.startsWith('5757') && cleanPhone.length === 14) {
    cleanPhone = cleanPhone.slice(2);
  }
  let fullPhone = cleanPhone;
  if (!hadPlus && cleanPhone.length <= 10 && !cleanPhone.startsWith('57')) {
    fullPhone = `57${cleanPhone}`;
  }
  return `https://wa.me/${fullPhone}`;
}

export function buildCalendarDescription(params: {
  settings: Pick<
    PublicEventSettings,
    'invitationPhrase' | 'parentsNames' | 'mapsUrl' | 'whatsappContact'
  >;
  shortInviteUrl?: string;
}): string {
  const { settings, shortInviteUrl } = params;
  const lines: string[] = [];

  if (settings.invitationPhrase?.trim()) {
    lines.push(settings.invitationPhrase.trim());
  }
  if (settings.parentsNames?.trim()) {
    lines.push(`Papás: ${settings.parentsNames.trim()}`);
  }
  if (settings.mapsUrl?.trim()) {
    lines.push(`Ubicación (Google Maps): ${settings.mapsUrl.trim()}`);
  }
  if (shortInviteUrl?.trim()) {
    lines.push(`Invitación: ${shortInviteUrl.trim()}`);
  }

  const waLink = settings.whatsappContact
    ? buildCleanWhatsappLink(settings.whatsappContact)
    : '';
  if (waLink) {
    lines.push(`WhatsApp de contacto: ${waLink} (${settings.whatsappContact.trim()})`);
  }

  return lines.join('\n');
}

function capitalizeWord(value: string): string {
  const clean = value.replace(/\./g, '').trim();
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function getCalendarLeafParts(isoDate: string | null): CalendarLeafParts | null {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;

  const monthRaw = new Intl.DateTimeFormat('es-CO', {
    month: 'short',
    timeZone: EVENT_TIME_ZONE,
  }).format(date);
  const monthFullRaw = new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    timeZone: EVENT_TIME_ZONE,
  }).format(date);
  const weekdayRaw = new Intl.DateTimeFormat('es-CO', {
    weekday: 'short',
    timeZone: EVENT_TIME_ZONE,
  }).format(date);
  const weekdayFullRaw = new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    timeZone: EVENT_TIME_ZONE,
  }).format(date);
  const dayNumber = new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    timeZone: EVENT_TIME_ZONE,
  }).format(date);
  const year = new Intl.DateTimeFormat('es-CO', {
    year: 'numeric',
    timeZone: EVENT_TIME_ZONE,
  }).format(date);

  return {
    monthShort: monthRaw.replace(/\./g, '').trim().slice(0, 3).toUpperCase(),
    monthFull: capitalizeWord(monthFullRaw),
    dayNumber: dayNumber.trim(),
    year: year.trim(),
    weekdayShort: weekdayRaw.replace(/\./g, '').trim().slice(0, 3).toUpperCase(),
    weekdayFull: capitalizeWord(weekdayFullRaw),
  };
}

export function buildGoogleCalendarUrl(params: {
  settings: PublicEventSettings;
  shortInviteUrl?: string;
}): string | null {
  const { settings, shortInviteUrl } = params;
  if (!settings.eventDate) return null;
  const start = new Date(settings.eventDate);
  if (Number.isNaN(start.getTime())) return null;

  const end = new Date(start.getTime() + EVENT_DURATION_HOURS * 60 * 60 * 1000);
  const location = [settings.locationName, settings.locationAddress]
    .map((part) => part?.trim() || '')
    .filter(Boolean)
    .join(' — ');

  const search = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Baby Shower de ${settings.babyName}`,
    dates: `${formatUtcTimestamp(start)}/${formatUtcTimestamp(end)}`,
    details: buildCalendarDescription({ settings, shortInviteUrl }),
  });

  if (location) {
    search.set('location', location);
  }

  return `https://calendar.google.com/calendar/render?${search.toString()}`;
}

export function buildCalendarDownloadPath(groupSlug?: string | null): string {
  const cleanSlug = groupSlug?.trim().toLowerCase() ?? '';
  if (cleanSlug) {
    return `/api/public/calendar?grupo=${encodeURIComponent(cleanSlug)}`;
  }
  return '/api/public/calendar';
}

export function buildIcsContent(params: {
  settings: PublicEventSettings;
  groupSlug?: string | null;
  shortInviteUrl?: string;
}): string | null {
  const { settings, groupSlug, shortInviteUrl } = params;
  if (!settings.eventDate) return null;
  const start = new Date(settings.eventDate);
  if (Number.isNaN(start.getTime())) return null;

  const end = new Date(start.getTime() + EVENT_DURATION_HOURS * 60 * 60 * 1000);
  const location = [settings.locationName, settings.locationAddress]
    .map((part) => part?.trim() || '')
    .filter(Boolean)
    .join(' — ');
  const description = buildCalendarDescription({ settings, shortInviteUrl });
  const slugSegment = groupSlug?.trim().toLowerCase() || 'general';
  const uid = `baby-shower-${slugSegment}-${formatUtcTimestamp(start)}@paramibebe`;
  const summary = `Baby Shower de ${settings.babyName}`;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BabyShower//Invitacion//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatUtcTimestamp(new Date())}`,
    `DTSTART:${formatUtcTimestamp(start)}`,
    `DTEND:${formatUtcTimestamp(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
  ];

  if (location) {
    lines.push(`LOCATION:${escapeIcsText(location)}`);
  }
  if (shortInviteUrl?.trim()) {
    lines.push(`URL:${shortInviteUrl.trim()}`);
  }

  const alarmDescriptions: Record<(typeof EVENT_REMINDER_DAYS)[number], string> = {
    15: `Faltan 15 días para el Baby Shower de ${settings.babyName}`,
    7: `Faltan 7 días para el Baby Shower de ${settings.babyName}`,
    1: `¡Mañana es el Baby Shower de ${settings.babyName}! Te esperamos con cariño`,
  };

  for (const days of EVENT_REMINDER_DAYS) {
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `TRIGGER:-P${days}D`,
      `DESCRIPTION:${escapeIcsText(alarmDescriptions[days])}`,
      'END:VALARM',
    );
  }

  lines.push('END:VEVENT', 'END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
