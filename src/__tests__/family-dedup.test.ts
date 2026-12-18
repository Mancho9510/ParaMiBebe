import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { POST as checkDuplicatePost } from '@/app/api/public/rsvp/check-duplicate/route';
import { POST as rsvpPost } from '@/app/api/public/rsvp/route';
import {
  createGroup,
  getAdminDashboard,
  getBootstrapData,
  updateGroup,
  updateRsvpAdmin,
} from '@/lib/db';
import {
  countConfirmedFamilies,
  detectAdminDuplicateWarnings,
  detectInviteeDuplicates,
  namesLikelyMatch,
  normalizePhoneDigits,
} from '@/lib/family-dedup';
import type { InviteeRecord, PrivateRsvp } from '@/lib/types';
import { groupInputSchema, groupPatchSchema } from '@/lib/validators';

const tmpDir = path.join(os.tmpdir(), `bebe-dedup-vitest-${process.pid}`);
const tmpDbPath = path.join(tmpDir, 'test-db.json');

beforeEach(async () => {
  process.env.BABY_SHOWER_DATA_FILE = tmpDbPath;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

afterAll(async () => {
  delete process.env.BABY_SHOWER_DATA_FILE;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Cruce Familiar y Anti-Duplicados (Capas A + B + C + D)', () => {
  it('normaliza nombres con tildes, diminutivos y compuestos, y teléfonos con prefijo +57', () => {
    expect(namesLikelyMatch('Sofi', 'Sofía Gómez')).toBe(true);
    expect(namesLikelyMatch('María Gómez', 'Maria Gomez')).toBe(true);
    expect(namesLikelyMatch('María José', 'María Fernanda')).toBe(false);
    expect(namesLikelyMatch('Carlos Andrés Reyes', 'Carlos Reyes')).toBe(true);
    expect(normalizePhoneDigits('+57 310 555 1234')).toBe('3105551234');
    expect(normalizePhoneDigits('0057 310 555 1234')).toBe('3105551234');
    expect(normalizePhoneDigits('+57+57 310 555 1234')).toBe('3105551234');
    expect(normalizePhoneDigits('(+57) 310-555-1234')).toBe('3105551234');
    expect(normalizePhoneDigits('3105551234')).toBe('3105551234');
  });

  it('Capa A: bloquea sobrecupo en carrera simultánea (409 GROUP_FULL) y permite enviar como "Ya me anotó un familiar" sin perder regalo ni dedicatoria', async () => {
    await createGroup(
      groupInputSchema.parse({
        slug: 'familia-cuatro',
        groupName: 'Familia Gómez López',
        customMessage: 'Bienvenidos',
        reservedSeats: 4,
      }),
    );

    const dadRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.1.0.1' },
        body: JSON.stringify({
          guestName: 'Carlos Gómez',
          guestPhone: '3001112201',
          attending: true,
          adultsCount: 2,
          childrenCount: 2,
          companionsNotes: 'Laura López, Sofía, Mateo',
          groupSlug: 'familia-cuatro',
          giftMode: 'none',
        }),
      }),
    );
    expect(dadRes.status).toBe(201);

    // Mamá abrió el enlace al mismo tiempo e intenta confirmar los mismos 4 cupos
    const momDuplicateRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.1.0.2' },
        body: JSON.stringify({
          guestName: 'Laura López',
          guestPhone: '3001112202',
          attending: true,
          adultsCount: 2,
          childrenCount: 2,
          companionsNotes: 'Carlos Gómez, Sofía, Mateo',
          groupSlug: 'familia-cuatro',
          giftMode: 'individual',
          selectedGiftId: '11111111-1111-4111-8111-111111111105',
          dedicationMessage: 'Con amor de mamá Laura',
        }),
      }),
    );
    expect(momDuplicateRes.status).toBe(409);
    const conflictBody = (await momDuplicateRes.json()) as {
      code?: string;
      error?: string;
    };
    expect(conflictBody.code).toBe('GROUP_FULL');

    // Mamá cambia a "Ya me anotó un familiar" en 1 clic manteniendo su regalo y dedicatoria
    const momSafeRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.1.0.2' },
        body: JSON.stringify({
          guestName: 'Laura López',
          guestPhone: '3001112202',
          attending: true,
          alreadyRegisteredByFamily: true,
          adultsCount: 0,
          childrenCount: 0,
          groupSlug: 'familia-cuatro',
          giftMode: 'individual',
          selectedGiftId: '11111111-1111-4111-8111-111111111105',
          dedicationMessage: 'Con amor de mamá Laura',
        }),
      }),
    );
    expect(momSafeRes.status).toBe(201);

    const bootstrap = await getBootstrapData('familia-cuatro');
    expect(bootstrap.group?.confirmedSeatsCount).toBe(4);
    expect(bootstrap.group?.remainingSeats).toBe(0);
    expect(bootstrap.stats.confirmedFamiliesCount).toBe(1);
    expect(bootstrap.wishes).toHaveLength(1);
    expect(bootstrap.wishes[0].message).toBe('Con amor de mamá Laura');

    const gift = bootstrap.gifts.find(
      (g) => g.id === '11111111-1111-4111-8111-111111111105',
    );
    expect(gift?.isReserved).toBe(true);
  });

  it('Capa B: detecta cruce de nombres y teléfono duplicado dentro del grupo (409 NAME_OVERLAP y DUPLICATE_PHONE)', async () => {
    await createGroup(
      groupInputSchema.parse({
        slug: 'familia-seis-cruce',
        groupName: 'Familia Pérez',
        customMessage: 'Bienvenidos',
        reservedSeats: 6,
        showGroupAttendees: true,
      }),
    );

    const firstRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.2.0.1' },
        body: JSON.stringify({
          guestName: 'Andrés Pérez',
          guestPhone: '3104445566',
          attending: true,
          adultsCount: 2,
          childrenCount: 1,
          companionsNotes: 'María Gómez, Sofía',
          groupSlug: 'familia-seis-cruce',
          giftMode: 'none',
        }),
      }),
    );
    expect(firstRes.status).toBe(201);

    // Mismo teléfono intentando sumar 2 cupos más -> 409 DUPLICATE_PHONE
    const dupPhoneRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.2.0.2' },
        body: JSON.stringify({
          guestName: 'Abuela Rosa',
          guestPhone: '+573104445566',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          groupSlug: 'familia-seis-cruce',
          giftMode: 'none',
        }),
      }),
    );
    expect(dupPhoneRes.status).toBe(409);
    expect(((await dupPhoneRes.json()) as { code?: string }).code).toBe(
      'DUPLICATE_PHONE',
    );

    // Otro teléfono, pero nombre cruzado con acompañante ("María Gómez") -> 409 NAME_OVERLAP
    const overlapRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.2.0.3' },
        body: JSON.stringify({
          guestName: 'María Gómez',
          guestPhone: '3119990000',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          companionsNotes: 'Tío Juan',
          groupSlug: 'familia-seis-cruce',
          giftMode: 'none',
        }),
      }),
    );
    expect(overlapRes.status).toBe(409);
    const overlapBody = (await overlapRes.json()) as {
      code?: string;
      details?: { matchedNames?: string[] };
    };
    expect(overlapBody.code).toBe('NAME_OVERLAP');
    expect(overlapBody.details?.matchedNames).toContain('María Gómez');

    // Con confirmDistinctGuests: true permite continuar mientras no supere los 6 cupos
    const confirmedDistinctRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.2.0.4' },
        body: JSON.stringify({
          guestName: 'María Gómez',
          guestPhone: '3119990000',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          companionsNotes: 'Tío Juan',
          groupSlug: 'familia-seis-cruce',
          confirmDistinctGuests: true,
          giftMode: 'none',
        }),
      }),
    );
    expect(confirmedDistinctRes.status).toBe(201);

    // Intentar 2 cupos más cuando solo queda 1 (6 - 3 - 2 = 1) -> 409 GROUP_SEATS_EXCEEDED
    const exceedRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.2.0.5' },
        body: JSON.stringify({
          guestName: 'Prima Ana',
          guestPhone: '3128887777',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          groupSlug: 'familia-seis-cruce',
          confirmDistinctGuests: true,
          giftMode: 'none',
        }),
      }),
    );
    expect(exceedRes.status).toBe(409);
    expect(((await exceedRes.json()) as { code?: string }).code).toBe(
      'GROUP_SEATS_EXCEEDED',
    );
  });

  it('Capa C: checklist nominal bloquea integrantes ya confirmados por otro familiar y sincroniza cupos reales', async () => {
    const createdGroup = await createGroup(
      groupInputSchema.parse({
        slug: 'familia-nominal',
        groupName: 'Familia Castro Díaz',
        customMessage: 'Nos vemos pronto',
        reservedSeats: 4,
        showGroupAttendees: true,
        members: [
          { name: 'Carlos Castro', role: 'adult' },
          { name: 'Diana Díaz', role: 'adult' },
          { name: 'Sofía Castro', role: 'child' },
          { name: 'Mateo Castro', role: 'child' },
        ],
      }),
    );
    const members = createdGroup.members!;
    expect(members).toHaveLength(4);

    // Papá confirma solo a Carlos y Sofía
    const dadRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.3.0.1' },
        body: JSON.stringify({
          guestName: 'Carlos Castro',
          guestPhone: '3141112233',
          attending: true,
          adultsCount: 1,
          childrenCount: 1,
          groupSlug: 'familia-nominal',
          selectedMemberIds: [members[0].id, members[2].id],
          giftMode: 'none',
        }),
      }),
    );
    expect(dadRes.status).toBe(201);

    // Mamá intenta volver a marcar a Sofía -> 409 MEMBERS_ALREADY_CONFIRMED
    const conflictRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.3.0.2' },
        body: JSON.stringify({
          guestName: 'Diana Díaz',
          guestPhone: '3149998877',
          attending: true,
          adultsCount: 1,
          childrenCount: 1,
          groupSlug: 'familia-nominal',
          selectedMemberIds: [members[1].id, members[2].id],
          giftMode: 'none',
        }),
      }),
    );
    expect(conflictRes.status).toBe(409);
    expect(((await conflictRes.json()) as { code?: string }).code).toBe(
      'MEMBERS_ALREADY_CONFIRMED',
    );

    // Mamá marca solo los pendientes (Diana y Mateo)
    const momRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.3.0.3' },
        body: JSON.stringify({
          guestName: 'Diana Díaz',
          guestPhone: '3149998877',
          attending: true,
          adultsCount: 1,
          childrenCount: 1,
          groupSlug: 'familia-nominal',
          selectedMemberIds: [members[1].id, members[3].id],
          giftMode: 'none',
        }),
      }),
    );
    expect(momRes.status).toBe(201);

    const bootstrap = await getBootstrapData('familia-nominal');
    expect(bootstrap.group?.confirmedSeatsCount).toBe(4);
    expect(bootstrap.group?.remainingSeats).toBe(0);
    expect(bootstrap.group?.members.map((m) => m.confirmedByFirstName)).toEqual([
      'Carlos',
      'Diana',
      'Carlos',
      'Diana',
    ]);
    expect(bootstrap.stats.confirmedFamiliesCount).toBe(1);
  });

  it('Capa D: detecta cruces entre enlace general y grupo, corrige duplicado sin borrar regalo/dedicatoria, y valida migración 005', async () => {
    await createGroup(
      groupInputSchema.parse({
        slug: 'familia-admin-d',
        groupName: 'Familia Admin Test',
        customMessage: 'Un abrazo',
        reservedSeats: 3,
      }),
    );

    // Registro 1 por el grupo
    const r1 = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.4.0.1' },
        body: JSON.stringify({
          guestName: 'Pedro Admin',
          guestPhone: '3152223344',
          attending: true,
          adultsCount: 2,
          childrenCount: 1,
          companionsNotes: 'Luisa Admin, Niño Admin',
          groupSlug: 'familia-admin-d',
          giftMode: 'none',
        }),
      }),
    );
    expect(r1.status).toBe(201);

    // Registro 2 por enlace general (/) con mismo teléfono sin confirmar personas distintas -> 409 sin filtrar "Pedro"
    const r2Blocked = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.4.0.2' },
        body: JSON.stringify({
          guestName: 'Luisa Admin',
          guestPhone: '3152223344',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          giftMode: 'communal',
          selectedGiftId: '11111111-1111-4111-8111-111111111101',
          contributionAmount: 100000,
          deliveryMethod: 'nequi_llave',
          dedicationMessage: 'Bendiciones para el bebé',
        }),
      }),
    );
    expect(r2Blocked.status).toBe(409);
    const r2BlockedText = await r2Blocked.text();
    const r2BlockedJson = JSON.parse(r2BlockedText) as { code?: string };
    expect(r2BlockedJson.code).toBe('DUPLICATE_PHONE');
    expect(r2BlockedText).not.toContain('Pedro');

    // Reintentar con confirmDistinctGuests: true para probar el flujo de detección y corrección en Admin (Capa D)
    const r2 = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.4.0.2' },
        body: JSON.stringify({
          guestName: 'Luisa Admin',
          guestPhone: '3152223344',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          confirmDistinctGuests: true,
          giftMode: 'communal',
          selectedGiftId: '11111111-1111-4111-8111-111111111101',
          contributionAmount: 100000,
          deliveryMethod: 'nequi_llave',
          dedicationMessage: 'Bendiciones para el bebé',
        }),
      }),
    );
    expect(r2.status).toBe(201);
    const r2Json = (await r2.json()) as { rsvpId: string };

    let dashboard = await getAdminDashboard();
    const report = detectAdminDuplicateWarnings(dashboard.rsvps, dashboard.groups);
    expect(report.alerts.length).toBeGreaterThanOrEqual(1);
    expect(report.rsvpWarnings[r2Json.rsvpId]?.length).toBeGreaterThanOrEqual(1);

    // Admin marca r2 como "cupo ya contado por familiar" y lo asocia al grupo sin borrar regalo ni dedicatoria
    await updateRsvpAdmin(r2Json.rsvpId, {
      alreadyRegisteredByFamily: true,
      groupSlug: 'familia-admin-d',
    });

    dashboard = await getAdminDashboard();
    const updatedR2 = dashboard.rsvps.find((r) => r.id === r2Json.rsvpId)!;
    expect(updatedR2.adultsCount).toBe(0);
    expect(updatedR2.childrenCount).toBe(0);
    expect(updatedR2.alreadyRegisteredByFamily).toBe(true);
    expect(updatedR2.dedicationMessage).toBe('Bendiciones para el bebé');
    expect(
      dashboard.contributions.some((c) => c.rsvpId === r2Json.rsvpId && c.amount === 100000),
    ).toBe(true);
    expect(countConfirmedFamilies(dashboard.rsvps)).toBe(1);

    // Verificar updateGroup agregando integrantes nominales
    const grp = dashboard.groups.find((g) => g.slug === 'familia-admin-d')!;
    const patchedGrp = await updateGroup(
      grp.id,
      groupPatchSchema.parse({
        reservedSeats: 4,
        members: [
          { name: 'Pedro Admin', role: 'adult' },
          { name: 'Luisa Admin', role: 'adult' },
        ],
      }),
    );
    expect(patchedGrp.reservedSeats).toBe(4);
    expect(patchedGrp.members).toHaveLength(2);

    // Verificar migración 005 SQL
    const mig005 = await fs.readFile(
      path.resolve(process.cwd(), 'supabase/migrations/005_family_dedup_and_members.sql'),
      'utf8',
    );
    const lower005 = mig005.toLowerCase();
    expect(lower005).toContain('already_registered_by_family');
    expect(lower005).toContain('confirmed_member_ids');
    expect(lower005).toContain('for update');
    expect(lower005).toContain('conflict_group_seats');
    expect(lower005).toContain('conflict_members');
    expect(lower005).toContain('to service_role');

    // Validar tipo PrivateRsvp en countConfirmedFamilies con mix de registros
    const sampleRsvps: PrivateRsvp[] = [
      { ...updatedR2, attending: true, alreadyRegisteredByFamily: true, adultsCount: 0, childrenCount: 0 },
    ];
    expect(countConfirmedFamilies(sampleRsvps)).toBe(0);
  });

  it('enlace general (/): bloquea teléfono repetido con distinto nombre sin filtrar PII y permite 0 cupos o confirmDistinctGuests', async () => {
    const first = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.5.0.1' },
        body: JSON.stringify({
          guestName: 'Mariana Secreta',
          guestPhone: '3191112233',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          giftMode: 'none',
        }),
      }),
    );
    expect(first.status).toBe(201);

    const dup = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.5.0.2' },
        body: JSON.stringify({
          guestName: 'Otra Persona',
          guestPhone: '+57 319 111 2233',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          giftMode: 'none',
        }),
      }),
    );
    expect(dup.status).toBe(409);
    const dupText = await dup.text();
    const dupJson = JSON.parse(dupText) as { code?: string };
    expect(dupJson.code).toBe('DUPLICATE_PHONE');
    expect(dupText).not.toContain('Mariana');
    expect(dupText).not.toContain('3191112233');

    // Con alreadyRegisteredByFamily: true pasa sin sumar cupos
    const safeZero = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.5.0.3' },
        body: JSON.stringify({
          guestName: 'Pareja Mariana',
          guestPhone: '0057 319 111 2233',
          attending: true,
          alreadyRegisteredByFamily: true,
          adultsCount: 0,
          childrenCount: 0,
          giftMode: 'none',
          dedicationMessage: 'Dejando mensaje sin duplicar',
        }),
      }),
    );
    expect(safeZero.status).toBe(201);

    // Con confirmDistinctGuests: true también pasa
    const distinct = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.5.0.4' },
        body: JSON.stringify({
          guestName: 'Familiar Distinto',
          guestPhone: '+57+57 319 111 2233',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          confirmDistinctGuests: true,
          giftMode: 'none',
        }),
      }),
    );
    expect(distinct.status).toBe(201);
  });

  it('POST /api/public/rsvp/check-duplicate respeta privacidad, detecta cruces entre enlaces y miembros por teléfono', async () => {
    await createGroup(
      groupInputSchema.parse({
        slug: 'grupo-visible-tel',
        groupName: 'Familia Visible',
        customMessage: 'Bienvenidos',
        reservedSeats: 4,
        showGroupAttendees: true,
        members: [
          { name: 'Carlos Titular', role: 'adult', phone: '3161001001' },
          { name: 'Sofía Esposa', role: 'adult', phone: '3161001002' },
        ],
      }),
    );
    await createGroup(
      groupInputSchema.parse({
        slug: 'grupo-privado-tel',
        groupName: 'Familia Privada',
        customMessage: 'Bienvenidos',
        reservedSeats: 4,
        showGroupAttendees: false,
      }),
    );

    const visibleGroup = (await getAdminDashboard()).groups.find(
      (g) => g.slug === 'grupo-visible-tel',
    )!;
    const [carlosMember, sofiaMember] = visibleGroup.members!;

    // Carlos confirma a ambos integrantes en grupo-visible-tel
    const rVisible = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.6.0.1' },
        body: JSON.stringify({
          guestName: 'Carlos Titular',
          guestPhone: '3161001001',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          groupSlug: 'grupo-visible-tel',
          selectedMemberIds: [carlosMember.id, sofiaMember.id],
          giftMode: 'none',
        }),
      }),
    );
    expect(rVisible.status).toBe(201);

    // Registro en grupo privado
    const rPrivate = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.6.0.2' },
        body: JSON.stringify({
          guestName: 'Elena Privada',
          guestPhone: '3162002002',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          groupSlug: 'grupo-privado-tel',
          giftMode: 'none',
        }),
      }),
    );
    expect(rPrivate.status).toBe(201);

    // 1. Teléfono desconocido -> false
    const unknownRes = await checkDuplicatePost(
      new NextRequest('http://localhost:3000/api/public/rsvp/check-duplicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.6.1.1' },
        body: JSON.stringify({ guestPhone: '3169999999', groupSlug: 'grupo-visible-tel' }),
      }),
    );
    expect(unknownRes.status).toBe(200);
    expect(await unknownRes.json()).toEqual({
      duplicatePhone: false,
      scope: null,
      matchedByFirstName: null,
      matchedMemberId: null,
    });

    // 2. Grupo visible -> true con matchedByFirstName: 'Carlos'
    const visibleRes = await checkDuplicatePost(
      new NextRequest('http://localhost:3000/api/public/rsvp/check-duplicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.6.1.2' },
        body: JSON.stringify({ guestPhone: '+57 316 100 1001', groupSlug: 'grupo-visible-tel' }),
      }),
    );
    expect(visibleRes.status).toBe(200);
    expect(await visibleRes.json()).toEqual({
      duplicatePhone: true,
      scope: 'same_group',
      matchedByFirstName: 'Carlos',
      matchedMemberId: carlosMember.id,
    });

    // 3. Grupo privado -> true SIN filtrar nombre ni teléfono
    const privRes = await checkDuplicatePost(
      new NextRequest('http://localhost:3000/api/public/rsvp/check-duplicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.6.1.3' },
        body: JSON.stringify({ guestPhone: '3162002002', groupSlug: 'grupo-privado-tel' }),
      }),
    );
    expect(privRes.status).toBe(200);
    const privText = await privRes.text();
    expect(privText).not.toContain('Elena');
    expect(privText).not.toContain('3162002002');
    expect(JSON.parse(privText)).toEqual({
      duplicatePhone: true,
      scope: 'same_group',
      matchedByFirstName: null,
      matchedMemberId: null,
    });

    // 4. Cruce desde otro enlace (/) -> true scope 'other_link' sin filtrar nombre
    const crossRes = await checkDuplicatePost(
      new NextRequest('http://localhost:3000/api/public/rsvp/check-duplicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.6.1.4' },
        body: JSON.stringify({ guestPhone: '3161001001', groupSlug: null }),
      }),
    );
    expect(crossRes.status).toBe(200);
    const crossText = await crossRes.text();
    expect(crossText).not.toContain('Carlos');
    expect(JSON.parse(crossText)).toEqual({
      duplicatePhone: true,
      scope: 'other_link',
      matchedByFirstName: null,
      matchedMemberId: null,
    });

    // 5. Teléfono de integrante nominal ya confirmado por Carlos (Sofía: 3161001002)
    const memberRes = await checkDuplicatePost(
      new NextRequest('http://localhost:3000/api/public/rsvp/check-duplicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.6.1.5' },
        body: JSON.stringify({ guestPhone: '3161001002', groupSlug: 'grupo-visible-tel' }),
      }),
    );
    expect(memberRes.status).toBe(200);
    expect(await memberRes.json()).toEqual({
      duplicatePhone: true,
      scope: 'same_group',
      matchedByFirstName: 'Carlos',
      matchedMemberId: sofiaMember.id,
    });
  });

  it('detectAdminDuplicateWarnings detecta miembro confirmado vs RSVP aparte por teléfono y estado contradictorio, y sanitizeBootstrap marca miembro por teléfono sin filtrar PII', async () => {
    const grp = await createGroup(
      groupInputSchema.parse({
        slug: 'grupo-miembro-tel',
        groupName: 'Familia Teléfono',
        customMessage: 'Bienvenidos',
        reservedSeats: 4,
        showGroupAttendees: true,
        members: [
          { name: 'Fernando Padre', role: 'adult', phone: '3171001001' },
          { name: 'Valeria Hija', role: 'adult', phone: '3171001002' },
        ],
      }),
    );
    const [fernandoMember, valeriaMember] = grp.members!;

    // Registro con apodo ("Nando") pero mismo teléfono de Fernando (sin selectedMemberIds)
    const r1 = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.7.0.1' },
        body: JSON.stringify({
          guestName: 'Nando Apodo',
          guestPhone: '3171001001',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          groupSlug: 'grupo-miembro-tel',
          giftMode: 'none',
        }),
      }),
    );
    expect(r1.status).toBe(201);

    // sanitizeBootstrap marca a Fernando como confirmado por teléfono sin exponer teléfonos
    const bootstrap = await getBootstrapData('grupo-miembro-tel');
    const serialized = JSON.stringify(bootstrap);
    expect(serialized).not.toContain('3171001001');
    expect(serialized).not.toContain('3171001002');
    expect(
      bootstrap.group?.members.find((m) => m.id === fernandoMember.id)?.confirmedByFirstName,
    ).toBe('Nando');

    // Ahora Fernando (apodo) confirma a Valeria explícitamente y además Valeria registra cupos aparte con otro apodo
    const dashboardBefore = await getAdminDashboard();
    const r1Record = dashboardBefore.rsvps[0];
    await updateRsvpAdmin(r1Record.id, {
      confirmedMemberIds: [fernandoMember.id, valeriaMember.id],
      adultsCount: 2,
    });

    // Registro aparte de Valeria usando su teléfono (3171001002) y confirmDistinctGuests: true
    const r2 = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.7.0.2' },
        body: JSON.stringify({
          guestName: 'Vale Apodo',
          guestPhone: '+573171001002',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          confirmDistinctGuests: true,
          giftMode: 'none',
        }),
      }),
    );
    expect(r2.status).toBe(201);
    const r2Json = (await r2.json()) as { rsvpId: string };

    // Registro contradictorio: mismo teléfono de Fernando marcando "No asiste"
    const rDeclined = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.7.0.3' },
        body: JSON.stringify({
          guestName: 'Nando Cambio',
          guestPhone: '3171001001',
          attending: false,
          adultsCount: 0,
          childrenCount: 0,
          giftMode: 'none',
        }),
      }),
    );
    expect(rDeclined.status).toBe(201);
    const rDeclinedJson = (await rDeclined.json()) as { rsvpId: string };

    // Registro con alreadyRegisteredByFamily: true NO debe disparar alerta
    const rAlready = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.7.0.4' },
        body: JSON.stringify({
          guestName: 'Nando Regalo',
          guestPhone: '3171001001',
          attending: true,
          alreadyRegisteredByFamily: true,
          adultsCount: 0,
          childrenCount: 0,
          giftMode: 'none',
        }),
      }),
    );
    expect(rAlready.status).toBe(201);
    const rAlreadyJson = (await rAlready.json()) as { rsvpId: string };

    const dashboard = await getAdminDashboard();
    const report = detectAdminDuplicateWarnings(dashboard.rsvps, dashboard.groups);

    expect(report.alerts.some((a) => a.id.startsWith('member-phone:'))).toBe(true);
    expect(report.rsvpWarnings[r2Json.rsvpId]?.length).toBeGreaterThanOrEqual(1);
    expect(report.alerts.some((a) => a.id === 'phone-status:3171001001')).toBe(true);
    expect(report.rsvpWarnings[rDeclinedJson.rsvpId]?.length).toBeGreaterThanOrEqual(1);
    expect(report.rsvpWarnings[rAlreadyJson.rsvpId]).toBeUndefined();
  });

  it('detectInviteeDuplicates prioriza teléfono y elimina falsos positivos reales (Jhon/Jhonatan, Juan/Juan Pablo, Andres/Andres, confirmados)', () => {
    const mkInv = (
      id: string,
      fullName: string,
      phone: string,
      familySide: InviteeRecord['familySide'] = 'dad',
    ): InviteeRecord => ({
      id,
      fullName,
      phone,
      phoneNormalized: normalizePhoneDigits(phone),
      familySide,
      groupId: null,
      assignedSeats: null,
      inviteStatus: 'draft',
      lastSentAt: null,
      dismissedDuplicateOf: null,
      notes: null,
      createdAt: '2026-12-01T00:00:00.000Z',
    });

    const mkRsvp = (id: string, guestName: string, guestPhone: string): PrivateRsvp => ({
      id,
      guestName,
      guestPhone,
      attending: true,
      adultsCount: 1,
      childrenCount: 0,
      companionsNotes: null,
      groupSlug: null,
      giftMode: 'none',
      selectedGiftId: null,
      customGiftNote: null,
      dedicationMessage: null,
      showDedicationPublicly: true,
      publicDisplayAlias: null,
      createdAt: '2026-12-02T00:00:00.000Z',
    });

    // Casos sin duplicado real -> 0 alertas
    const nonDuplicateInvitees: InviteeRecord[] = [
      mkInv('1', 'Jhon', '3001110001', 'dad'),
      mkInv('2', 'Jhonatan', '3001110002', 'mom'),
      mkInv('3', 'Juan', '3001110003', 'dad'),
      mkInv('4', 'Juan Pablo Avlira', '3001110004', 'mom'),
      mkInv('5', 'Andres', '3001110005', 'dad'),
      mkInv('6', 'Andres', '3001110006', 'mom'),
      mkInv('7', 'Nicolas Cuellar', '3001110007', 'dad'),
      mkInv('8', 'Laura Valentina', '3001110008', 'mom'),
      mkInv('9', 'Sebastian Novoa', '3001110009', 'dad'),
      mkInv('10', 'Sonia', '3001110010', 'mom'),
    ];

    const matchingRsvps: PrivateRsvp[] = [
      mkRsvp('r1', 'Nicolás Cuéllar', '3001110007'),
      mkRsvp('r2', 'Valentina malagon', '3001110008'),
      mkRsvp('r3', 'Cheo', '3001110004'),
      mkRsvp('r4', 'Juan Sebastián Novoa Reyes', '3001110009'),
      mkRsvp('r5', 'Sonia Pamplona', '3001110010'),
    ];

    expect(detectInviteeDuplicates(nonDuplicateInvitees, matchingRsvps)).toEqual([]);

    // Casos que SÍ son duplicados -> motivo exacto (phone_and_name, phone, name)
    const realDuplicates: InviteeRecord[] = [
      mkInv('a1', 'Andres', '3001110005', 'dad'),
      mkInv('a2', 'Andres', '+57 300 111 0005', 'mom'),
      mkInv('p1', 'Juan', '3001110007', 'dad'),
      mkInv('p2', 'Pedro', '3001110007', 'mom'),
      mkInv('n1', 'Carlos Andrés Gómez', '3001110008', 'dad'),
      mkInv('n2', 'Carlos Gómez', '3001110009', 'mom'),
    ];

    const alerts = detectInviteeDuplicates(realDuplicates, []);
    expect(alerts).toHaveLength(3);
    expect(alerts[0]).toMatchObject({
      reason: 'same_phone',
      matchBasis: 'phone_and_name',
      severity: 'high',
    });
    expect(alerts[1]).toMatchObject({
      reason: 'same_phone',
      matchBasis: 'phone',
      severity: 'high',
    });
    expect(alerts[2]).toMatchObject({
      reason: 'similar_name',
      matchBasis: 'name',
      severity: 'medium',
    });
  });
});
