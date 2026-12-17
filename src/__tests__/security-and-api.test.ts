import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createSessionToken,
  getAdminPasswordConfig,
  isProductionAuthMisconfigured,
  isSameOriginRequest,
  verifyAdminPassword,
  verifySessionToken,
} from '@/lib/auth';
import {
  createGroup,
  createRsvpWithGift,
  getAdminDashboard,
  getBootstrapData,
  updateRsvpModeration,
} from '@/lib/db';
import { groupInputSchema, rsvpSubmissionSchema } from '@/lib/validators';
import robots from '@/app/robots';
import manifest from '@/app/manifest';
import { GET as healthGet } from '@/app/api/health/route';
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
    const individualGiftId = '11111111-1111-4111-8111-111111111111';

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
    expect(communalGift.progressPercent).toBe(Math.round((150000 / 890000) * 100));

    const individualGift = payload.gifts.find((g: { id: string }) => g.id === individualGiftId);
    expect(individualGift.isReserved).toBe(true);
    expect(payload.group?.slug).toBe('familia-reyes');

    // Catálogo curado sin desperdicio RN: incluye 28 productos, precios exactos, pañales etapa 3+, ropa 3m+ e ilustraciones válidas
    const titles = payload.gifts.map((g: { title: string }) => g.title);
    expect(payload.gifts).toHaveLength(28);
    expect(titles.some((t: string) => /Etapa RN|Etapa 1|Triciclo|sombrilla/i.test(t))).toBe(false);
    expect(titles.some((t: string) => t.includes('Pañales Etapa 3'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Pañales Etapa 4'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Pañales Etapa 5'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Talla 3–6 meses'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Talla 6–12 meses'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Talla 12–18 meses'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Extractor de Leche'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Teteros'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Estimulación'))).toBe(true);

    const stroller = payload.gifts.find((g: { id: string }) => g.id === '11111111-1111-4111-8111-111111111101');
    const colecho = payload.gifts.find((g: { id: string }) => g.id === '11111111-1111-4111-8111-111111111102');
    const carseat = payload.gifts.find((g: { id: string }) => g.id === '11111111-1111-4111-8111-111111111103');
    expect(stroller.targetAmount).toBe(890000);
    expect(colecho.targetAmount).toBe(600000);
    expect(carseat.targetAmount).toBe(550000);

    for (const g of payload.gifts as { imageUrl: string }[]) {
      const rel = g.imageUrl.replace(/^\/+/, '');
      const boyFile = path.join(process.cwd(), 'public', rel);
      const girlRel = rel.replace(/^illustrations\//, 'illustrations/girl/');
      const girlFile = path.join(process.cwd(), 'public', girlRel);
      await expect(fs.stat(boyFile)).resolves.toBeTruthy();
      await expect(fs.stat(girlFile)).resolves.toBeTruthy();
    }
  });

  it('impide aportar de más a un regalo lleno y divide correctamente el sobrante entre regalos', async () => {
    const monitorGiftId = '11111111-1111-4111-8111-111111111109'; // Meta: 420.000
    const carrierGiftId = '11111111-1111-4111-8111-111111111118'; // Silla de Comer Evolutiva, Meta: 380.000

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
        showGroupAttendees: true,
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
      expect(generalBuffer.byteLength).toBeLessThan(500_000);

      const groupRes = await ogInvitacionGet(
        new NextRequest('http://localhost:3000/api/og/invitacion?grupo=familia-reyes'),
      );
      expect(groupRes.status).toBe(200);
      expect(groupRes.headers.get('content-type')).toContain('image/png');
      const groupBuffer = Buffer.from(await groupRes.arrayBuffer());
      expect(groupBuffer.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      expect(groupBuffer.byteLength).toBeGreaterThan(10_000);
      expect(groupBuffer.byteLength).toBeLessThan(500_000);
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

  it('bloquea indexación de buscadores en robots.ts preservando vistas previas de WhatsApp/redes', () => {
    const rulesConfig = robots();
    const rules = Array.isArray(rulesConfig.rules) ? rulesConfig.rules : [rulesConfig.rules];
    const wildcardRule = rules.find((r) => r.userAgent === '*');
    const previewRule = rules.find(
      (r) => Array.isArray(r.userAgent) && r.userAgent.includes('WhatsApp'),
    );

    expect(wildcardRule?.disallow).toEqual(['/']);
    expect(previewRule?.allow).toEqual(expect.arrayContaining(['/', '/invitacion/', '/api/og/']));
    expect(previewRule?.disallow).toEqual(expect.arrayContaining(['/admin', '/api/admin/']));
  });

  it('falla cerrado en producción sin credenciales configuradas y rechaza Origin externo anti-CSRF', () => {
    const prevPassword = process.env.ADMIN_PASSWORD;
    const prevSecret = process.env.SESSION_SECRET;
    try {
      delete process.env.ADMIN_PASSWORD;
      delete process.env.SESSION_SECRET;

      expect(isProductionAuthMisconfigured(true)).toBe(true);
      expect(verifyAdminPassword('gabriel2026', true)).toBe(false);
      expect(verifySessionToken('1700000000.abc.def', 1_700_000_000, true)).toBe(false);

      const sameOriginReq = new NextRequest('http://localhost:3000/api/admin/login', {
        method: 'POST',
        headers: {
          host: 'gabriel.example.com',
          origin: 'https://gabriel.example.com',
        },
      });
      expect(isSameOriginRequest(sameOriginReq)).toBe(true);

      const crossOriginReq = new NextRequest('http://localhost:3000/api/admin/login', {
        method: 'POST',
        headers: {
          host: 'gabriel.example.com',
          origin: 'https://evil.example',
        },
      });
      expect(isSameOriginRequest(crossOriginReq)).toBe(false);
    } finally {
      if (prevPassword !== undefined) process.env.ADMIN_PASSWORD = prevPassword;
      if (prevSecret !== undefined) process.env.SESSION_SECRET = prevSecret;
    }
  });

  it('ignora envíos de bots vía honeypot y permite ocultar/mostrar mensajes sin borrar el RSVP', async () => {
    const spamRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.9.1' },
        body: JSON.stringify({
          guestName: 'Bot Malicioso',
          guestPhone: '3009999999',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          giftMode: 'none',
          dedicationMessage: 'Spam link',
          website: 'https://spam.bot',
        }),
      }),
    );
    expect(spamRes.status).toBe(201);
    const spamJson = (await spamRes.json()) as { rsvpId: string };
    expect(spamJson.rsvpId).toBe('ignored');

    let dashboard = await getAdminDashboard();
    expect(dashboard.rsvps.some((r) => r.guestName === 'Bot Malicioso')).toBe(false);

    // Confirmación legítima con mensaje visible
    const validRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.9.2' },
        body: JSON.stringify({
          guestName: 'Tía Marta',
          guestPhone: '3008887766',
          attending: true,
          adultsCount: 2,
          childrenCount: 0,
          giftMode: 'none',
          dedicationMessage: 'Mi teléfono es 3008887766, un abrazo',
        }),
      }),
    );
    expect(validRes.status).toBe(201);
    const validJson = (await validRes.json()) as { rsvpId: string };

    let bootstrap = await getBootstrapData();
    expect(bootstrap.wishes.some((w) => w.id === validJson.rsvpId)).toBe(true);

    // Ocultar del mural sin borrar el RSVP
    await updateRsvpModeration(validJson.rsvpId, { showDedicationPublicly: false });

    bootstrap = await getBootstrapData();
    expect(bootstrap.wishes.some((w) => w.id === validJson.rsvpId)).toBe(false);
    expect(bootstrap.stats.confirmedFamiliesCount).toBe(1);

    dashboard = await getAdminDashboard();
    const stored = dashboard.rsvps.find((r) => r.id === validJson.rsvpId);
    expect(stored?.attending).toBe(true);
    expect(stored?.adultsCount).toBe(2);
    expect(stored?.showDedicationPublicly).toBe(false);
  });

  it('evita envíos duplicados mediante idempotencyKey y valida health, manifest y RPC atómica', async () => {
    const idempotencyKey = 'idem-test-key-001';
    const individualGiftId = '11111111-1111-4111-8111-111111111111';

    const payloadBody = JSON.stringify({
      guestName: 'Andrés Felipe',
      guestPhone: '3124567890',
      attending: true,
      adultsCount: 1,
      childrenCount: 0,
      giftMode: 'individual',
      selectedGiftId: individualGiftId,
      idempotencyKey,
    });

    const firstRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.10.1' },
        body: payloadBody,
      }),
    );
    expect(firstRes.status).toBe(201);
    const firstJson = (await firstRes.json()) as { rsvpId: string };

    // Segundo intento con el mismo idempotencyKey retorna 200 con el mismo rsvpId sin duplicar
    const secondRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.10.1' },
        body: payloadBody,
      }),
    );
    expect(secondRes.status).toBe(200);
    const secondJson = (await secondRes.json()) as { rsvpId: string };
    expect(secondJson.rsvpId).toBe(firstJson.rsvpId);

    const dashboard = await getAdminDashboard();
    expect(dashboard.rsvps.filter((r) => r.guestName === 'Andrés Felipe')).toHaveLength(1);
    expect(dashboard.contributions.filter((c) => c.giftId === individualGiftId)).toHaveLength(1);

    const healthRes = await healthGet();
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as { ok: boolean };
    expect(healthJson.ok).toBe(true);

    const pwaManifest = manifest();
    expect(pwaManifest.short_name).toBe('Gabriel Eduardo');
    expect(pwaManifest.icons?.some((i) => i.src === '/icon.png')).toBe(true);

    const rpcSql = await fs.readFile(
      path.resolve(process.cwd(), 'supabase/migrations/003_atomic_rsvp_rpc.sql'),
      'utf8',
    );
    const lowerSql = rpcSql.toLowerCase();
    expect(lowerSql).toContain('for update');
    expect(lowerSql).toContain('from public, anon, authenticated');
    expect(lowerSql).toContain('to service_role');
  });

  it('soporta cupos múltiples en consumibles, oculta links recomendados conservando los productos y valida migración 004', async () => {
    const milkBagsId = '11111111-1111-4111-8111-111111111117'; // maxUnits: 4

    for (let i = 1; i <= 4; i += 1) {
      const res = await rsvpPost(
        new NextRequest('http://localhost:3000/api/public/rsvp', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': `10.0.11.${i}`,
          },
          body: JSON.stringify({
            guestName: `Invitado ${i}`,
            guestPhone: `315000000${i}`,
            attending: true,
            adultsCount: 1,
            childrenCount: 0,
            giftMode: 'individual',
            selectedGiftId: milkBagsId,
          }),
        }),
      );
      expect(res.status).toBe(201);
    }

    const midBootstrap = await getBootstrapData();
    const bagsGift = midBootstrap.gifts.find((g) => g.id === milkBagsId)!;
    expect(bagsGift.maxUnits).toBe(4);
    expect(bagsGift.reservedUnits).toBe(4);
    expect(bagsGift.remainingUnits).toBe(0);
    expect(bagsGift.isReserved).toBe(true);

    // El 5.º intento debe rechazarse con 409 Conflict
    const fifthRes = await rsvpPost(
      new NextRequest('http://localhost:3000/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.11.5' },
        body: JSON.stringify({
          guestName: 'Invitado 5',
          guestPhone: '3150000005',
          attending: true,
          adultsCount: 1,
          childrenCount: 0,
          giftMode: 'individual',
          selectedGiftId: milkBagsId,
        }),
      }),
    );
    expect(fifthRes.status).toBe(409);

    // Conserva los 28 productos curados pero oculta links recomendados en la API pública y UI
    expect(midBootstrap.gifts).toHaveLength(28);
    expect(midBootstrap.gifts.every((g) => g.referenceUrl === null)).toBe(true);

    const cardSource = await fs.readFile(
      path.resolve(process.cwd(), 'src/components/SandPaintedGiftCard.tsx'),
      'utf8',
    );
    const wizardSource = await fs.readFile(
      path.resolve(process.cwd(), 'src/components/RsvpWizard.tsx'),
      'utf8',
    );
    expect(cardSource).not.toContain('Mejores opciones sugeridas');
    expect(cardSource).not.toContain('gift-recommendations');
    expect(wizardSource).not.toContain('Opciones sugeridas:');
    expect(wizardSource).not.toContain('gift-recommendations');

    const mig004 = await fs.readFile(
      path.resolve(process.cwd(), 'supabase/migrations/004_gift_units_and_qr.sql'),
      'utf8',
    );
    const lowerMig = mig004.toLowerCase();
    expect(lowerMig).toContain('max_units');
    expect(lowerMig).toContain('nequi_qr_url');
    expect(lowerMig).toContain('to service_role');
  });
});
