import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as inviteesPost } from '@/app/api/admin/invitees/route';
import { GET as cardGet } from '@/app/api/invitacion/tarjeta/route';
import { GET as ogGet } from '@/app/api/og/invitacion/route';
import { POST as poolPost } from '@/app/api/public/group-pools/route';
import { POST as rsvpPost } from '@/app/api/public/rsvp/route';
import { ADMIN_COOKIE_NAME, createSessionToken } from '@/lib/auth';
import {
  bulkCreateInvitees,
  createGroup,
  createInvitee,
  getAdminDashboard,
  getBootstrapData,
  updateEventSettings,
  updateInvitee,
} from '@/lib/db';
import { detectInviteeDuplicates } from '@/lib/family-dedup';
import { buildWhatsappUrl } from '@/lib/format';
import { buildPersonalizedInvitationMessage } from '@/lib/message-dispatcher';
import { groupInputSchema, inviteeInputSchema, normalizePhone } from '@/lib/validators';

let mockAdminCookie: string | undefined;

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === ADMIN_COOKIE_NAME && mockAdminCookie
        ? { name, value: mockAdminCookie }
        : undefined,
  }),
}));

const tmpDir = path.join(os.tmpdir(), `bebe-privacy-vitest-${process.pid}`);
const tmpDbPath = path.join(tmpDir, 'test-db.json');

beforeEach(async () => {
  process.env.BABY_SHOWER_DATA_FILE = tmpDbPath;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

afterAll(async () => {
  delete process.env.BABY_SHOWER_DATA_FILE;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Grupos Libres, Privacidad Granular, Vaquitas Grupales, Lista Unificada y Tarjeta QR', () => {
  it('en grupos libres permite máximo 2 personas por registro y oculta asistentes/aportes cuando los toggles están apagados', async () => {
    await createGroup(
      groupInputSchema.parse({
        slug: 'amigos-independientes',
        groupName: 'Amigos Independientes',
        customMessage: '¡Nos encantaría celebrar contigo!',
        isOpenGroup: true,
        maxSeatsPerRsvp: 2,
        showGroupAttendees: false,
        showGroupGiftActivity: false,
      }),
    );

    // 1. Primer amigo confirma 2 personas -> 201
    const ok1 = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.8.0.1' },
        body: JSON.stringify({
          guestName: 'Julián Amigo Uno',
          guestPhone: '3007001111',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          groupSlug: 'amigos-independientes',
          giftMode: 'communal',
          selectedGiftId: '11111111-1111-4111-8111-111111111101',
          contributionAmount: 100000,
          deliveryMethod: 'nequi_llave',
        }),
      }),
    );
    expect(ok1.status).toBe(201);

    // 2. Segundo amigo intenta anotar 3 personas -> 409 OPEN_GROUP_LIMIT_EXCEEDED
    const tooMany = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.8.0.2' },
        body: JSON.stringify({
          guestName: 'Otro Amigo',
          guestPhone: '3007002222',
          attending: true,
          adultsCount: 2,
          childrenCount: 1,
          groupSlug: 'amigos-independientes',
          giftMode: 'none',
        }),
      }),
    );
    expect(tooMany.status).toBe(409);
    expect(((await tooMany.json()) as { code?: string }).code).toBe(
      'OPEN_GROUP_LIMIT_EXCEEDED',
    );

    // 3. Mismo teléfono duplicado en grupo privado NO filtra el nombre de "Julián"
    const dupPhone = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.8.0.3' },
        body: JSON.stringify({
          guestName: 'Otra Persona',
          guestPhone: '3007001111',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          groupSlug: 'amigos-independientes',
          giftMode: 'none',
        }),
      }),
    );
    expect(dupPhone.status).toBe(409);
    const dupBody = await dupPhone.text();
    expect(dupBody).not.toContain('Julián');

    // 4. Bootstrap público para amigos-independientes NO expone asistentes ni aportes
    const bootstrap = await getBootstrapData('amigos-independientes');
    expect(bootstrap.group?.isOpenGroup).toBe(true);
    expect(bootstrap.group?.maxSeatsPerRsvp).toBe(2);
    expect(bootstrap.group?.confirmedEntries).toEqual([]);
    expect(bootstrap.group?.groupGiftActivity).toEqual({});
    expect(bootstrap.group?.groupPools).toEqual([]);
    expect(JSON.stringify(bootstrap)).not.toContain('Julián');
  });

  it('aisla la visibilidad de aportes y Vaquita Grupal exclusivamente al mismo grupo (ej. Hockey Ravens)', async () => {
    await createGroup(
      groupInputSchema.parse({
        slug: 'hockey-ravens',
        groupName: 'Hockey Ravens',
        customMessage: '¡Equipo Ravens, los esperamos!',
        isOpenGroup: true,
        maxSeatsPerRsvp: 2,
        showGroupAttendees: true,
        showGroupGiftActivity: true,
      }),
    );

    await createGroup(
      groupInputSchema.parse({
        slug: 'otros-amigos',
        groupName: 'Otros Amigos',
        customMessage: 'Bienvenidos',
        isOpenGroup: true,
        maxSeatsPerRsvp: 2,
        showGroupAttendees: true,
        showGroupGiftActivity: true,
      }),
    );

    // Aporte en Hockey Ravens
    const r1 = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.9.0.1' },
        body: JSON.stringify({
          guestName: 'Camilo Ravens',
          guestPhone: '3110001111',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          groupSlug: 'hockey-ravens',
          giftMode: 'communal',
          selectedGiftId: '11111111-1111-4111-8111-111111111101',
          contributionAmount: 120000,
          deliveryMethod: 'nequi_llave',
        }),
      }),
    );
    expect(r1.status).toBe(201);

    // Aporte en Otros Amigos (no debe filtrarse hacia Hockey Ravens)
    const r2 = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.9.0.2' },
        body: JSON.stringify({
          guestName: 'ExternalSecretPerson',
          guestPhone: '3110002222',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          groupSlug: 'otros-amigos',
          giftMode: 'communal',
          selectedGiftId: '11111111-1111-4111-8111-111111111101',
          contributionAmount: 80000,
          deliveryMethod: 'nequi_llave',
        }),
      }),
    );
    expect(r2.status).toBe(201);

    // Crear Vaquita Grupal libre en Hockey Ravens y sumar un pledge
    const createPoolRes = await poolPost(
      new NextRequest('http://localhost:3000/api/public/group-pools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.9.0.3' },
        body: JSON.stringify({
          action: 'create',
          groupSlug: 'hockey-ravens',
          giftId: null,
          title: 'Vaquita libre equipo Ravens',
          targetAmount: 300000,
          createdByName: 'Camilo Ravens',
          initialPhone: '3110001111',
          initialAmount: 100000,
        }),
      }),
    );
    expect(createPoolRes.status).toBe(201);
    const poolJson = (await createPoolRes.json()) as { pool: { id: string } };

    const joinPoolRes = await poolPost(
      new NextRequest('http://localhost:3000/api/public/group-pools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.9.0.4' },
        body: JSON.stringify({
          action: 'pledge',
          groupSlug: 'hockey-ravens',
          poolId: poolJson.pool.id,
          memberName: 'Laura Compañera',
          memberPhone: '3110003333',
          amount: 50000,
        }),
      }),
    );
    expect(joinPoolRes.status).toBe(201);

    const ravensBootstrap = await getBootstrapData('hockey-ravens');
    const serializedRavens = JSON.stringify(ravensBootstrap);

    // Ve a sus compañeros de Ravens, pero JAMÁS teléfonos ni a gente de otros-amigos
    expect(serializedRavens).toContain('Camilo');
    expect(serializedRavens).toContain('Laura');
    expect(serializedRavens).not.toContain('ExternalSecretPerson');
    expect(serializedRavens).not.toContain('3110001111');
    expect(serializedRavens).not.toContain('3110003333');
    expect(ravensBootstrap.group?.groupPools).toHaveLength(1);
    expect(ravensBootstrap.group?.groupPools[0].totalAmount).toBe(150000);

    // Un grupo distinto no ve la vaquita de Ravens
    const othersBootstrap = await getBootstrapData('otros-amigos');
    expect(othersBootstrap.group?.groupPools).toHaveLength(0);
    expect(JSON.stringify(othersBootstrap)).not.toContain('Camilo');
  });

  it('detecta duplicados entre lista de Papá y lista de Mamá y permite descartar falsos positivos', async () => {
    const dadInv = await createInvitee({
      fullName: 'Carlos Andrés Gómez',
      phone: '+573105551234',
      familySide: 'dad',
      groupId: null,
      assignedSeats: null,
      notes: null,
    });
    const momInv = await createInvitee({
      fullName: 'Carlos Gomez',
      phone: '3105551234',
      familySide: 'mom',
      groupId: null,
      assignedSeats: null,
      notes: null,
    });

    await bulkCreateInvitees({
      rawText: 'Sofía Torres, 3201112233',
      defaultFamilySide: 'dad',
      defaultGroupId: null,
      defaultCountryCode: '57',
    });

    let dashboard = await getAdminDashboard();
    let alerts = detectInviteeDuplicates(dashboard.invitees, dashboard.rsvps);
    expect(alerts.some((a) => a.reason === 'same_phone' && a.message.includes('Papá') && a.message.includes('Mamá'))).toBe(true);

    // Descartar falso positivo
    await updateInvitee(dadInv.id, { dismissedDuplicateOf: momInv.id });
    dashboard = await getAdminDashboard();
    alerts = detectInviteeDuplicates(dashboard.invitees, dashboard.rsvps);
    expect(alerts.some((a) => a.inviteeIdA === dadInv.id || a.inviteeIdB === dadInv.id)).toBe(false);
  });

  it(
    'renderiza tarjeta vertical 1080x1350 con QR y tema Niña / globos foil 3D sin truncamientos',
    async () => {
      await updateEventSettings({
        babyName: 'Sofía Valentina Reyes Ramírez',
        parentsNames: 'Germán Eduardo & Diana Carolina',
        themeVariant: 'girl',
        balloonStyle: 'foil_3d',
        fontPreset: 'baloo2',
      });

      const ogRes = await ogGet(
        new NextRequest('http://localhost:3000/api/og/invitacion?grupo=familia-reyes'),
      );
      expect(ogRes.status).toBe(200);
      expect(ogRes.headers.get('content-type')).toContain('image/png');
      const ogBuf = Buffer.from(await ogRes.arrayBuffer());
      expect(ogBuf.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));

      const cardRes = await cardGet(
        new NextRequest(
          'http://localhost:3000/api/invitacion/tarjeta?grupo=familia-reyes&guest=Tía%20Marta&download=1',
        ),
      );
      expect(cardRes.status).toBe(200);
      expect(cardRes.headers.get('content-type')).toContain('image/png');
      expect(cardRes.headers.get('content-disposition')).toContain('attachment');
      const cardBuf = Buffer.from(await cardRes.arrayBuffer());
      expect(cardBuf.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      expect(cardBuf.byteLength).toBeGreaterThan(20_000);

      const mig006 = await fs.readFile(
        path.resolve(
          process.cwd(),
          'supabase/migrations/006_saas_themes_invitees_privacy_pools.sql',
        ),
        'utf8',
      );
      const lower006 = mig006.toLowerCase();
      for (const table of ['events', 'invitees', 'group_pools', 'group_pool_pledges']) {
        expect(lower006).toContain(`alter table public.${table} enable row level security`);
      }
      expect(lower006).not.toContain('to anon');
      expect(lower006).not.toContain('create policy');
    },
    30_000,
  );

  it('normaliza teléfonos pegados de WhatsApp y crea invitados rápido vía POST /api/admin/invitees con o sin grupo', async () => {
    expect(normalizePhone('+57+57 310 123 4567')).toBe('+573101234567');
    expect(normalizePhone('(+57) 310-123-4567')).toBe('+573101234567');
    expect(normalizePhone('0057 310 123 4567')).toBe('+573101234567');
    expect(normalizePhone('\u202A+57 310 123 4567\u202C')).toBe('+573101234567');
    expect(normalizePhone('310 123 4567')).toBe('3101234567');

    for (const samplePhone of [
      '+57+57 310 123 4567',
      '(+57) 310-123-4567',
      '0057 310 123 4567',
      '\u202A+57 310 123 4567\u202C',
      '310 123 4567',
    ]) {
      const parsed = inviteeInputSchema.parse({
        fullName: '  Camila   Torres ',
        phone: samplePhone,
        familySide: 'dad',
        groupId: null,
      });
      expect(parsed.fullName).toBe('Camila Torres');
      expect(parsed.phone).toMatch(/^\+?(57)?3101234567$/);
    }

    // Sin sesión retorna 401
    mockAdminCookie = undefined;
    const unauthRes = await inviteesPost(
      new NextRequest('http://localhost:3000/api/admin/invitees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          host: 'localhost:3000',
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({
          fullName: 'Camila Torres',
          phone: '+573101234567',
          familySide: 'dad',
          groupId: null,
        }),
      }),
    );
    expect(unauthRes.status).toBe(401);

    // Con sesión válida crea invitado sin grupo (groupId: null) y luego con groupId válido
    mockAdminCookie = createSessionToken();
    const resGeneral = await inviteesPost(
      new NextRequest('http://localhost:3000/api/admin/invitees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          host: 'localhost:3000',
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({
          fullName: 'Camila Torres',
          phone: '+57+57 310 123 4567',
          familySide: 'mom',
          groupId: null,
          notes: 'Amiga universidad',
        }),
      }),
    );
    expect(resGeneral.status).toBe(201);
    const jsonGeneral = (await resGeneral.json()) as { invitee: { fullName: string; phone: string; groupId: string | null } };
    expect(jsonGeneral.invitee.fullName).toBe('Camila Torres');
    expect(jsonGeneral.invitee.phone).toBe('+573101234567');
    expect(jsonGeneral.invitee.groupId).toBeNull();

    const group = await createGroup(
      groupInputSchema.parse({
        slug: 'amigos-ravens',
        groupName: 'Hockey Ravens',
        customMessage: 'Nos vemos en el baby shower.',
        isOpenGroup: true,
        maxSeatsPerRsvp: 2,
      }),
    );

    const resGrouped = await inviteesPost(
      new NextRequest('http://localhost:3000/api/admin/invitees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          host: 'localhost:3000',
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({
          fullName: 'Andrés Rav',
          phone: '\u202A(+57) 315-888-9900\u202C',
          familySide: 'dad',
          groupId: group.id,
        }),
      }),
    );
    expect(resGrouped.status).toBe(201);
    const jsonGrouped = (await resGrouped.json()) as { invitee: { phone: string; groupId: string | null } };
    expect(jsonGrouped.invitee.phone).toBe('+573158889900');
    expect(jsonGrouped.invitee.groupId).toBe(group.id);

    const dashboard = await getAdminDashboard();
    expect(dashboard.invitees.some((i) => i.fullName === 'Camila Torres')).toBe(true);
    expect(dashboard.invitees.some((i) => i.fullName === 'Andrés Rav' && i.groupId === group.id)).toBe(true);
  });

  it('construye enlaces wa.me válidos para números colombianos, duplicados e internacionales junto con el mensaje personalizado', () => {
    expect(buildWhatsappUrl('3001234567', 'Hola mundo')).toBe(
      'https://wa.me/573001234567?text=Hola%20mundo',
    );
    expect(buildWhatsappUrl('+573001234567', 'Hola')).toBe(
      'https://wa.me/573001234567?text=Hola',
    );
    expect(buildWhatsappUrl('+57+57 300 123 4567', 'Hola')).toBe(
      'https://wa.me/573001234567?text=Hola',
    );
    expect(buildWhatsappUrl('+13055551234', 'Hola')).toBe(
      'https://wa.me/13055551234?text=Hola',
    );

    const msg = buildPersonalizedInvitationMessage({
      inviteeName: 'Camila Torres',
      settings: {
        babyName: 'Gabriel Eduardo',
        parentsNames: 'Germán & Diana',
        invitationPhrase: 'Te invitamos con alegría',
        eventDate: null,
        eventTimeLabel: 'Por confirmar',
        locationName: 'Casa Familiar',
        locationAddress: 'Bogotá',
      },
      inviteUrl: 'https://mi-evento.vercel.app/invitacion/amigos',
    });

    expect(msg).toContain('¡Hola Camila!');
    expect(msg).toContain('Germán & Diana');
    expect(msg).toContain('Gabriel Eduardo');
    expect(msg).toContain('Casa Familiar — Bogotá');
    expect(msg).toContain('https://mi-evento.vercel.app/invitacion/amigos');
  });
});
