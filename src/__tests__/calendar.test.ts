import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { GET as calendarGet } from '@/app/api/public/calendar/route';
import {
  buildCleanWhatsappLink,
  buildGoogleCalendarUrl,
  buildIcsContent,
  buildShortInviteUrl,
  EVENT_DURATION_HOURS,
  getCalendarLeafParts,
} from '@/lib/calendar';
import { updateEventSettings } from '@/lib/db';
import type { PublicEventSettings } from '@/lib/types';

const tmpDir = path.join(os.tmpdir(), `bebe-calendar-vitest-${process.pid}`);
const tmpDbPath = path.join(tmpDir, 'test-db.json');

beforeEach(async () => {
  process.env.BABY_SHOWER_DATA_FILE = tmpDbPath;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

afterAll(async () => {
  delete process.env.BABY_SHOWER_DATA_FILE;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

const SAMPLE_SETTINGS: PublicEventSettings = {
  babyName: 'Gabriel Eduardo Reyes Ramírez',
  parentsNames: 'Germán & Diana',
  invitationPhrase: 'Te invitamos al baby shower de nuestro hermoso regalo',
  eventDate: '2026-05-24T19:00:00.000Z',
  eventTimeLabel: '2:00 p. m.',
  locationName: 'Salón Nube Azul',
  locationAddress: 'Calle 100 # 15-20, Bogotá',
  mapsUrl: 'https://maps.google.com/?q=4.6869,-74.0486',
  nequiNumber: '3503443140',
  llaveBreB: '3503443140',
  whatsappContact: '573503443140',
  communalShortfallNote: '',
  themeVariant: 'boy',
  balloonStyle: 'watercolor_bubble',
  fontPreset: 'fredoka',
  giftGratitudeNote: '',
  updatedAt: '2026-12-18T00:00:00.000Z',
};

describe('Tarjeta de Calendario (Google Calendar + archivo universal .ics)', () => {
  it('construye enlaces cortos /i/<slug> y enlace limpio de WhatsApp', () => {
    expect(buildShortInviteUrl('https://paramibebe.vercel.app/', null)).toBe(
      'https://paramibebe.vercel.app',
    );
    expect(buildShortInviteUrl('https://paramibebe.vercel.app/', 'Familia-Reyes')).toBe(
      'https://paramibebe.vercel.app/i/familia-reyes',
    );
    expect(buildCleanWhatsappLink('350 344 3140')).toBe('https://wa.me/573503443140');
    expect(buildCleanWhatsappLink('+573503443140')).toBe('https://wa.me/573503443140');
    expect(getCalendarLeafParts('2026-05-24T19:00:00.000Z')?.dayNumber).toBe('24');
    expect(getCalendarLeafParts('2027-01-23T19:00:00.000Z')).toEqual({
      monthShort: 'ENE',
      monthFull: 'Enero',
      dayNumber: '23',
      year: '2027',
      weekdayShort: 'SÁB',
      weekdayFull: 'Sábado',
    });
    // Protección de zona horaria America/Bogota (UTC-5): 24 ene 01:00 UTC sigue siendo sábado 23 de enero de 2027 en Colombia
    expect(getCalendarLeafParts('2027-01-24T01:00:00.000Z')).toEqual({
      monthShort: 'ENE',
      monthFull: 'Enero',
      dayNumber: '23',
      year: '2027',
      weekdayShort: 'SÁB',
      weekdayFull: 'Sábado',
    });
  });

  it('genera URL de Google Calendar con 5 horas de duración, Maps, enlace corto y WhatsApp', () => {
    expect(EVENT_DURATION_HOURS).toBe(5);
    const shortUrl = 'https://paramibebe.vercel.app/i/familia-reyes';
    const rawUrl = buildGoogleCalendarUrl({
      settings: SAMPLE_SETTINGS,
      shortInviteUrl: shortUrl,
    });
    expect(rawUrl).toBeTruthy();

    const parsed = new URL(rawUrl!);
    expect(parsed.origin + parsed.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(parsed.searchParams.get('action')).toBe('TEMPLATE');
    expect(parsed.searchParams.get('dates')).toBe('20260524T190000Z/20260525T000000Z');
    const details = parsed.searchParams.get('details') ?? '';
    expect(details).toContain(SAMPLE_SETTINGS.mapsUrl);
    expect(details).toContain(shortUrl);
    expect(details).toContain('https://wa.me/573503443140');
    expect(parsed.searchParams.get('location')).toBe(
      'Salón Nube Azul — Calle 100 # 15-20, Bogotá',
    );
  });

  it('genera archivo .ics RFC 5545 con CRLF, 5h de duración y recordatorios a 15, 7 y 1 día antes', () => {
    const shortUrl = 'https://paramibebe.vercel.app/i/familia-reyes';
    const ics = buildIcsContent({
      settings: SAMPLE_SETTINGS,
      groupSlug: 'familia-reyes',
      shortInviteUrl: shortUrl,
    });
    expect(ics).toBeTruthy();
    expect(ics!).toContain('\r\n');
    expect(ics!.endsWith('\r\n')).toBe(true);
    expect(ics!).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics!).toContain('VERSION:2.0\r\n');
    expect(ics!).toContain('BEGIN:VEVENT\r\n');
    expect(ics!).toContain('DTSTART:20260524T190000Z\r\n');
    expect(ics!).toContain('DTEND:20260525T000000Z\r\n');
    expect(ics!).toContain('TRIGGER:-P15D\r\n');
    expect(ics!).toContain('TRIGGER:-P7D\r\n');
    expect(ics!).toContain('TRIGGER:-P1D\r\n');
    expect(ics!).toContain(`URL:${shortUrl}\r\n`);
    expect(ics!).toContain('https://maps.google.com/?q=4.6869\\,-74.0486');
    expect(ics!).toContain('https://wa.me/573503443140');
    expect(ics!).toContain('END:VEVENT\r\nEND:VCALENDAR\r\n');
  });

  it('GET /api/public/calendar devuelve 404 sin fecha y .ics válido con /i/<grupo> sin PII cuando hay fecha', async () => {
    const emptyRes = await calendarGet(
      new NextRequest('http://localhost:3000/api/public/calendar'),
    );
    expect(emptyRes.status).toBe(404);

    await updateEventSettings({
      eventDate: '2026-05-24T19:00:00.000Z',
      eventTimeLabel: '2:00 p. m.',
      locationName: 'Salón Nube Azul',
      locationAddress: 'Calle 100 # 15-20, Bogotá',
      mapsUrl: 'https://maps.google.com/?q=4.6869,-74.0486',
    });

    const okRes = await calendarGet(
      new NextRequest('http://localhost:3000/api/public/calendar?grupo=familia-reyes', {
        headers: {
          'x-forwarded-proto': 'https',
          'x-forwarded-host': 'paramibebe.vercel.app',
        },
      }),
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('content-type')).toContain('text/calendar');
    expect(okRes.headers.get('content-disposition')).toContain('baby-shower.ics');

    const body = await okRes.text();
    expect(body).toContain('DTSTART:20260524T190000Z');
    expect(body).toContain('DTEND:20260525T000000Z');
    expect(body).toContain('URL:https://paramibebe.vercel.app/i/familia-reyes');
    expect(body).toContain('TRIGGER:-P15D');
    expect(body).toContain('TRIGGER:-P7D');
    expect(body).toContain('TRIGGER:-P1D');
    expect(body).not.toContain('guestPhone');
    expect(body).not.toContain('contributorPhone');
  });
});
