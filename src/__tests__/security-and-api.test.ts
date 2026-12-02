import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createSessionToken,
  getAdminPasswordConfig,
  verifyAdminPassword,
  verifySessionToken,
} from '@/lib/auth';
import { createRsvpWithGift, getBootstrapData } from '@/lib/db';
import { rsvpSubmissionSchema } from '@/lib/validators';
import { GET as bootstrapGet } from '@/app/api/public/bootstrap/route';
import { POST as rsvpPost } from '@/app/api/public/rsvp/route';

const tmpDir = path.join(os.tmpdir(), `bebe-vitest-${process.pid}`);
const tmpDbPath = path.join(tmpDir, 'test-db.json');

beforeEach(async () => {
  process.env.BABY_SHOWER_DATA_FILE = tmpDbPath;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

afterAll(async () => {
  delete process.env.BABY_SHOWER_DATA_FILE;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Seguridad, Cero Filtración PII y Lógica de Regalos', () => {
  it('nunca filtra teléfonos, nombres de aportantes ni montos individuales en /api/public/bootstrap', async () => {
    const communalGiftId = '11111111-1111-4111-8111-111111111101';
    const individualGiftId = '11111111-1111-4111-8111-111111111104';

    const rsvp1 = rsvpSubmissionSchema.parse({
      guestName: 'Tía Secreta',
      guestPhone: '3109998888',
      attending: true,
      adultsCount: 2,
      childrenCount: 0,
      giftMode: 'communal',
      selectedGiftId: communalGiftId,
      contributionAmount: 150000,
      deliveryMethod: 'nequi_llave',
      dedicationMessage: 'Mensaje privado solo para papás',
      showDedicationPublicly: false,
    });

    await createRsvpWithGift(rsvp1);

    const rsvp2 = rsvpSubmissionSchema.parse({
      guestName: 'Primo Oculto',
      guestPhone: '3207776666',
      attending: true,
      adultsCount: 1,
      childrenCount: 0,
      giftMode: 'individual',
      selectedGiftId: individualGiftId,
      contributionAmount: 0,
      deliveryMethod: 'in_person',
      showDedicationPublicly: false,
    });

    await createRsvpWithGift(rsvp2);

    const req = new NextRequest('http://localhost:3000/api/public/bootstrap?grupo=familia-reyes');
    const res = await bootstrapGet(req);
    expect(res.status).toBe(200);

    const bodyText = await res.text();
    const payload = JSON.parse(bodyText);

    // Ningún dato personal o de contacto debe existir en la respuesta pública
    expect(bodyText).not.toContain('3109998888');
    expect(bodyText).not.toContain('3207776666');
    expect(bodyText).not.toContain('Tía Secreta');
    expect(bodyText).not.toContain('Primo Oculto');
    expect(bodyText).not.toContain('Mensaje privado solo para papás');
    expect(bodyText).not.toContain('contributorName');
    expect(bodyText).not.toContain('contributorPhone');
    expect(bodyText).not.toContain('guestPhone');

    const communalGift = payload.gifts.find((g: { id: string }) => g.id === communalGiftId);
    expect(communalGift.collectedAmount).toBe(150000);
    expect(communalGift.contributorsCount).toBe(1);
    expect(communalGift.hasContributors).toBe(true);
    expect(communalGift.progressPercent).toBe(Math.round((150000 / 950000) * 100));

    const individualGift = payload.gifts.find((g: { id: string }) => g.id === individualGiftId);
    expect(individualGift.isReserved).toBe(true);
    expect(payload.group?.slug).toBe('familia-reyes');
  });

  it('impide doble reserva (409 Conflict) en regalos individuales', async () => {
    const individualGiftId = '11111111-1111-4111-8111-111111111105';

    const firstReq = new NextRequest('http://localhost:3000/api/public/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.1' },
      body: JSON.stringify({
        guestName: 'Invitado Uno',
        guestPhone: '3001112233',
        attending: true,
        adultsCount: 1,
        childrenCount: 0,
        giftMode: 'individual',
        selectedGiftId: individualGiftId,
      }),
    });
    const firstRes = await rsvpPost(firstReq);
    expect(firstRes.status).toBe(201);

    const secondReq = new NextRequest('http://localhost:3000/api/public/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.2' },
      body: JSON.stringify({
        guestName: 'Invitado Dos',
        guestPhone: '3004445566',
        attending: true,
        adultsCount: 1,
        childrenCount: 0,
        giftMode: 'individual',
        selectedGiftId: individualGiftId,
      }),
    });
    const secondRes = await rsvpPost(secondReq);
    expect(secondRes.status).toBe(409);
  });

  it('firma y valida sesiones del Panel de Papás y rechaza tokens alterados o expirados', () => {
    const { password } = getAdminPasswordConfig();
    expect(verifyAdminPassword(password)).toBe(true);
    expect(verifyAdminPassword('clave-incorrecta')).toBe(false);

    const now = 1_700_000_000;
    const validToken = createSessionToken(now);
    expect(verifySessionToken(validToken, now + 60)).toBe(true);

    // Alterar último carácter de la firma
    const lastChar = validToken.slice(-1);
    const altered = validToken.slice(0, -1) + (lastChar === 'a' ? 'b' : 'a');
    expect(verifySessionToken(altered, now + 60)).toBe(false);

    // Token expirado
    expect(verifySessionToken(validToken, now + 60 * 60 * 24 * 8)).toBe(false);
  });

  it('mantiene RLS activado en las 5 tablas de Supabase sin políticas abiertas para anon', async () => {
    const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/001_baby_shower_schema.sql');
    const sql = await fs.readFile(sqlPath, 'utf8');
    const lower = sql.toLowerCase();

    for (const table of [
      'event_settings',
      'invitation_groups',
      'gifts',
      'rsvps',
      'gift_contributions',
    ]) {
      expect(lower).toContain(`alter table public.${table} enable row level security`);
    }

    expect(lower).not.toContain('to anon');
    expect(lower).not.toContain('create policy');

    const bootstrap = await getBootstrapData();
    expect(bootstrap.settings.nequiNumber).toBe('3503443140');
  });

  it('tolera archivos con UTF-8 BOM y rutas no escribibles sin romper el arranque público', async () => {
    await fs.mkdir(tmpDir, { recursive: true });
    const seedBootstrap = await getBootstrapData('familia-ramirez');
    expect(seedBootstrap.group?.slug).toBe('familia-ramirez');

    // Simular archivo JSON con BOM UTF-8
    const currentRaw = await fs.readFile(tmpDbPath, 'utf8');
    await fs.writeFile(tmpDbPath, `\uFEFF${currentRaw}`, 'utf8');
    const bomBootstrap = await getBootstrapData();
    expect(bomBootstrap.gifts.length).toBeGreaterThan(0);

    // Simular ruta imposible/no escribible (archivo usado como directorio padre)
    const blockerFile = path.join(tmpDir, 'blocker');
    await fs.writeFile(blockerFile, 'x', 'utf8');
    process.env.BABY_SHOWER_DATA_FILE = path.join(blockerFile, 'db.json');
    const resilientBootstrap = await getBootstrapData();
    expect(resilientBootstrap.settings.babyName).toContain('Gabriel Eduardo');
  });
});
