import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { POST as duplicateCheckPost } from '@/app/api/public/rsvp/check-duplicate/route';
import { POST as lookupPost } from '@/app/api/public/rsvp/lookup/route';
import { PATCH as rsvpPatch, POST as rsvpPost } from '@/app/api/public/rsvp/route';
import {
  createGroup,
  createSuperGroup,
  deleteSuperGroup,
  executeGroupPoolAction,
  getAdminDashboard,
  getBootstrapData,
  updateContributionStatus,
  updateEventSettings,
} from '@/lib/db';
import { formatEventDate } from '@/lib/format';
import {
  renderFullInvitationCard,
  renderOgInvitationImage,
} from '@/lib/invitation-card-renderer';
import type { RsvpLookupResult } from '@/lib/types';

const tmpDir = path.join(os.tmpdir(), `bebe-super-groups-vitest-${process.pid}`);
const tmpDbPath = path.join(tmpDir, 'test-db.json');

beforeEach(async () => {
  process.env.BABY_SHOWER_DATA_FILE = tmpDbPath;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

afterAll(async () => {
  delete process.env.BABY_SHOWER_DATA_FILE;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Invitados que regresan (Mi Inscripción), detección sin PII y protección de aportes confirmados', () => {
  it('emite guestToken, protege PII en lookup, preserva aportes confirmados y mantiene el contrato de check-duplicate', async () => {
    const strollerId = '11111111-1111-4111-8111-111111111101'; // communal 890k
    const cribId = '11111111-1111-4111-8111-111111111102'; // communal 600k
    const diapersId = '11111111-1111-4111-8111-111111111115'; // individual

    // 1. Inscripción inicial con 1 aporte comunitario (crib al 100%) + 1 individual
    const postRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.90.0.1' },
        body: JSON.stringify({
          guestName: 'Laura Camila Benítez',
          guestPhone: '3101112233',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          giftMode: 'communal',
          giftSelections: [
            {
              giftId: cribId,
              category: 'communal',
              amount: 600000, // completa 100% de la cuna
              quantity: 1,
              deliveryMethod: 'nequi_llave',
            },
            {
              giftId: diapersId,
              category: 'individual',
              amount: 80000,
              quantity: 1,
              deliveryMethod: 'in_person',
            },
          ],
          dedicationMessage: 'Mensaje inicial para Gabriel',
          publicDisplayAlias: 'Tía Laura',
        }),
      }),
    );

    expect(postRes.status).toBe(201);
    const postJson = (await postRes.json()) as {
      ok: boolean;
      rsvpId: string;
      guestToken: string;
    };
    expect(postJson.ok).toBe(true);
    expect(typeof postJson.guestToken).toBe('string');
    expect(postJson.guestToken.length).toBeGreaterThan(20);

    // 2. Contrato intacto de POST /api/public/rsvp/check-duplicate
    const dupRes = await duplicateCheckPost(
      new NextRequest('http://localhost:3000/api/public/rsvp/check-duplicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.90.0.2' },
        body: JSON.stringify({ guestPhone: '3101112233' }),
      }),
    );
    expect(dupRes.status).toBe(200);
    const dupJson = (await dupRes.json()) as Record<string, unknown>;
    expect(Object.keys(dupJson).sort()).toEqual([
      'duplicatePhone',
      'matchedByFirstName',
      'matchedMemberId',
      'scope',
    ]);
    expect(dupJson.duplicatePhone).toBe(true);
    expect(dupJson.scope).toBe('other_link');

    // 3. Lookup solo con teléfono (sin nombre) -> requiresNameVerification con cero PII
    const phoneOnlyRes = await lookupPost(
      new NextRequest('http://localhost:3000/api/public/rsvp/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.90.0.3' },
        body: JSON.stringify({ guestPhone: '3101112233' }),
      }),
    );
    expect(phoneOnlyRes.status).toBe(200);
    const phoneOnlyJson = (await phoneOnlyRes.json()) as RsvpLookupResult;
    expect(phoneOnlyJson.found).toBe(true);
    expect(phoneOnlyJson.matchType).toBe('own_rsvp');
    expect(phoneOnlyJson.requiresNameVerification).toBe(true);
    expect(phoneOnlyJson.rsvp).toBeUndefined();
    expect(phoneOnlyJson.guestToken).toBeUndefined();

    // 4. Lookup con nombre equivocado -> sigue protegiendo PII
    const wrongNameRes = await lookupPost(
      new NextRequest('http://localhost:3000/api/public/rsvp/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.90.0.4' },
        body: JSON.stringify({ guestPhone: '3101112233', guestName: 'Pedro Gómez' }),
      }),
    );
    const wrongNameJson = (await wrongNameRes.json()) as RsvpLookupResult;
    expect(wrongNameJson.requiresNameVerification).toBe(true);
    expect(wrongNameJson.rsvp).toBeUndefined();

    // 5. Lookup con teléfono + nombre correcto -> devuelve datos + token válido
    const verifiedRes = await lookupPost(
      new NextRequest('http://localhost:3000/api/public/rsvp/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.90.0.5' },
        body: JSON.stringify({ guestPhone: '310 111 2233', guestName: 'Laura Benitez' }),
      }),
    );
    const verifiedJson = (await verifiedRes.json()) as RsvpLookupResult;
    expect(verifiedJson.found).toBe(true);
    expect(verifiedJson.requiresNameVerification).toBe(false);
    expect(verifiedJson.rsvp?.id).toBe(postJson.rsvpId);
    expect(verifiedJson.guestToken).toBeTruthy();

    // 6. Lookup por token HMAC funciona sin teléfono
    const tokenRes = await lookupPost(
      new NextRequest('http://localhost:3000/api/public/rsvp/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.90.0.6' },
        body: JSON.stringify({ guestToken: postJson.guestToken }),
      }),
    );
    const tokenJson = (await tokenRes.json()) as RsvpLookupResult;
    expect(tokenJson.found).toBe(true);
    expect(tokenJson.rsvp?.pendingContributions).toHaveLength(2);

    // 7. Marcar el aporte individual (pañales) como 'confirmed' desde el panel admin
    const dashBefore = await getAdminDashboard();
    const diapersContrib = dashBefore.contributions.find(
      (c) => c.rsvpId === postJson.rsvpId && c.giftId === diapersId,
    )!;
    await updateContributionStatus(diapersContrib.id, 'confirmed');

    // 8. Token manipulado recibe 401
    const badTokenRes = await rsvpPatch(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.90.0.7' },
        body: JSON.stringify({
          guestToken: `${postJson.guestToken.slice(0, -4)}ffff`,
          giftSelections: [],
          dedicationMessage: 'Intento inválido',
        }),
      }),
    );
    expect(badTokenRes.status).toBe(401);

    // 9. Auto-edición válida: ajusta la cuna (que estaba 100% llena solo por su aporte pendiente)
    //    de 600k a 300k, suma 150k al coche, actualiza dedicatoria y alias.
    //    El aporte de pañales ya 'confirmed' NO debe borrarse ni alterarse.
    const patchRes = await rsvpPatch(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.90.0.8' },
        body: JSON.stringify({
          guestToken: postJson.guestToken,
          giftSelections: [
            {
              giftId: cribId,
              category: 'communal',
              amount: 300000,
              quantity: 1,
              deliveryMethod: 'nequi_llave',
            },
            {
              giftId: strollerId,
              category: 'communal',
              amount: 150000,
              quantity: 1,
              deliveryMethod: 'in_person',
            },
          ],
          includeEnvelope: false,
          customGiftNote: 'Tarjetica hecha a mano',
          dedicationMessage: 'Mensaje actualizado con todo nuestro amor',
          publicDisplayAlias: 'Tía Laura y Familia',
        }),
      }),
    );
    expect(patchRes.status).toBe(200);
    const patchJson = (await patchRes.json()) as {
      ok: boolean;
      confirmedCount: number;
      rsvp: {
        pendingContributions: Array<{ giftId: string; amount: number }>;
        confirmedContributions: Array<{ id: string; giftId: string; status: string }>;
        dedicationMessage: string;
        publicDisplayAlias: string;
      };
    };
    expect(patchJson.ok).toBe(true);
    expect(patchJson.confirmedCount).toBe(1);
    expect(patchJson.rsvp.confirmedContributions).toHaveLength(1);
    expect(patchJson.rsvp.confirmedContributions[0].id).toBe(diapersContrib.id);
    expect(patchJson.rsvp.pendingContributions).toHaveLength(2);
    expect(
      patchJson.rsvp.pendingContributions.find((c) => c.giftId === cribId)?.amount,
    ).toBe(300000);
    expect(
      patchJson.rsvp.pendingContributions.find((c) => c.giftId === strollerId)?.amount,
    ).toBe(150000);
    expect(patchJson.rsvp.dedicationMessage).toBe(
      'Mensaje actualizado con todo nuestro amor',
    );
    expect(patchJson.rsvp.publicDisplayAlias).toBe('Tía Laura y Familia');

    // Confirmar que asistencia y cupos quedaron intactos
    const dashAfter = await getAdminDashboard();
    const updatedRsvp = dashAfter.rsvps.find((r) => r.id === postJson.rsvpId)!;
    expect(updatedRsvp.adultsCount).toBe(2);
    expect(updatedRsvp.childrenCount).toBe(0);
    expect(updatedRsvp.attending).toBe(true);
  });
});

describe('Súper Grupos (Súper Familias), vaquitas compartidas, tarjetas OG/QR y migración 009', () => {
  it('agrupa familias hermanas con privacidad estricta frente a terceros, comparte vaquitas/actividad y renderiza OG y QR', async () => {
    const strollerId = '11111111-1111-4111-8111-111111111101';

    await updateEventSettings({
      eventDate: '2027-01-23T19:00:00.000Z',
      eventTimeLabel: '2:00 p. m.',
      locationName: 'Conjunto La Alameda',
      locationAddress: 'Cl. 18a #78-35, Bogotá',
    });
    expect(formatEventDate('2027-01-23T19:00:00.000Z')).toContain('2027');

    const famA = await createGroup({
      slug: 'fam-reyes-a',
      groupName: 'Familia Reyes Norte',
      customMessage: 'Bienvenidos Norte',
      reservedSeats: 3,
      isOpenGroup: false,
      maxSeatsPerRsvp: 2,
      showGroupAttendees: true,
      showGroupGiftActivity: true,
      superGroupId: null,
      members: [],
      inviteeIds: [],
    });
    const famB = await createGroup({
      slug: 'fam-reyes-b',
      groupName: 'Familia Reyes Sur',
      customMessage: 'Bienvenidos Sur',
      reservedSeats: 4,
      isOpenGroup: false,
      maxSeatsPerRsvp: 2,
      showGroupAttendees: true,
      showGroupGiftActivity: false,
      superGroupId: null,
      members: [],
      inviteeIds: [],
    });
    const famC = await createGroup({
      slug: 'fam-externa-c',
      groupName: 'Amigos Trabajo',
      customMessage: 'Bienvenidos Amigos',
      reservedSeats: 2,
      isOpenGroup: false,
      maxSeatsPerRsvp: 2,
      showGroupAttendees: true,
      showGroupGiftActivity: true,
      superGroupId: null,
      members: [],
      inviteeIds: [],
    });

    const superGroup = await createSuperGroup({
      slug: 'gran-familia-reyes',
      name: 'Gran Familia Reyes',
      customMessage: '¡Toda la familia Reyes reunida para celebrar!',
      shareAttendees: true,
      shareGiftActivity: true,
      groupIds: [famA.id, famB.id],
    });

    // Colisión de slug entre súper grupo y grupo nuclear -> 409
    await expect(
      createGroup({
        slug: 'gran-familia-reyes',
        groupName: 'Colisión',
        customMessage: 'No debe crearse',
        reservedSeats: 2,
        isOpenGroup: false,
        maxSeatsPerRsvp: 2,
        showGroupAttendees: true,
        showGroupGiftActivity: true,
        superGroupId: null,
        members: [],
        inviteeIds: [],
      }),
    ).rejects.toMatchObject({ status: 409 });

    // Confirmaciones en famA, famB y famC
    await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.91.0.1' },
        body: JSON.stringify({
          guestName: 'Carlos Reyes',
          guestPhone: '3001001001',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          groupSlug: famA.slug,
          giftMode: 'communal',
          giftSelections: [
            {
              giftId: strollerId,
              category: 'communal',
              amount: 100000,
              quantity: 1,
              deliveryMethod: 'nequi_llave',
            },
          ],
        }),
      }),
    );

    await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.91.0.2' },
        body: JSON.stringify({
          guestName: 'Diana Reyes',
          guestPhone: '3002002002',
          attending: true,
          adultsCount: 1,
          childrenCount: 1,
          groupSlug: famB.slug,
          giftMode: 'communal',
          giftSelections: [
            {
              giftId: strollerId,
              category: 'communal',
              amount: 120000,
              quantity: 1,
              deliveryMethod: 'nequi_llave',
            },
          ],
        }),
      }),
    );

    await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.91.0.3' },
        body: JSON.stringify({
          guestName: 'Andrés Externo',
          guestPhone: '3003003003',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          groupSlug: famC.slug,
          giftMode: 'communal',
          giftSelections: [
            {
              giftId: strollerId,
              category: 'communal',
              amount: 50000,
              quantity: 1,
              deliveryMethod: 'in_person',
            },
          ],
        }),
      }),
    );

    // Vaquita creada desde famA compartida con el Súper Grupo y aporte desde famB
    const pool = await executeGroupPoolAction({
      action: 'create',
      groupSlug: famA.slug,
      shareWithSuperGroup: true,
      title: 'Vaquita Reyes Coche',
      giftId: strollerId,
      targetAmount: 500000,
      note: 'Entre primos y tíos',
      createdByName: 'Carlos Reyes',
      initialPhone: '3001001001',
      initialAmount: 100000,
      deliveryMethod: 'nequi_llave',
    });
    expect(pool.superGroupId).toBe(superGroup.id);

    const updatedPool = await executeGroupPoolAction({
      action: 'pledge',
      poolId: pool.id,
      groupSlug: famB.slug,
      memberName: 'Diana Reyes',
      memberPhone: '3002002002',
      amount: 150000,
      deliveryMethod: 'nequi_llave',
    });
    expect(updatedPool.totalAmount).toBe(250000);
    expect(updatedPool.pledges).toHaveLength(2);

    // Bootstrap de famA: ve famB (primer nombre, cero PII), NO ve famC, ve regalos compartidos con familyName y la vaquita
    const bootA = await getBootstrapData(famA.slug);
    expect(bootA.group?.superGroup?.name).toBe('Gran Familia Reyes');
    expect(bootA.group?.superGroup?.siblingFamilies).toHaveLength(1);
    expect(bootA.group?.superGroup?.siblingFamilies[0].groupName).toBe('Familia Reyes Sur');
    expect(bootA.group?.superGroup?.siblingFamilies[0].confirmedFirstNames).toEqual(['Diana']);
    expect(bootA.group?.groupGiftActivity[strollerId]).toHaveLength(2);
    expect(
      bootA.group?.groupGiftActivity[strollerId].map((c) => c.familyName).sort(),
    ).toEqual(['Familia Reyes Norte', 'Familia Reyes Sur']);
    expect(bootA.group?.groupPools).toHaveLength(1);
    expect(bootA.group?.groupPools[0].scopeLabel).toBe('Gran Familia Reyes');
    const serializedA = JSON.stringify(bootA);
    expect(serializedA).not.toContain('3002002002');
    expect(serializedA).not.toContain('Andrés');
    expect(serializedA).not.toContain('Amigos Trabajo');

    // Bootstrap de famC: completamente aislado del Súper Grupo
    const bootC = await getBootstrapData(famC.slug);
    expect(bootC.group?.superGroup).toBeNull();
    expect(bootC.group?.groupPools).toHaveLength(0);
    expect(bootC.group?.groupGiftActivity[strollerId]).toHaveLength(1);
    expect(bootC.group?.groupGiftActivity[strollerId][0].firstName).toBe('Andrés');

    // Landing pública del Súper Grupo
    const bootSuper = await getBootstrapData(superGroup.slug);
    expect(bootSuper.group).toBeNull();
    expect(bootSuper.superGroupLanding?.name).toBe('Gran Familia Reyes');
    expect(bootSuper.superGroupLanding?.families).toHaveLength(2);
    const serializedSuper = JSON.stringify(bootSuper);
    expect(serializedSuper).not.toContain('3001001001');
    expect(serializedSuper).not.toContain('3002002002');

    // OG 1200x630 y tarjeta QR 1080x1350 se renderizan como PNG válidos para el súper grupo
    const ogResponse = await renderOgInvitationImage(bootSuper);
    const ogBytes = Buffer.from(await ogResponse.arrayBuffer());
    expect(ogBytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');

    const cardResponse = await renderFullInvitationCard(
      bootSuper,
      'https://paramibebe.vercel.app/invitacion/gran-familia-reyes',
    );
    const cardBytes = Buffer.from(await cardResponse.arrayBuffer());
    expect(cardBytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');

    // Eliminar Súper Grupo desvincula familias y vaquitas sin borrarlas
    await deleteSuperGroup(superGroup.id);
    const dashFinal = await getAdminDashboard();
    expect(dashFinal.superGroups).toHaveLength(0);
    expect(dashFinal.groups.find((g) => g.id === famA.id)?.superGroupId).toBeNull();
    expect(dashFinal.groups.find((g) => g.id === famB.id)?.superGroupId).toBeNull();
    expect(dashFinal.groupPools.find((p) => p.id === pool.id)?.superGroupId).toBeNull();
  }, 20_000);

  it('valida estáticamente la seguridad RLS y ausencia de índices duplicados en la migración 009', async () => {
    const sqlPath = path.join(
      process.cwd(),
      'supabase',
      'migrations',
      '009_super_groups_and_rsvp_self_edit.sql',
    );
    const sql = (await fs.readFile(sqlPath, 'utf8')).toLowerCase();

    expect(sql).toContain('alter table public.super_groups enable row level security');
    expect(sql).not.toContain('to anon');
    expect(sql).not.toContain('create policy');
    expect(sql).toContain('for update');
    expect(sql).toContain('revoke all on function public.update_rsvp_gifts_and_dedication');
    expect(sql).toContain('grant execute on function public.update_rsvp_gifts_and_dedication');
    expect(sql).not.toContain('idx_gift_contributions_gift_id');
  });
});
