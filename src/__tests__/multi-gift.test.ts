import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { POST as rsvpPost } from '@/app/api/public/rsvp/route';
import { getAdminDashboard, getBootstrapData } from '@/lib/db';

const tmpDir = path.join(os.tmpdir(), `bebe-multigift-vitest-${process.pid}`);
const tmpDbPath = path.join(tmpDir, 'test-db.json');

beforeEach(async () => {
  process.env.BABY_SHOWER_DATA_FILE = tmpDbPath;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

afterAll(async () => {
  delete process.env.BABY_SHOWER_DATA_FILE;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Canastilla Multi-Regalo (múltiples listas, cantidades, medio por regalo y expansión de cupos)', () => {
  it('permite combinar 2 comunitarios (con medios distintos) + 2 individuales con cantidades + Lluvia de Sobres + otro detalle en un solo RSVP sin filtrar PII', async () => {
    const strollerId = '11111111-1111-4111-8111-111111111101'; // communal, 890k
    const cribId = '11111111-1111-4111-8111-111111111102'; // communal, 600k
    const diapers3Id = '11111111-1111-4111-8111-111111111115'; // individual, maxUnits 5
    const wipesId = '11111111-1111-4111-8111-111111111116'; // individual, maxUnits 6

    const res = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.20.0.1' },
        body: JSON.stringify({
          guestName: 'Tía Generosa',
          guestPhone: '3107778899',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          giftMode: 'communal',
          giftSelections: [
            {
              giftId: strollerId,
              category: 'communal',
              amount: 150000,
              quantity: 1,
              deliveryMethod: 'nequi_llave',
            },
            {
              giftId: cribId,
              category: 'communal',
              amount: 100000,
              quantity: 1,
              deliveryMethod: 'in_person',
            },
            {
              giftId: diapers3Id,
              category: 'individual',
              amount: 80000,
              quantity: 2,
              deliveryMethod: 'in_person',
            },
            {
              giftId: wipesId,
              category: 'individual',
              amount: 55000,
              quantity: 1,
              deliveryMethod: 'in_person',
            },
          ],
          includeEnvelope: true,
          autoExpandExhaustedIndividual: true,
          customGiftNote: 'Cobija tejida a mano',
          dedicationMessage: 'Con todo nuestro cariño para Gabriel',
        }),
      }),
    );

    expect(res.status).toBe(201);
    const json = (await res.json()) as {
      ok: boolean;
      rsvpId: string;
      allocations: Array<{ giftId: string; category?: string; quantity?: number }>;
    };
    expect(json.ok).toBe(true);
    expect(json.allocations).toHaveLength(4);

    // Verificar aportes separados en Admin (1 stroller + 1 crib + 2 diapers + 1 wipes = 5 registros)
    const dashboard = await getAdminDashboard();
    const contribs = dashboard.contributions.filter((c) => c.rsvpId === json.rsvpId);
    expect(contribs).toHaveLength(5);

    const strollerContrib = contribs.find((c) => c.giftId === strollerId)!;
    const cribContrib = contribs.find((c) => c.giftId === cribId)!;
    expect(strollerContrib.amount).toBe(150000);
    expect(strollerContrib.deliveryMethod).toBe('nequi_llave');
    expect(cribContrib.amount).toBe(100000);
    expect(cribContrib.deliveryMethod).toBe('in_person');
    expect(contribs.filter((c) => c.giftId === diapers3Id)).toHaveLength(2);
    expect(contribs.filter((c) => c.giftId === wipesId)).toHaveLength(1);

    const savedRsvp = dashboard.rsvps.find((r) => r.id === json.rsvpId)!;
    expect(savedRsvp.customGiftNote).toContain('Cobija tejida a mano');
    expect(savedRsvp.customGiftNote).toContain('Lluvia de Sobres');

    // Verificar proyección pública sin PII y totales actualizados
    const bootstrap = await getBootstrapData();
    const serialized = JSON.stringify(bootstrap);
    expect(serialized).not.toContain('3107778899');
    expect(serialized).not.toContain('Tía Generosa');
    expect(bootstrap.gifts.find((g) => g.id === strollerId)?.collectedAmount).toBe(150000);
    expect(bootstrap.gifts.find((g) => g.id === cribId)?.collectedAmount).toBe(100000);
    expect(bootstrap.gifts.find((g) => g.id === diapers3Id)?.reservedUnits).toBe(2);
    expect(bootstrap.gifts.find((g) => g.id === wipesId)?.reservedUnits).toBe(1);
  });

  it('agrega un cupo automáticamente cuando un regalo individual ya estaba agotado y se envía en canastilla multi-regalo', async () => {
    const tubId = '11111111-1111-4111-8111-111111111105'; // maxUnits: 1

    const first = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.21.0.1' },
        body: JSON.stringify({
          guestName: 'Primer Invitado',
          guestPhone: '3110001101',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          giftMode: 'individual',
          selectedGiftId: tubId,
        }),
      }),
    );
    expect(first.status).toBe(201);

    // Segundo invitado en modo multi-regalo con autoExpandExhaustedIndividual: true -> expande cupo de 1 a 2
    const second = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.21.0.2' },
        body: JSON.stringify({
          guestName: 'Segundo Invitado',
          guestPhone: '3110001102',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          giftMode: 'individual',
          giftSelections: [
            {
              giftId: tubId,
              category: 'individual',
              amount: 180000,
              quantity: 1,
              deliveryMethod: 'in_person',
            },
          ],
          autoExpandExhaustedIndividual: true,
        }),
      }),
    );
    expect(second.status).toBe(201);
    const secondJson = (await second.json()) as {
      allocations: Array<{ expandedUnits?: boolean }>;
    };
    expect(secondJson.allocations[0]?.expandedUnits).toBe(true);

    const bootstrap = await getBootstrapData();
    const tubGift = bootstrap.gifts.find((g) => g.id === tubId)!;
    expect(tubGift.maxUnits).toBe(2);
    expect(tubGift.reservedUnits).toBe(2);
  });

  it('rechaza con 400 cuando se supera el tope preventivo de 15 regalos/cupos por confirmación', async () => {
    const diapers3Id = '11111111-1111-4111-8111-111111111115';
    const wipesId = '11111111-1111-4111-8111-111111111116';

    const overCap = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.22.0.1' },
        body: JSON.stringify({
          guestName: 'Invitado Exceso',
          guestPhone: '3120001199',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          giftMode: 'individual',
          giftSelections: [
            { giftId: diapers3Id, category: 'individual', amount: 80000, quantity: 10 },
            { giftId: wipesId, category: 'individual', amount: 55000, quantity: 6 },
          ],
        }),
      }),
    );

    expect(overCap.status).toBe(400);
  });

  it('valida la seguridad y bloqueos atómicos de la migración 008_multi_gift_rsvp.sql', async () => {
    const sql = await fs.readFile(
      path.resolve(process.cwd(), 'supabase/migrations/008_multi_gift_rsvp.sql'),
      'utf8',
    );
    const lower = sql.toLowerCase();
    expect(lower).toContain('create_rsvp_multi_gift');
    expect(lower).toContain('for update');
    expect(lower).toContain('from public, anon, authenticated');
    expect(lower).toContain('to service_role');
  });
});
