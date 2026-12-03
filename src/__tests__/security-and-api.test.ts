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
import { createGroup, createRsvpWithGift, getBootstrapData } from '@/lib/db';
import { groupInputSchema, rsvpSubmissionSchema } from '@/lib/validators';
import { GET as bootstrapGet } from '@/app/api/public/bootstrap/route';
import { POST as rsvpPost } from '@/app/api/public/rsvp/route';
import { GET as ogInvitacionGet } from '@/app/api/og/invitacion/route';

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
      dedicationMessage: 'Bendiciones para Gabriel en las nubes',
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
    expect(bodyText).not.toContain('contributorName');
    expect(bodyText).not.toContain('contributorPhone');
    expect(bodyText).not.toContain('guestPhone');

    // Todos los mensajes escritos son visibles en el mural usando solo el alias/primer nombre
    expect(payload.wishes).toHaveLength(1);
    expect(payload.wishes[0].message).toBe('Bendiciones para Gabriel en las nubes');
    expect(payload.wishes[0].displayAlias).toBe('Tía');

    const communalGift = payload.gifts.find((g: { id: string }) => g.id === communalGiftId);
    expect(communalGift.collectedAmount).toBe(150000);
    expect(communalGift.contributorsCount).toBe(1);
    expect(communalGift.hasContributors).toBe(true);
    expect(communalGift.progressPercent).toBe(Math.round((150000 / 950000) * 100));

    const individualGift = payload.gifts.find((g: { id: string }) => g.id === individualGiftId);
    expect(individualGift.isReserved).toBe(true);
    expect(payload.group?.slug).toBe('familia-reyes');

    // Catálogo ampliado incluye extractor, teteros y juguetes de estimulación
    const titles = payload.gifts.map((g: { title: string }) => g.title);
    expect(titles.some((t: string) => t.includes('Extractor de Leche'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Teteros'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Estimulación'))).toBe(true);
  });

  it('impide aportar de más a un regalo lleno y divide correctamente el sobrante entre regalos', async () => {
    const monitorGiftId = '11111111-1111-4111-8111-111111111109'; // Meta: 420.000
    const carrierGiftId = '11111111-1111-4111-8111-111111111110'; // Meta: 480.000

    // 1. Aporte inicial de 350.000 al monitor (quedan 70.000)
    const firstRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.1.1' },
        body: JSON.stringify({
          guestName: 'Laura Díaz',
          guestPhone: '3001110001',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          giftMode: 'communal',
          selectedGiftId: monitorGiftId,
          contributionAmount: 350000,
          deliveryMethod: 'nequi_llave',
        }),
      }),
    );
    expect(firstRes.status).toBe(201);

    // 2. Intentar aportar 150.000 directo sin redirigir el sobrante debe fallar (409)
    const exceedRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.1.2' },
        body: JSON.stringify({
          guestName: 'Carlos Ruiz',
          guestPhone: '3001110002',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          giftMode: 'communal',
          selectedGiftId: monitorGiftId,
          contributionAmount: 150000,
          deliveryMethod: 'nequi_llave',
        }),
      }),
    );
    expect(exceedRes.status).toBe(409);

    // 3. Enviar 70.000 al monitor + 80.000 de sobrante al portabebés debe funcionar (201)
    const splitRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.1.3' },
        body: JSON.stringify({
          guestName: 'Carlos Ruiz',
          guestPhone: '3001110002',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          giftMode: 'communal',
          selectedGiftId: monitorGiftId,
          contributionAmount: 70000,
          overflowAllocations: [{ giftId: carrierGiftId, amount: 80000 }],
          deliveryMethod: 'nequi_llave',
        }),
      }),
    );
    expect(splitRes.status).toBe(201);

    // 4. Intentar aportar nuevamente al monitor ya lleno (100%) debe rechazarse (409)
    const fullRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.1.4' },
        body: JSON.stringify({
          guestName: 'Sofía Castro',
          guestPhone: '3001110003',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          giftMode: 'communal',
          selectedGiftId: monitorGiftId,
          contributionAmount: 50000,
          deliveryMethod: 'nequi_llave',
        }),
      }),
    );
    expect(fullRes.status).toBe(409);

    const bootstrap = await getBootstrapData();
    const monitor = bootstrap.gifts.find((g) => g.id === monitorGiftId)!;
    const carrier = bootstrap.gifts.find((g) => g.id === carrierGiftId)!;
    expect(monitor.collectedAmount).toBe(420000);
    expect(monitor.remainingAmount).toBe(0);
    expect(monitor.progressPercent).toBe(100);
    expect(carrier.collectedAmount).toBe(80000);
  });

  it('coordina un enlace familiar de 6 personas mostrando quién ya se anotó sin duplicar cupos ni filtrar PII', async () => {
    await createGroup(
      groupInputSchema.parse({
        slug: 'familia-de-seis',
        groupName: 'Familia Ramírez López',
        customMessage: 'Los esperamos con mucha alegría.',
        reservedSeats: 6,
      }),
    );

    // Integrante 1 anota a 4 personas de la familia de 6
    const member1Res = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.2.1' },
        body: JSON.stringify({
          guestName: 'María Ramírez',
          guestPhone: '3112223344',
          attending: true,
          adultsCount: 3,
          childrenCount: 1,
          companionsNotes: 'Pedro Ramírez, Juan Pérez, Sofía Pérez',
          groupSlug: 'familia-de-seis',
          giftMode: 'none',
          dedicationMessage: 'Feliz espera para Gabriel',
        }),
      }),
    );
    expect(member1Res.status).toBe(201);

    // Integrante 2 entra al mismo link y marca "Ya me anotó un familiar" para dejar su mensaje sin duplicar cupos
    const member2Res = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.2.2' },
        body: JSON.stringify({
          guestName: 'Pedro Ramírez',
          guestPhone: '3115556677',
          attending: true,
          alreadyRegisteredByFamily: true,
          adultsCount: 0,
          childrenCount: 0,
          groupSlug: 'familia-de-seis',
          giftMode: 'envelope',
          dedicationMessage: 'Abrazos de tío Pedro',
        }),
      }),
    );
    expect(member2Res.status).toBe(201);

    const bootstrapRes = await bootstrapGet(
      new NextRequest('http://localhost:3000/api/public/bootstrap?grupo=familia-de-seis'),
    );
    const bodyText = await bootstrapRes.text();
    const payload = JSON.parse(bodyText);

    expect(bodyText).not.toContain('3112223344');
    expect(bodyText).not.toContain('3115556677');
    expect(payload.group.reservedSeats).toBe(6);
    expect(payload.group.confirmedSeatsCount).toBe(4);
    expect(payload.group.remainingSeats).toBe(2);
    expect(payload.group.confirmedEntries).toHaveLength(2);
    expect(payload.group.confirmedEntries[1].companionNames).toEqual([
      'Pedro',
      'Juan',
      'Sofía',
    ]);
    expect(payload.wishes).toHaveLength(2);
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

  it(
    'genera la imagen OpenGraph de invitación (1200x630 PNG) para enlace general y por grupo',
    async () => {
      const generalRes = await ogInvitacionGet(
        new NextRequest('http://localhost:3000/api/og/invitacion'),
      );
      expect(generalRes.status).toBe(200);
      expect(generalRes.headers.get('content-type')).toContain('image/png');
      const generalBuffer = Buffer.from(await generalRes.arrayBuffer());
      expect(generalBuffer.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      expect(generalBuffer.byteLength).toBeGreaterThan(10_000);
      expect(generalBuffer.byteLength).toBeLessThan(1_500_000);

      const groupRes = await ogInvitacionGet(
        new NextRequest('http://localhost:3000/api/og/invitacion?grupo=familia-reyes'),
      );
      expect(groupRes.status).toBe(200);
      expect(groupRes.headers.get('content-type')).toContain('image/png');
      const groupBuffer = Buffer.from(await groupRes.arrayBuffer());
      expect(groupBuffer.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      expect(groupBuffer.byteLength).toBeGreaterThan(10_000);
      expect(groupBuffer.byteLength).toBeLessThan(1_500_000);
    },
    25_000,
  );

  it('mantiene la descarga del mural en PDF desactivada en la vista pública y exclusiva en /admin', async () => {
    const publicExperienceSource = await fs.readFile(
      path.resolve(process.cwd(), 'src/components/BabyShowerExperience.tsx'),
      'utf8',
    );
    const adminDashboardSource = await fs.readFile(
      path.resolve(process.cwd(), 'src/components/AdminDashboard.tsx'),
      'utf8',
    );
    const muralSource = await fs.readFile(
      path.resolve(process.cwd(), 'src/components/CloudWishesMural.tsx'),
      'utf8',
    );

    expect(muralSource).toContain('allowPdfDownload = false');
    expect(publicExperienceSource).not.toContain('allowPdfDownload');
    expect(publicExperienceSource).not.toContain('downloadCloudMuralPdf');
    expect(adminDashboardSource).toContain('allowPdfDownload={true}');
  });
});
