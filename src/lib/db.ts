import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getAdminPasswordConfig } from './auth';
import { formatCop } from './format';
import { sanitizeBootstrapForPublic } from './sanitize';
import type {
  AdminDashboardPayload,
  CommunalAllocationResult,
  ContributionStatus,
  DatabaseState,
  EventSettings,
  GiftRecord,
  InvitationGroup,
  PrivateContribution,
  PrivateRsvp,
  PublicBootstrapPayload,
} from './types';
import type {
  GiftInput,
  GiftPatchInput,
  GroupInput,
  RsvpSubmissionInput,
  SettingsPatchInput,
} from './validators';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function getSupabaseServiceKey(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    ''
  );
}

function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const key = getSupabaseServiceKey();
  return (
    url.startsWith('https://') &&
    !url.includes('TU-NUEVO-PROYECTO') &&
    key.length > 20 &&
    !key.includes('TU-SERVICE-ROLE-KEY') &&
    !key.includes('TU-SECRET-KEY-PRIVADA')
  );
}

function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = getSupabaseServiceKey();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function getDataFilePath(): string {
  if (process.env.BABY_SHOWER_DATA_FILE?.trim()) {
    return process.env.BABY_SHOWER_DATA_FILE.trim();
  }
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), 'baby-shower-db.json');
  }
  return path.join(process.cwd(), '.data', 'baby-shower-db.json');
}

export function createInitialSeedState(): DatabaseState {
  const now = new Date().toISOString();
  return {
    settings: {
      id: 'default',
      babyName: 'Gabriel Eduardo Reyes Ramírez',
      parentsNames: 'Germán Eduardo Reyes Vásquez & Diana Carolina Ramírez Benítez',
      invitationPhrase: 'Te invitamos al baby shower de nuestro hermoso regalo que Dios nos dio',
      eventDate: null,
      eventTimeLabel: 'Por confirmar',
      locationName: 'Muy pronto por confirmar',
      locationAddress: 'Te avisaremos por WhatsApp apenas definamos la fecha y el lugar',
      mapsUrl: '',
      nequiNumber: '3503443140',
      nequiQrUrl: '',
      llaveBreB: '3503443140',
      whatsappContact: '573503443140',
      communalShortfallNote:
        'Si el regalo no completa el 100%, los papás completaremos el saldo para comprarlo con todo su cariño.',
      updatedAt: now,
    },
    groups: [
      {
        id: '22222222-2222-4222-8222-222222222201',
        slug: 'familia-reyes',
        groupName: 'Familia Reyes Vásquez',
        customMessage:
          'Con el corazón lleno de ilusión queremos compartir con la familia la dulce espera de Gabriel Eduardo.',
        reservedSeats: 4,
        createdAt: now,
      },
      {
        id: '22222222-2222-4222-8222-222222222202',
        slug: 'familia-ramirez',
        groupName: 'Familia Ramírez Benítez',
        customMessage:
          'Nos haría inmensamente felices celebrar junto a ustedes la llegada de nuestro pequeño milagro.',
        reservedSeats: 4,
        createdAt: now,
      },
      {
        id: '22222222-2222-4222-8222-222222222203',
        slug: 'amigos-cercanos',
        groupName: 'Queridos Amigos',
        customMessage:
          'Queremos celebrar con ustedes este momento tan especial mientras esperamos a Gabriel Eduardo.',
        reservedSeats: 2,
        createdAt: now,
      },
    ],
    gifts: [
      {
        id: '11111111-1111-4111-8111-111111111101',
        title: 'Coche de Paseo Clásico',
        description:
          'Coche cómodo, seguro y ligero para los primeros paseos bajo el sol con Gabriel Eduardo.',
        category: 'communal',
        targetAmount: 950000,
        imageUrl: '/illustrations/gift-stroller.png',
        referenceUrl: 'https://www.amazon.com/s?k=Graco+Modes+Nest+Travel+System',
        sortOrder: 1,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111102',
        title: 'Cuna Colecho de Madera',
        description:
          'Cuna colecho acogedora en madera natural con colchón transpirable para sus noches tranquilas.',
        category: 'communal',
        targetAmount: 1200000,
        imageUrl: '/illustrations/gift-crib.png',
        referenceUrl: 'https://www.amazon.com/s?k=Chicco+Next2Me+Bedside+Bassinet',
        sortOrder: 2,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111103',
        title: 'Silla de Carro Evolutiva',
        description:
          'Silla ergonómica certificada para viajar siempre seguro junto a mamá y papá.',
        category: 'communal',
        targetAmount: 780000,
        imageUrl: '/illustrations/gift-carseat.png',
        referenceUrl: 'https://www.amazon.com/s?k=Graco+4Ever+DLX+4+in+1+Car+Seat',
        sortOrder: 3,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111107',
        title: 'Extractor de Leche Eléctrico Motorizado',
        description:
          'Extractor eléctrico silencioso de grado hospitalario o manos libres portátil para acompañar la lactancia de mamá con comodidad.',
        category: 'communal',
        targetAmount: 680000,
        imageUrl: '/illustrations/gift-nursery-kit.png',
        referenceUrl: 'https://www.amazon.com/s?k=Spectra+S1+Plus+Electric+Breast+Pump',
        sortOrder: 4,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111108',
        title: 'Esterilizador y Secador Eléctrico de Teteros',
        description:
          'Esterilizador a vapor que elimina el 99.9% de gérmenes y seca automáticamente teteros, chupos y piezas del extractor.',
        category: 'communal',
        targetAmount: 520000,
        imageUrl: '/illustrations/gift-nursery-kit.png',
        referenceUrl: 'https://www.amazon.com/s?k=Baby+Brezza+Bottle+Sterilizer+and+Dryer+Advanced',
        sortOrder: 5,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111109',
        title: 'Monitor de Bebé con Cámara 5" (Sin Wi-Fi)',
        description:
          'Monitor privado con visión nocturna, audio bidireccional y sensor de temperatura para cuidar cada siesta.',
        category: 'communal',
        targetAmount: 420000,
        imageUrl: '/illustrations/deco-rattle.png',
        referenceUrl: 'https://www.amazon.com/s?k=HelloBaby+5+Inch+Baby+Monitor+HB6550',
        sortOrder: 6,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111110',
        title: 'Portabebés Ergonómico Evolutivo',
        description:
          'Portabebés en malla respirable que cuida la postura natural en M de su cadera desde recién nacido.',
        category: 'communal',
        targetAmount: 480000,
        imageUrl: '/illustrations/deco-booties.png',
        referenceUrl: 'https://www.amazon.com/s?k=Ergobaby+Omni+Breeze+Baby+Carrier',
        sortOrder: 7,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111111',
        title: 'Set de Teteros Anticólicos Recién Nacido',
        description:
          'Kit de teteros con sistema anticólicos y flujo natural recomendado por pediatras para evitar gases y reflujo.',
        category: 'individual',
        targetAmount: 190000,
        imageUrl: '/illustrations/deco-pacifier.png',
        referenceUrl: 'https://www.amazon.com/s?k=Dr+Browns+Natural+Flow+Anti+Colic+Options+Plus+Gift+Set',
        sortOrder: 8,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111112',
        title: 'Gimnasio de Estimulación Temprana con Piano',
        description:
          'Tapete sensorial con arcos de juego, espejo y piano musical para fortalecer cuello, manitos y pataditas.',
        category: 'individual',
        targetAmount: 260000,
        imageUrl: '/illustrations/deco-blocks.png',
        referenceUrl: 'https://www.amazon.com/s?k=Fisher-Price+Glow+and+Grow+Kick+and+Play+Piano+Gym',
        sortOrder: 9,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111113',
        title: 'Kit de Juguetes de Estimulación Sensorial (0-12m)',
        description:
          'Tarjetas de alto contraste visual, sonajeros suaves y mordedores Montessori seguros libre de BPA.',
        category: 'individual',
        targetAmount: 150000,
        imageUrl: '/illustrations/deco-rattle.png',
        referenceUrl: 'https://www.amazon.com/s?k=High+Contrast+Newborn+Sensory+Toys+Montessori+0-6+months',
        sortOrder: 10,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111114',
        title: 'Kit de Salud, Higiene y Cuidado Recién Nacido',
        description:
          'Aspirador nasal suave, cortauñas de seguridad, termómetro y esenciales para el botiquín del bebé.',
        category: 'individual',
        targetAmount: 185000,
        imageUrl: '/illustrations/gift-nursery-kit.png',
        referenceUrl: 'https://www.amazon.com/s?k=FridaBaby+Ultimate+Baby+Kit',
        sortOrder: 11,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111104',
        title: 'Canasta de Bienvenida y Pañalera',
        description:
          'Set tierno con boticas tejidas, mantita suave, organizador de pañales y primeros esenciales.',
        category: 'individual',
        targetAmount: 180000,
        imageUrl: '/illustrations/gift-nursery-kit.png',
        referenceUrl: 'https://www.amazon.com/s?k=Parker+Baby+Diaper+Caddy+Organizer',
        sortOrder: 12,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111105',
        title: 'Kit de Baño y Cuidado Tierno',
        description:
          'Bañera ergonómica, toalla con capucha de nubecita y jabones suaves para recién nacido.',
        category: 'individual',
        targetAmount: 140000,
        imageUrl: '/illustrations/gift-nursery-kit.png',
        referenceUrl: 'https://www.amazon.com/s?k=Skip+Hop+Moby+Smart+Sling+Baby+Bathtub',
        sortOrder: 13,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111106',
        title: 'Juego de Sábanas y Cobijas de Nubes',
        description:
          'Sábanas de algodón hipoalergénico, saco swaddle y cobijita tejida en celeste pastel.',
        category: 'individual',
        targetAmount: 120000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-crib.png',
        referenceUrl: 'https://www.amazon.com/s?k=HALO+100+Cotton+SleepSack+Swaddle+Newborn',
        sortOrder: 14,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111115',
        title: 'Pañales Etapa RN / Etapa 1 (Pack)',
        description:
          'Pañales suaves e hipoalergénicos recién nacido o etapa 1 (se necesitan varios packs durante sus primeros meses).',
        category: 'individual',
        targetAmount: 75000,
        maxUnits: 6,
        imageUrl: '/illustrations/gift-nursery-kit.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/panales-huggies-natural-care-rn',
        sortOrder: 15,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111116',
        title: 'Pañitos Húmedos Piel Sensible (Pack Ahorro)',
        description:
          'Toallitas sin alcohol ni fragancia a base de agua pura para cuidar su piel delicada.',
        category: 'individual',
        targetAmount: 55000,
        maxUnits: 5,
        imageUrl: '/illustrations/deco-booties.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/panitos-humedos-waterwipes-o-huggies',
        sortOrder: 16,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111117',
        title: 'Bolsas de Almacenamiento de Leche Materna',
        description:
          'Bolsitas pre-esterilizadas con doble cierre hermético libres de BPA para banco de leche.',
        category: 'individual',
        targetAmount: 65000,
        maxUnits: 4,
        imageUrl: '/illustrations/deco-pacifier.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/bolsas-almacenamiento-leche-materna-lansinoh',
        sortOrder: 17,
        isActive: true,
        createdAt: now,
      },
    ],
    rsvps: [],
    contributions: [],
  };
}

let writeQueue: Promise<unknown> = Promise.resolve();

function withLocalLock<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

let memoryFallbackState: DatabaseState | null = null;

async function readLocalState(): Promise<DatabaseState> {
  const filePath = getDataFilePath();
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const clean = raw.replace(/^\uFEFF/, '');
    const parsed = JSON.parse(clean) as DatabaseState;
    return parsed;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') {
      console.error('[Local DB Read Error]', error);
      if (memoryFallbackState) return memoryFallbackState;
      memoryFallbackState = createInitialSeedState();
      return memoryFallbackState;
    }
    const seed = memoryFallbackState ?? createInitialSeedState();
    try {
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, JSON.stringify(seed, null, 2), 'utf8');
    } catch (writeErr) {
      console.error('[Local DB Seed Fallback]', writeErr);
      memoryFallbackState = seed;
    }
    return seed;
  }
}

async function writeLocalState(state: DatabaseState): Promise<void> {
  const filePath = getDataFilePath();
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    await fs.rename(tmpPath, filePath);
  } catch (error) {
    console.error('[Local DB Write Fallback]', error);
    memoryFallbackState = state;
  }
}

// ============================================================================
// Mappers Supabase <-> Dominio
// ============================================================================

function mapSettingsFromDb(row: Record<string, unknown>): EventSettings {
  return {
    id: String(row.id ?? 'default'),
    babyName: String(row.baby_name ?? ''),
    parentsNames: String(row.parents_names ?? ''),
    invitationPhrase: String(row.invitation_phrase ?? ''),
    eventDate: row.event_date ? String(row.event_date) : null,
    eventTimeLabel: String(row.event_time_label ?? ''),
    locationName: String(row.location_name ?? ''),
    locationAddress: String(row.location_address ?? ''),
    mapsUrl: String(row.maps_url ?? ''),
    nequiNumber: String(row.nequi_number ?? ''),
    nequiQrUrl: row.nequi_qr_url ? String(row.nequi_qr_url) : '',
    llaveBreB: String(row.llave_bre_b ?? ''),
    whatsappContact: String(row.whatsapp_contact ?? ''),
    communalShortfallNote: String(row.communal_shortfall_note ?? ''),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapGroupFromDb(row: Record<string, unknown>): InvitationGroup {
  return {
    id: String(row.id),
    slug: String(row.slug),
    groupName: String(row.group_name),
    customMessage: String(row.custom_message),
    reservedSeats: Number(row.reserved_seats ?? 2),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapGiftFromDb(row: Record<string, unknown>): GiftRecord {
  return {
    id: String(row.id),
    title: String(row.title),
    description: String(row.description),
    category: row.category === 'individual' ? 'individual' : 'communal',
    targetAmount: Number(row.target_amount ?? 0),
    maxUnits: Math.max(1, Number(row.max_units ?? 1)),
    imageUrl: String(row.image_url),
    referenceUrl: row.reference_url ? String(row.reference_url) : null,
    sortOrder: Number(row.sort_order ?? 0),
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapRsvpFromDb(row: Record<string, unknown>): PrivateRsvp {
  return {
    id: String(row.id),
    guestName: String(row.guest_name),
    guestPhone: String(row.guest_phone),
    attending: Boolean(row.attending),
    adultsCount: Number(row.adults_count ?? 1),
    childrenCount: Number(row.children_count ?? 0),
    companionsNotes: row.companions_notes ? String(row.companions_notes) : null,
    groupSlug: row.group_slug ? String(row.group_slug) : null,
    giftMode: row.gift_mode as PrivateRsvp['giftMode'],
    selectedGiftId: row.selected_gift_id ? String(row.selected_gift_id) : null,
    customGiftNote: row.custom_gift_note ? String(row.custom_gift_note) : null,
    dedicationMessage: row.dedication_message ? String(row.dedication_message) : null,
    showDedicationPublicly: Boolean(row.show_dedication_publicly),
    publicDisplayAlias: row.public_display_alias ? String(row.public_display_alias) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapContributionFromDb(row: Record<string, unknown>): PrivateContribution {
  return {
    id: String(row.id),
    giftId: String(row.gift_id),
    rsvpId: row.rsvp_id ? String(row.rsvp_id) : null,
    contributorName: String(row.contributor_name),
    contributorPhone: String(row.contributor_phone),
    amount: Number(row.amount ?? 0),
    deliveryMethod: row.delivery_method as PrivateContribution['deliveryMethod'],
    status: row.status === 'confirmed' ? 'confirmed' : 'pending',
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

async function loadDatabaseState(): Promise<DatabaseState> {
  if (!isSupabaseConfigured()) {
    return readLocalState();
  }

  const supabase = getSupabaseAdmin();
  const [settingsRes, groupsRes, giftsRes, rsvpsRes, contribRes] = await Promise.all([
    supabase.from('event_settings').select('*').eq('id', 'default').maybeSingle(),
    supabase.from('invitation_groups').select('*').order('created_at', { ascending: false }),
    supabase.from('gifts').select('*').order('sort_order', { ascending: true }),
    supabase.from('rsvps').select('*').order('created_at', { ascending: false }),
    supabase.from('gift_contributions').select('*').order('created_at', { ascending: false }),
  ]);

  if (settingsRes.error) throw new Error(settingsRes.error.message);
  if (groupsRes.error) throw new Error(groupsRes.error.message);
  if (giftsRes.error) throw new Error(giftsRes.error.message);
  if (rsvpsRes.error) throw new Error(rsvpsRes.error.message);
  if (contribRes.error) throw new Error(contribRes.error.message);

  const fallbackSeed = createInitialSeedState();
  return {
    settings: settingsRes.data ? mapSettingsFromDb(settingsRes.data) : fallbackSeed.settings,
    groups: (groupsRes.data || []).map(mapGroupFromDb),
    gifts: (giftsRes.data || []).map(mapGiftFromDb),
    rsvps: (rsvpsRes.data || []).map(mapRsvpFromDb),
    contributions: (contribRes.data || []).map(mapContributionFromDb),
  };
}

// ============================================================================
// Operaciones Públicas
// ============================================================================

export async function getBootstrapData(groupSlug?: string | null): Promise<PublicBootstrapPayload> {
  let state: DatabaseState;
  try {
    state = await loadDatabaseState();
  } catch (error) {
    console.error('[Bootstrap Supabase Error]', error);
    state = createInitialSeedState();
  }
  const normalizedSlug = groupSlug?.trim().toLowerCase() || '';
  const matchedGroup = normalizedSlug
    ? state.groups.find((g) => g.slug.toLowerCase() === normalizedSlug) ?? null
    : null;

  return sanitizeBootstrapForPublic(state, matchedGroup);
}

export async function createRsvpWithGift(input: RsvpSubmissionInput): Promise<{
  rsvpId: string;
  giftTitle: string | null;
  allocations: CommunalAllocationResult[];
  overflowToEnvelope: number;
}> {
  const effectiveAttending = input.alreadyRegisteredByFamily ? true : input.attending;
  const effectiveAdults = input.alreadyRegisteredByFamily
    ? 0
    : effectiveAttending
      ? input.adultsCount
      : 0;
  const effectiveChildren = input.alreadyRegisteredByFamily
    ? 0
    : effectiveAttending
      ? input.childrenCount
      : 0;
  const overflowToEnvelope = input.giftMode === 'communal' ? input.overflowToEnvelope ?? 0 : 0;

  const buildCustomGiftNote = (): string | null => {
    const parts: string[] = [];
    if (input.customGiftNote?.trim()) {
      parts.push(input.customGiftNote.trim());
    }
    if (overflowToEnvelope > 0) {
      parts.push(
        `Sobrante de ${formatCop(overflowToEnvelope)} destinado a Lluvia de Sobres`,
      );
    }
    return parts.length > 0 ? parts.join(' · ') : null;
  };

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      let giftTitle: string | null = null;
      let targetGift: GiftRecord | undefined;
      const allocations: CommunalAllocationResult[] = [];

      if (input.giftMode === 'communal' || input.giftMode === 'individual') {
        targetGift = state.gifts.find((g) => g.id === input.selectedGiftId && g.isActive);
        if (!targetGift) {
          throw new ApiError('El regalo elegido no está disponible.', 404);
        }
        if (targetGift.category !== input.giftMode) {
          throw new ApiError('El tipo de regalo no coincide con el seleccionado.', 400);
        }
        if (input.giftMode === 'individual') {
          const maxUnits = Math.max(1, targetGift.maxUnits ?? 1);
          const reservedCount = state.contributions.filter(
            (c) => c.giftId === targetGift!.id,
          ).length;
          if (reservedCount >= maxUnits) {
            throw new ApiError(
              'Este regalo ya completó todos sus cupos disponibles con mucho cariño. Por favor elige otro.',
              409,
            );
          }
          allocations.push({
            giftId: targetGift.id,
            giftTitle: targetGift.title,
            amount: targetGift.targetAmount,
          });
        } else {
          const requestedAllocations = [
            { giftId: targetGift.id, amount: input.contributionAmount },
            ...(input.overflowAllocations ?? []),
          ];

          for (let idx = 0; idx < requestedAllocations.length; idx += 1) {
            const reqAlloc = requestedAllocations[idx];
            const allocGift = state.gifts.find(
              (g) => g.id === reqAlloc.giftId && g.isActive,
            );
            if (!allocGift) {
              throw new ApiError('Uno de los regalos seleccionados ya no está disponible.', 404);
            }
            if (allocGift.category !== 'communal') {
              throw new ApiError(
                'El sobrante solo puede redirigirse a otro regalo comunitario.',
                400,
              );
            }
            const liveCollected = state.contributions
              .filter((c) => c.giftId === allocGift.id)
              .reduce((sum, c) => sum + Math.max(0, Number(c.amount) || 0), 0);
            const liveRemaining = Math.max(0, allocGift.targetAmount - liveCollected);

            if (liveRemaining <= 0) {
              throw new ApiError(
                idx === 0
                  ? 'Este regalo ya completó el 100% de su meta con mucho cariño. Por favor elige otro regalo disponible.'
                  : `El regalo "${allocGift.title}" ya completó el 100% de su meta. Elige otro regalo para tu sobrante.`,
                409,
              );
            }
            if (reqAlloc.amount > liveRemaining) {
              throw new ApiError(
                `A "${allocGift.title}" solo le faltan ${formatCop(liveRemaining)} para completarse al 100%. Ajusta el monto o redirige el sobrante a otro regalo.`,
                409,
              );
            }

            allocations.push({
              giftId: allocGift.id,
              giftTitle: allocGift.title,
              amount: reqAlloc.amount,
            });
          }
        }
        giftTitle = targetGift.title;
      }

      const now = new Date().toISOString();
      const rsvpId = crypto.randomUUID();
      const newRsvp: PrivateRsvp = {
        id: rsvpId,
        guestName: input.guestName,
        guestPhone: input.guestPhone,
        attending: effectiveAttending,
        alreadyRegisteredByFamily: Boolean(input.alreadyRegisteredByFamily),
        adultsCount: effectiveAdults,
        childrenCount: effectiveChildren,
        companionsNotes: input.companionsNotes ?? null,
        groupSlug: input.groupSlug ?? null,
        giftMode: input.giftMode,
        selectedGiftId: targetGift?.id ?? null,
        customGiftNote: buildCustomGiftNote(),
        dedicationMessage: input.dedicationMessage ?? null,
        showDedicationPublicly: Boolean(input.dedicationMessage?.trim()),
        publicDisplayAlias: input.publicDisplayAlias ?? null,
        createdAt: now,
      };

      state.rsvps.unshift(newRsvp);

      if (targetGift) {
        const delivery =
          input.giftMode === 'communal'
            ? input.deliveryMethod || 'nequi_llave'
            : input.deliveryMethod || 'in_person';

        for (let i = allocations.length - 1; i >= 0; i -= 1) {
          const alloc = allocations[i];
          const contribution: PrivateContribution = {
            id: crypto.randomUUID(),
            giftId: alloc.giftId,
            rsvpId,
            contributorName: input.guestName,
            contributorPhone: input.guestPhone,
            amount: alloc.amount,
            deliveryMethod: delivery,
            status: 'pending',
            createdAt: now,
          };
          state.contributions.unshift(contribution);
        }
      }

      await writeLocalState(state);
      return { rsvpId, giftTitle, allocations, overflowToEnvelope };
    });
  }

  const supabase = getSupabaseAdmin();
  const rpcAllocationsPayload =
    input.giftMode === 'communal' && input.selectedGiftId
      ? [
          { giftId: input.selectedGiftId, amount: input.contributionAmount },
          ...(input.overflowAllocations ?? []),
        ]
      : [];

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    'create_rsvp_with_allocations',
    {
      p_guest_name: input.guestName,
      p_guest_phone: input.guestPhone,
      p_attending: effectiveAttending,
      p_adults_count: effectiveAdults,
      p_children_count: effectiveChildren,
      p_companions_notes: input.companionsNotes ?? null,
      p_group_slug: input.groupSlug ?? null,
      p_gift_mode: input.giftMode,
      p_selected_gift_id: input.selectedGiftId ?? null,
      p_custom_gift_note: buildCustomGiftNote(),
      p_dedication_message: input.dedicationMessage ?? null,
      p_show_dedication_publicly: Boolean(input.dedicationMessage?.trim()),
      p_public_display_alias: input.publicDisplayAlias ?? null,
      p_delivery_method: input.deliveryMethod ?? null,
      p_allocations: rpcAllocationsPayload,
    },
  );

  if (!rpcError && rpcData) {
    const parsedRpc = rpcData as {
      rsvpId: string;
      giftTitle: string | null;
      allocations?: CommunalAllocationResult[];
    };
    return {
      rsvpId: String(parsedRpc.rsvpId),
      giftTitle: parsedRpc.giftTitle ?? null,
      allocations: parsedRpc.allocations ?? [],
      overflowToEnvelope,
    };
  }

  if (rpcError) {
    const msg = rpcError.message || '';
    const isMissingRpc =
      rpcError.code === '42883' ||
      rpcError.code === 'PGRST202' ||
      msg.toLowerCase().includes('could not find the function');

    if (!isMissingRpc) {
      if (msg.startsWith('CONFLICT:')) {
        throw new ApiError(msg.slice('CONFLICT:'.length).trim(), 409);
      }
      if (msg.startsWith('NOT_FOUND:')) {
        throw new ApiError(msg.slice('NOT_FOUND:'.length).trim(), 404);
      }
      if (msg.startsWith('BAD_REQUEST:')) {
        throw new ApiError(msg.slice('BAD_REQUEST:'.length).trim(), 400);
      }
      throw new Error(msg);
    }
  }

  let giftTitle: string | null = null;
  let targetGift: GiftRecord | null = null;
  const allocations: CommunalAllocationResult[] = [];

  if (input.giftMode === 'communal' || input.giftMode === 'individual') {
    const { data: giftRow, error: giftErr } = await supabase
      .from('gifts')
      .select('*')
      .eq('id', input.selectedGiftId!)
      .eq('is_active', true)
      .maybeSingle();

    if (giftErr) throw new Error(giftErr.message);
    if (!giftRow) throw new ApiError('El regalo elegido no está disponible.', 404);

    targetGift = mapGiftFromDb(giftRow);
    if (targetGift.category !== input.giftMode) {
      throw new ApiError('El tipo de regalo no coincide con el seleccionado.', 400);
    }

    if (input.giftMode === 'individual') {
      const maxUnits = Math.max(1, targetGift.maxUnits ?? 1);
      const { count, error: countErr } = await supabase
        .from('gift_contributions')
        .select('id', { count: 'exact', head: true })
        .eq('gift_id', targetGift.id);
      if (countErr) throw new Error(countErr.message);
      if ((count ?? 0) >= maxUnits) {
        throw new ApiError(
          'Este regalo ya completó todos sus cupos disponibles con mucho cariño. Por favor elige otro.',
          409,
        );
      }
      allocations.push({
        giftId: targetGift.id,
        giftTitle: targetGift.title,
        amount: targetGift.targetAmount,
      });
    } else {
      const requestedAllocations = [
        { giftId: targetGift.id, amount: input.contributionAmount },
        ...(input.overflowAllocations ?? []),
      ];

      for (let idx = 0; idx < requestedAllocations.length; idx += 1) {
        const reqAlloc = requestedAllocations[idx];
        const { data: allocRow, error: allocGiftErr } = await supabase
          .from('gifts')
          .select('*')
          .eq('id', reqAlloc.giftId)
          .eq('is_active', true)
          .maybeSingle();

        if (allocGiftErr) throw new Error(allocGiftErr.message);
        if (!allocRow) {
          throw new ApiError('Uno de los regalos seleccionados ya no está disponible.', 404);
        }
        const allocGift = mapGiftFromDb(allocRow);
        if (allocGift.category !== 'communal') {
          throw new ApiError(
            'El sobrante solo puede redirigirse a otro regalo comunitario.',
            400,
          );
        }

        const { data: contribRows, error: contribSumErr } = await supabase
          .from('gift_contributions')
          .select('amount')
          .eq('gift_id', allocGift.id);

        if (contribSumErr) throw new Error(contribSumErr.message);
        const liveCollected = (contribRows || []).reduce(
          (sum, row) => sum + Math.max(0, Number(row.amount) || 0),
          0,
        );
        const liveRemaining = Math.max(0, allocGift.targetAmount - liveCollected);

        if (liveRemaining <= 0) {
          throw new ApiError(
            idx === 0
              ? 'Este regalo ya completó el 100% de su meta con mucho cariño. Por favor elige otro regalo disponible.'
              : `El regalo "${allocGift.title}" ya completó el 100% de su meta. Elige otro regalo para tu sobrante.`,
            409,
          );
        }
        if (reqAlloc.amount > liveRemaining) {
          throw new ApiError(
            `A "${allocGift.title}" solo le faltan ${formatCop(liveRemaining)} para completarse al 100%. Ajusta el monto o redirige el sobrante a otro regalo.`,
            409,
          );
        }

        allocations.push({
          giftId: allocGift.id,
          giftTitle: allocGift.title,
          amount: reqAlloc.amount,
        });
      }
    }
    giftTitle = targetGift.title;
  }

  const { data: rsvpInserted, error: rsvpErr } = await supabase
    .from('rsvps')
    .insert({
      guest_name: input.guestName,
      guest_phone: input.guestPhone,
      attending: effectiveAttending,
      adults_count: effectiveAdults,
      children_count: effectiveChildren,
      companions_notes: input.companionsNotes ?? null,
      group_slug: input.groupSlug ?? null,
      gift_mode: input.giftMode,
      selected_gift_id: targetGift?.id ?? null,
      custom_gift_note: buildCustomGiftNote(),
      dedication_message: input.dedicationMessage ?? null,
      show_dedication_publicly: Boolean(input.dedicationMessage?.trim()),
      public_display_alias: input.publicDisplayAlias ?? null,
    })
    .select('id')
    .single();

  if (rsvpErr) throw new Error(rsvpErr.message);

  if (targetGift && allocations.length > 0) {
    const delivery =
      input.giftMode === 'communal'
        ? input.deliveryMethod || 'nequi_llave'
        : input.deliveryMethod || 'in_person';

    const { error: contribErr } = await supabase.from('gift_contributions').insert(
      allocations.map((alloc) => ({
        gift_id: alloc.giftId,
        rsvp_id: rsvpInserted.id,
        contributor_name: input.guestName,
        contributor_phone: input.guestPhone,
        amount: alloc.amount,
        delivery_method: delivery,
        status: 'pending',
      })),
    );

    if (contribErr) {
      await supabase.from('rsvps').delete().eq('id', rsvpInserted.id);
      throw new Error(contribErr.message);
    }
  }

  return {
    rsvpId: String(rsvpInserted.id),
    giftTitle,
    allocations,
    overflowToEnvelope,
  };
}

// ============================================================================
// Operaciones Privadas del Panel de Papás
// ============================================================================

export async function getAdminDashboard(): Promise<AdminDashboardPayload> {
  const state = await loadDatabaseState();
  const { usingDefaultPassword } = getAdminPasswordConfig();
  return {
    ...state,
    storageMode: isSupabaseConfigured() ? 'supabase' : 'local-json',
    usingDefaultPassword,
  };
}

export async function createGift(input: GiftInput): Promise<GiftRecord> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const created: GiftRecord = {
        id: crypto.randomUUID(),
        title: input.title,
        description: input.description,
        category: input.category,
        targetAmount: input.targetAmount,
        maxUnits: input.category === 'individual' ? Math.max(1, input.maxUnits ?? 1) : 1,
        imageUrl: input.imageUrl,
        referenceUrl: input.referenceUrl ?? null,
        sortOrder: input.sortOrder ?? state.gifts.length + 1,
        isActive: input.isActive ?? true,
        createdAt: new Date().toISOString(),
      };
      state.gifts.push(created);
      await writeLocalState(state);
      return created;
    });
  }

  const supabase = getSupabaseAdmin();
  const effectiveMaxUnits =
    input.category === 'individual' ? Math.max(1, input.maxUnits ?? 1) : 1;
  const insertRow: Record<string, unknown> = {
    title: input.title,
    description: input.description,
    category: input.category,
    target_amount: input.targetAmount,
    image_url: input.imageUrl,
    reference_url: input.referenceUrl ?? null,
    sort_order: input.sortOrder ?? 0,
    is_active: input.isActive ?? true,
  };
  if (effectiveMaxUnits > 1) {
    insertRow.max_units = effectiveMaxUnits;
  }
  const { data, error } = await supabase
    .from('gifts')
    .insert(insertRow)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return mapGiftFromDb(data);
}

export async function updateGift(id: string, patch: GiftPatchInput): Promise<GiftRecord> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.gifts.findIndex((g) => g.id === id);
      if (idx === -1) throw new ApiError('Regalo no encontrado.', 404);
      const current = state.gifts[idx];
      const updated: GiftRecord = {
        ...current,
        title: patch.title ?? current.title,
        description: patch.description ?? current.description,
        category: patch.category ?? current.category,
        targetAmount: patch.targetAmount ?? current.targetAmount,
        maxUnits:
          patch.maxUnits !== undefined
            ? Math.max(1, patch.maxUnits)
            : current.maxUnits ?? 1,
        imageUrl: patch.imageUrl ?? current.imageUrl,
        referenceUrl:
          patch.referenceUrl !== undefined ? patch.referenceUrl : current.referenceUrl,
        sortOrder: patch.sortOrder ?? current.sortOrder,
        isActive: patch.isActive ?? current.isActive,
      };
      state.gifts[idx] = updated;
      await writeLocalState(state);
      return updated;
    });
  }

  const supabase = getSupabaseAdmin();
  const dbPatch: Record<string, unknown> = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
  if (patch.description !== undefined) dbPatch.description = patch.description;
  if (patch.category !== undefined) dbPatch.category = patch.category;
  if (patch.targetAmount !== undefined) dbPatch.target_amount = patch.targetAmount;
  if (patch.maxUnits !== undefined) dbPatch.max_units = Math.max(1, patch.maxUnits);
  if (patch.imageUrl !== undefined) dbPatch.image_url = patch.imageUrl;
  if (patch.referenceUrl !== undefined) dbPatch.reference_url = patch.referenceUrl;
  if (patch.sortOrder !== undefined) dbPatch.sort_order = patch.sortOrder;
  if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;

  const { data, error } = await supabase
    .from('gifts')
    .update(dbPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new ApiError('Regalo no encontrado.', 404);
  return mapGiftFromDb(data);
}

export async function deleteGift(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const exists = state.gifts.some((g) => g.id === id);
      if (!exists) throw new ApiError('Regalo no encontrado.', 404);
      state.gifts = state.gifts.filter((g) => g.id !== id);
      state.contributions = state.contributions.filter((c) => c.giftId !== id);
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('gifts').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateContributionStatus(
  id: string,
  status: ContributionStatus,
): Promise<PrivateContribution> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.contributions.findIndex((c) => c.id === id);
      if (idx === -1) throw new ApiError('Aporte no encontrado.', 404);
      state.contributions[idx] = { ...state.contributions[idx], status };
      await writeLocalState(state);
      return state.contributions[idx];
    });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('gift_contributions')
    .update({ status })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new ApiError('Aporte no encontrado.', 404);
  return mapContributionFromDb(data);
}

export async function deleteContribution(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.contributions = state.contributions.filter((c) => c.id !== id);
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('gift_contributions').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateRsvpModeration(
  id: string,
  patch: { showDedicationPublicly?: boolean; dedicationMessage?: string | null },
): Promise<PrivateRsvp> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.rsvps.findIndex((r) => r.id === id);
      if (idx === -1) throw new ApiError('Confirmación no encontrada.', 404);
      const current = state.rsvps[idx];
      const updated: PrivateRsvp = {
        ...current,
        showDedicationPublicly:
          patch.showDedicationPublicly !== undefined
            ? patch.showDedicationPublicly
            : current.showDedicationPublicly,
        dedicationMessage:
          patch.dedicationMessage !== undefined
            ? patch.dedicationMessage
            : current.dedicationMessage,
      };
      state.rsvps[idx] = updated;
      await writeLocalState(state);
      return updated;
    });
  }

  const supabase = getSupabaseAdmin();
  const dbPatch: Record<string, unknown> = {};
  if (patch.showDedicationPublicly !== undefined) {
    dbPatch.show_dedication_publicly = patch.showDedicationPublicly;
  }
  if (patch.dedicationMessage !== undefined) {
    dbPatch.dedication_message = patch.dedicationMessage;
  }

  const { data, error } = await supabase
    .from('rsvps')
    .update(dbPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new ApiError('Confirmación no encontrada.', 404);
  return mapRsvpFromDb(data);
}

export async function deleteRsvp(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.rsvps = state.rsvps.filter((r) => r.id !== id);
      state.contributions = state.contributions.filter((c) => c.rsvpId !== id);
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('rsvps').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateEventSettings(patch: SettingsPatchInput): Promise<EventSettings> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.settings = {
        ...state.settings,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await writeLocalState(state);
      return state.settings;
    });
  }

  const supabase = getSupabaseAdmin();
  const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.babyName !== undefined) dbPatch.baby_name = patch.babyName;
  if (patch.parentsNames !== undefined) dbPatch.parents_names = patch.parentsNames;
  if (patch.invitationPhrase !== undefined) dbPatch.invitation_phrase = patch.invitationPhrase;
  if (patch.eventDate !== undefined) dbPatch.event_date = patch.eventDate;
  if (patch.eventTimeLabel !== undefined) dbPatch.event_time_label = patch.eventTimeLabel;
  if (patch.locationName !== undefined) dbPatch.location_name = patch.locationName;
  if (patch.locationAddress !== undefined) dbPatch.location_address = patch.locationAddress;
  if (patch.mapsUrl !== undefined) dbPatch.maps_url = patch.mapsUrl;
  if (patch.nequiNumber !== undefined) dbPatch.nequi_number = patch.nequiNumber;
  if (patch.nequiQrUrl !== undefined) dbPatch.nequi_qr_url = patch.nequiQrUrl;
  if (patch.llaveBreB !== undefined) dbPatch.llave_bre_b = patch.llaveBreB;
  if (patch.whatsappContact !== undefined) dbPatch.whatsapp_contact = patch.whatsappContact;
  if (patch.communalShortfallNote !== undefined) {
    dbPatch.communal_shortfall_note = patch.communalShortfallNote;
  }

  const { data, error } = await supabase
    .from('event_settings')
    .update(dbPatch)
    .eq('id', 'default')
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return mapSettingsFromDb(data);
}

export async function createGroup(input: GroupInput): Promise<InvitationGroup> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      if (state.groups.some((g) => g.slug === input.slug)) {
        throw new ApiError('Ya existe un grupo con ese identificador (slug).', 409);
      }
      const created: InvitationGroup = {
        id: crypto.randomUUID(),
        slug: input.slug,
        groupName: input.groupName,
        customMessage: input.customMessage,
        reservedSeats: input.reservedSeats ?? 2,
        createdAt: new Date().toISOString(),
      };
      state.groups.unshift(created);
      await writeLocalState(state);
      return created;
    });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('invitation_groups')
    .insert({
      slug: input.slug,
      group_name: input.groupName,
      custom_message: input.customMessage,
      reserved_seats: input.reservedSeats ?? 2,
    })
    .select('*')
    .single();
  if (error) {
    if (error.code === '23505') {
      throw new ApiError('Ya existe un grupo con ese identificador (slug).', 409);
    }
    throw new Error(error.message);
  }
  return mapGroupFromDb(data);
}

export async function deleteGroup(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.groups = state.groups.filter((g) => g.id !== id);
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('invitation_groups').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
