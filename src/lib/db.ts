import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  createGuestRsvpToken,
  getAdminPasswordConfig,
  parseGuestRsvpTokenId,
  verifyGuestRsvpToken,
} from './auth';
import {
  findServerGroupConflicts,
  findServerPhoneDuplicate,
  guestNameVerifiesMatch,
  isSeatBearingAttendance,
  namesLikelyMatch,
  normalizePersonName,
  normalizePhoneDigits,
  parseStoredCustomGiftNote,
  type ServerPhoneDuplicateResult,
} from './family-dedup';
import { formatCop } from './format';
import { sanitizeBootstrapForPublic } from './sanitize';
import type {
  AdminDashboardPayload,
  CommunalAllocationResult,
  ContributionStatus,
  DatabaseState,
  DeliveryMethod,
  EventSettings,
  FamilySide,
  GiftCategory,
  GiftMode,
  GiftRecord,
  GroupMember,
  GroupPoolPledgeRecord,
  GroupPoolRecord,
  GuestEditableContribution,
  GuestEditableRsvp,
  InvitationGroup,
  InviteeRecord,
  InviteStatus,
  PrivateContribution,
  PrivateRsvp,
  PublicBootstrapPayload,
  PublicGroupPool,
  RsvpLookupResult,
  SuperGroup,
} from './types';
import {
  normalizePhone,
  type AdminGroupPoolPatchInput,
  type AdminRsvpPatchInput,
  type GiftInput,
  type GiftPatchInput,
  type GroupInput,
  type GroupMemberInput,
  type GroupPatchInput,
  type GroupPoolActionInput,
  type InviteeBulkImportInput,
  type InviteeInput,
  type InviteePatchInput,
  type RsvpDuplicateCheckInput,
  type RsvpLookupInput,
  type RsvpSelfUpdateInput,
  type RsvpSubmissionInput,
  type SettingsPatchInput,
  type SuperGroupInput,
  type SuperGroupPatchInput,
} from './validators';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, unknown>;
  constructor(
    message: string,
    status = 400,
    code?: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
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

function getAppearanceOverridePath(): string {
  if (process.env.BABY_SHOWER_DATA_FILE?.trim()) {
    return `${process.env.BABY_SHOWER_DATA_FILE.trim()}.appearance.json`;
  }
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), 'baby-shower-appearance-override.json');
  }
  return path.join(process.cwd(), '.data', 'appearance-override.json');
}

interface AppearanceOverride {
  themeVariant?: 'boy' | 'girl';
  balloonStyle?: 'watercolor_bubble' | 'foil_3d';
  fontPreset?: 'fredoka' | 'baloo2';
  giftGratitudeNote?: string;
}

let memoryAppearanceOverride: AppearanceOverride = {};

async function readAppearanceOverride(): Promise<AppearanceOverride> {
  try {
    const raw = await fs.readFile(getAppearanceOverridePath(), 'utf8');
    const clean = raw.replace(/^\uFEFF/, '');
    const parsed = JSON.parse(clean) as AppearanceOverride;
    memoryAppearanceOverride = parsed;
    return parsed;
  } catch {
    return memoryAppearanceOverride;
  }
}

async function writeAppearanceOverride(
  patch: AppearanceOverride,
): Promise<AppearanceOverride> {
  const current = await readAppearanceOverride();
  const next: AppearanceOverride = { ...current };
  if (patch.themeVariant !== undefined) next.themeVariant = patch.themeVariant;
  if (patch.balloonStyle !== undefined) next.balloonStyle = patch.balloonStyle;
  if (patch.fontPreset !== undefined) next.fontPreset = patch.fontPreset;
  if (patch.giftGratitudeNote !== undefined) {
    next.giftGratitudeNote = patch.giftGratitudeNote;
  }
  memoryAppearanceOverride = next;
  const target = getAppearanceOverridePath();
  try {
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // Mantener respaldo en memoria si el filesystem es de solo lectura
  }
  return next;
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
      themeVariant: 'boy',
      balloonStyle: 'watercolor_bubble',
      fontPreset: 'fredoka',
      giftGratitudeNote:
        'Tu presencia y tu cariño son el regalo más grande para nuestro bebé. Si deseas sumar un granito de arena —sea cual sea el monto o detalle— lo recibimos con el corazón agradecido; cada gesto es una enorme bendición para nuestra familia.',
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
        isOpenGroup: false,
        maxSeatsPerRsvp: 2,
        showGroupAttendees: true,
        showGroupGiftActivity: false,
        createdAt: now,
      },
      {
        id: '22222222-2222-4222-8222-222222222202',
        slug: 'familia-ramirez',
        groupName: 'Familia Ramírez Benítez',
        customMessage:
          'Nos haría inmensamente felices celebrar junto a ustedes la llegada de nuestro pequeño milagro.',
        reservedSeats: 4,
        isOpenGroup: false,
        maxSeatsPerRsvp: 2,
        showGroupAttendees: true,
        showGroupGiftActivity: false,
        createdAt: now,
      },
      {
        id: '22222222-2222-4222-8222-222222222203',
        slug: 'amigos-cercanos',
        groupName: 'Queridos Amigos',
        customMessage:
          'Queremos celebrar con ustedes este momento tan especial mientras esperamos a Gabriel Eduardo.',
        reservedSeats: 2,
        isOpenGroup: true,
        maxSeatsPerRsvp: 2,
        showGroupAttendees: false,
        showGroupGiftActivity: false,
        createdAt: now,
      },
    ],
    gifts: [
      {
        id: '11111111-1111-4111-8111-111111111101',
        title: 'Moisés + Portabebé (Travel System)',
        description:
          'Coche travel system con moisés convertible y portabebé incluido, pañalera, cubrepíes, forro de lluvia, amortiguación y toldillo (ref. Infantiles Goggy).',
        category: 'communal',
        targetAmount: 890000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-stroller.png',
        referenceUrl: 'https://wa.me/c/573138240401',
        sortOrder: 1,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111102',
        title: 'Colecho / Corral Colecho',
        description:
          'Corral colecho de dos niveles con cambiador, toldillo y lateral abatible para acompañar sus noches desde los primeros meses hasta los 2.5 años (ref. Infantiles Goggy).',
        category: 'communal',
        targetAmount: 600000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-crib.png',
        referenceUrl: 'https://wa.me/c/573138240401',
        sortOrder: 2,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111103',
        title: 'Silla para Carro Evolutiva',
        description:
          'Silla ergonómica certificada con arnés de 5 puntos y protección lateral para viajar siempre seguro junto a mamá y papá (ref. Infantiles Goggy).',
        category: 'communal',
        targetAmount: 550000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-carseat.png',
        referenceUrl: 'https://wa.me/c/573138240401',
        sortOrder: 3,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111107',
        title: 'Extractor de Leche Eléctrico Doble / Manos Libres',
        description:
          'Extractor eléctrico silencioso y doble para acompañar la lactancia y facilitar el banco de leche en casa o al volver al trabajo.',
        category: 'communal',
        targetAmount: 550000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-breast-pump.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/extractor-leche-electrico-doble',
        sortOrder: 4,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111118',
        title: 'Silla de Comer Evolutiva (6m a 3 años)',
        description:
          'Silla alta evolutiva con bandeja extraíble, arnés de seguridad y cojín lavable para su alimentación complementaria hasta los 3 años.',
        category: 'communal',
        targetAmount: 380000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-highchair.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/silla-de-comer-evolutiva-bebe',
        sortOrder: 5,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111109',
        title: 'Monitor de Bebé con Cámara 5" (Sin Wi-Fi)',
        description:
          'Monitor privado con visión nocturna, audio bidireccional y sensor de temperatura para cuidar cada siesta hasta sus primeros años.',
        category: 'communal',
        targetAmount: 420000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-baby-monitor.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/monitor-bebe-camara-sin-wifi',
        sortOrder: 6,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111108',
        title: 'Esterilizador y Secador Eléctrico de Teteros',
        description:
          'Esterilizador a vapor que desinfecta y seca automáticamente teteros, chupos y piezas del extractor durante toda su etapa de lactancia.',
        category: 'communal',
        targetAmount: 420000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-sterilizer.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/esterilizador-secador-teteros',
        sortOrder: 7,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111115',
        title: 'Pañales Etapa 3 (6–9.5 kg / ~4–9 meses)',
        description:
          'Pañales hipoalergénicos Etapa 3 (6 a 9.5 kg) — pedimos desde etapa 3 en adelante para evitar desperdicio en recién nacido.',
        category: 'individual',
        targetAmount: 80000,
        maxUnits: 5,
        imageUrl: '/illustrations/gift-diapers.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/panales-etapa-3-huggies-o-pequenin',
        sortOrder: 8,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111119',
        title: 'Pañales Etapa 4 (9–12.5 kg / ~9–18 meses)',
        description:
          'Pañales Etapa 4 (9 a 12.5 kg) — la etapa que más tiempo usa el bebé; cada pack ahorro ayuda muchísimo durante su primer año y medio.',
        category: 'individual',
        targetAmount: 85000,
        maxUnits: 6,
        imageUrl: '/illustrations/gift-diapers.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/panales-etapa-4-huggies-o-pequenin',
        sortOrder: 9,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111120',
        title: 'Pañales Etapa 5 (12–15 kg / ~15–24m+)',
        description:
          'Pañales Etapa 5 (12 a 15 kg) — ideales para cuando empiece a caminar y dormir toda la noche sin filtraciones.',
        category: 'individual',
        targetAmount: 90000,
        maxUnits: 4,
        imageUrl: '/illustrations/gift-diapers.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/panales-etapa-5-huggies-o-pequenin',
        sortOrder: 10,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111116',
        title: 'Pañitos Húmedos Piel Sensible (Pack Ahorro)',
        description:
          'Toallitas sin alcohol ni fragancia a base de agua pura para cuidar su piel delicada hasta los 3 años.',
        category: 'individual',
        targetAmount: 55000,
        maxUnits: 6,
        imageUrl: '/illustrations/gift-wipes.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/panitos-humedos-agua-pura-bebe',
        sortOrder: 11,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111121',
        title: 'Kit Crema Antipañalitis + Aseo Diario Piel Sensible',
        description:
          'Combo práctico de crema protectora antipañalitis, jabón líquido sin lágrimas y crema hidratante suave sin fragancias fuertes.',
        category: 'individual',
        targetAmount: 85000,
        maxUnits: 3,
        imageUrl: '/illustrations/gift-skincare.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/crema-antipanalitis-shampoo-bebe',
        sortOrder: 12,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111117',
        title: 'Bolsas de Almacenamiento de Leche Materna',
        description:
          'Bolsitas pre-esterilizadas con doble cierre hermético libres de BPA para conservar su banco de leche.',
        category: 'individual',
        targetAmount: 65000,
        maxUnits: 4,
        imageUrl: '/illustrations/gift-milk-bags.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/bolsas-almacenamiento-leche-materna',
        sortOrder: 13,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111122',
        title: 'Ropita y Pijamas de Algodón Talla 3–6 meses',
        description:
          'Bodies y pijamas enterizas de algodón suave con cremallera en talla 3–6 meses (preferimos tallas desde 3m+ para que las aproveche más tiempo).',
        category: 'individual',
        targetAmount: 100000,
        maxUnits: 3,
        imageUrl: '/illustrations/gift-clothes-3m.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/ropa-bebe-algodon-3-a-6-meses',
        sortOrder: 14,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111123',
        title: 'Conjuntos Cómodos Talla 6–12 meses',
        description:
          'Conjuntos térmicos o de algodón transpirable talla 6–12 meses, ideales para su etapa de sentarse y explorar sin quedarse pequeños rápido.',
        category: 'individual',
        targetAmount: 115000,
        maxUnits: 4,
        imageUrl: '/illustrations/gift-clothes-3m.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/ropa-bebe-algodon-6-a-12-meses',
        sortOrder: 15,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111124',
        title: 'Conjuntos y Pijamas Talla 12–18 meses',
        description:
          'Ropa cómoda talla 12–18 meses en algodón suave para acompañar su gateo y primeros pasos con total libertad.',
        category: 'individual',
        targetAmount: 120000,
        maxUnits: 3,
        imageUrl: '/illustrations/gift-clothes-12m.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/ropa-bebe-algodon-12-a-18-meses',
        sortOrder: 16,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111111',
        title: 'Set de Teteros Anticólicos Evolutivos (5 oz y 9 oz)',
        description:
          'Set de teteros anticólicos de capacidad media y grande (5 a 9 oz con tetinas flujo 3m+) para acompañar toda su etapa de alimentación.',
        category: 'individual',
        targetAmount: 190000,
        maxUnits: 1,
        imageUrl: '/illustrations/deco-pacifier.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/set-teteros-anticolicos-avent-o-dr-browns',
        sortOrder: 17,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111125',
        title: 'Kit de Alimentación Complementaria BLW (Silicona)',
        description:
          'Plato con ventosa en silicona grado alimenticio, bowl, babero recogemigas, vaso con pitillo y cucharitas suaves desde los 6 meses hasta los 3 años.',
        category: 'individual',
        targetAmount: 120000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-highchair.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/set-alimentacion-complementaria-silicona-blw',
        sortOrder: 18,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111126',
        title: 'Cojín de Lactancia y Soporte (3 en 1)',
        description:
          'Cojín ergonómico multiusos que apoya la lactancia, el tiempo boca abajo (tummy time) y los primeros intentos para sentarse.',
        category: 'individual',
        targetAmount: 130000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-nursing-pillow.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/cojin-de-lactancia-ergonomico',
        sortOrder: 19,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111127',
        title: 'Termo de Comida + Dispensador de Leche en Polvo',
        description:
          'Termo térmico en acero inoxidable para agua o papillas junto con dosificador por niveles para paseos y citas médicas hasta los 3 años.',
        category: 'individual',
        targetAmount: 100000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-thermos-set.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/termo-papilla-bebe-dispensador-leche',
        sortOrder: 20,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111105',
        title: 'Bañera Plegable Evolutiva con Soporte + Toallón',
        description:
          'Bañera amplia plegable (0 a 24 meses) con hamaca desmontable y toallón grande con capucha que no se queda pequeña a los 4 meses.',
        category: 'individual',
        targetAmount: 180000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-skincare.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/banera-plegable-bebe-con-soporte',
        sortOrder: 21,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111114',
        title: 'Kit de Salud, Botiquín e Higiene (0–3 años)',
        description:
          'Termómetro digital confiable, aspirador nasal suave, lima/cortauñas eléctrico de seguridad y cepillito para usar desde bebé hasta preescolar.',
        category: 'individual',
        targetAmount: 185000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-nursery-kit.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/kit-salud-cuidado-bebe-termometro-aspirador',
        sortOrder: 22,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111106',
        title: 'Juego de Sábanas para Corral/Cuna + Cobija Antialérgica',
        description:
          'Sábanas ajustables en algodón hipoalergénico para corral o cuna estándar con cobija suave térmica para acompañar su descanso por años.',
        category: 'individual',
        targetAmount: 130000,
        maxUnits: 2,
        imageUrl: '/illustrations/gift-crib.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/juego-sabanas-corral-cuna-cobija-bebe',
        sortOrder: 23,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111128',
        title: 'Tapete Plegable de Gateo XPE Antigolpes (200×180 cm)',
        description:
          'Alfombra acolchada impermeable y térmica fácil de limpiar que protege del frío del piso desde tummy time y gateo hasta los 4 años.',
        category: 'individual',
        targetAmount: 160000,
        maxUnits: 1,
        imageUrl: '/illustrations/deco-blocks.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/tapete-plegable-gateo-xpe-200x180',
        sortOrder: 24,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111112',
        title: 'Gimnasio de Estimulación con Piano (2m–18m)',
        description:
          'Tapete sensorial con arcos de juego, espejo seguro y piano musical desmontable que crece con él desde pataditas hasta jugar sentado.',
        category: 'individual',
        targetAmount: 250000,
        maxUnits: 1,
        imageUrl: '/illustrations/deco-rattle.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/gimnasio-piano-pataditas-bebe',
        sortOrder: 25,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111129',
        title: 'Silla Mecedora / Vibradora Evolutiva (hasta 18 kg)',
        description:
          'Silla descansadora evolutiva con barra de juguetes desmontable que luego se convierte en sillita infantil hasta los 18 kg.',
        category: 'individual',
        targetAmount: 280000,
        maxUnits: 1,
        imageUrl: '/illustrations/baby-cloud.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/silla-mecedora-vibradora-evolutiva-bebe',
        sortOrder: 26,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111130',
        title: 'Humidificador + Máquina de Ruido Blanco',
        description:
          'Humidificador ultrasónico de vapor frío con máquina de ruido blanco para cuidar sus vías respiratorias y favorecer siestas profundas hasta la infancia.',
        category: 'individual',
        targetAmount: 170000,
        maxUnits: 1,
        imageUrl: '/illustrations/gift-baby-monitor.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/humidificador-vapor-frio-ruido-blanco-bebe',
        sortOrder: 27,
        isActive: true,
        createdAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111110',
        title: 'Portabebés Ergonómico / Fular Evolutivo (3m–24m)',
        description:
          'Canguro o portabebés ergonómico transpirable que respeta la postura natural en M de su cadera para paseos ligeros hasta los 2 años.',
        category: 'individual',
        targetAmount: 240000,
        maxUnits: 1,
        imageUrl: '/illustrations/deco-booties.png',
        referenceUrl: 'https://listado.mercadolibre.com.co/portabebes-ergonomico-evolutivo',
        sortOrder: 28,
        isActive: true,
        createdAt: now,
      },
    ],
    superGroups: [],
    rsvps: [],
    contributions: [],
    invitees: [],
    groupPools: [],
    groupPoolPledges: [],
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

function hydrateLocalState(rawState: Partial<DatabaseState>): DatabaseState {
  const seed = createInitialSeedState();
  return {
    settings: {
      ...seed.settings,
      ...(rawState.settings ?? {}),
      themeVariant: rawState.settings?.themeVariant === 'girl' ? 'girl' : 'boy',
      balloonStyle:
        rawState.settings?.balloonStyle === 'foil_3d' ? 'foil_3d' : 'watercolor_bubble',
      fontPreset: rawState.settings?.fontPreset === 'baloo2' ? 'baloo2' : 'fredoka',
      giftGratitudeNote:
        rawState.settings?.giftGratitudeNote || seed.settings.giftGratitudeNote,
    },
    superGroups: (rawState.superGroups ?? []).map((sg) => ({
      ...sg,
      customMessage: sg.customMessage ?? '',
      shareAttendees: sg.shareAttendees !== false,
      shareGiftActivity: sg.shareGiftActivity !== false,
    })),
    groups: (rawState.groups ?? seed.groups).map((g) => ({
      ...g,
      superGroupId: g.superGroupId ?? null,
      isOpenGroup: Boolean(g.isOpenGroup),
      maxSeatsPerRsvp: Math.max(1, g.maxSeatsPerRsvp ?? 2),
      showGroupAttendees: Boolean(g.showGroupAttendees),
      showGroupGiftActivity: Boolean(g.showGroupGiftActivity),
    })),
    gifts: rawState.gifts ?? seed.gifts,
    rsvps: rawState.rsvps ?? [],
    contributions: rawState.contributions ?? [],
    invitees: rawState.invitees ?? [],
    groupPools: (rawState.groupPools ?? []).map((p) => ({
      ...p,
      superGroupId: p.superGroupId ?? null,
    })),
    groupPoolPledges: rawState.groupPoolPledges ?? [],
  };
}

async function readLocalState(): Promise<DatabaseState> {
  const filePath = getDataFilePath();
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const clean = raw.replace(/^\uFEFF/, '');
    const parsed = JSON.parse(clean) as Partial<DatabaseState>;
    return hydrateLocalState(parsed);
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
    eventId: row.event_id ? String(row.event_id) : undefined,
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
    themeVariant: row.theme_variant === 'girl' ? 'girl' : 'boy',
    balloonStyle: row.balloon_style === 'foil_3d' ? 'foil_3d' : 'watercolor_bubble',
    fontPreset: row.font_preset === 'baloo2' ? 'baloo2' : 'fredoka',
    giftGratitudeNote: row.gift_gratitude_note
      ? String(row.gift_gratitude_note)
      : 'Tu presencia y tu cariño son el regalo más grande para nuestro bebé. Si deseas sumar un granito de arena —sea cual sea el monto o detalle— lo recibimos con el corazón agradecido; cada gesto es una enorme bendición para nuestra familia.',
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function normalizeOptionalFamilySide(raw: unknown): FamilySide | undefined {
  if (raw === 'dad' || raw === 'mom' || raw === 'both' || raw === 'unspecified') {
    return raw;
  }
  return undefined;
}

function normalizeGroupMembers(raw: unknown): GroupMember[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: GroupMember[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim().replace(/\s+/g, ' ') : '';
    if (name.length < 2) continue;
    const rawId = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : crypto.randomUUID();
    const id = seenIds.has(rawId) ? crypto.randomUUID() : rawId;
    seenIds.add(id);
    const role = obj.role === 'child' ? 'child' : 'adult';
    const rawPhone = typeof obj.phone === 'string' ? normalizePhone(obj.phone) : '';
    const phone = /^\+?\d{7,15}$/.test(rawPhone) ? rawPhone : null;
    const familySide = normalizeOptionalFamilySide(obj.familySide);
    const inviteeId =
      typeof obj.inviteeId === 'string' && obj.inviteeId.trim() ? obj.inviteeId.trim() : null;
    result.push({
      id,
      name,
      role,
      ...(phone ? { phone } : {}),
      ...(familySide ? { familySide } : {}),
      ...(inviteeId ? { inviteeId } : {}),
    });
  }
  return result;
}

function normalizeMemberInputs(members: GroupMemberInput[] | undefined): GroupMember[] {
  if (!members || members.length === 0) return [];
  const seenIds = new Set<string>();
  return members.map((m) => {
    const baseId = m.id?.trim() || crypto.randomUUID();
    const id = seenIds.has(baseId) ? crypto.randomUUID() : baseId;
    seenIds.add(id);
    const rawPhone = typeof m.phone === 'string' ? normalizePhone(m.phone) : '';
    const phone = /^\+?\d{7,15}$/.test(rawPhone) ? rawPhone : null;
    const familySide = normalizeOptionalFamilySide(m.familySide);
    const inviteeId = m.inviteeId?.trim() || null;
    return {
      id,
      name: m.name,
      role: m.role === 'child' ? 'child' : 'adult',
      ...(phone ? { phone } : {}),
      ...(familySide ? { familySide } : {}),
      ...(inviteeId ? { inviteeId } : {}),
    };
  });
}

function mergeInviteesIntoMembers(
  baseMembers: GroupMember[],
  selectedInvitees: InviteeRecord[],
): GroupMember[] {
  const next = baseMembers.map((m) => ({ ...m }));
  for (const inv of selectedInvitees) {
    const invDigits = normalizePhoneDigits(inv.phoneNormalized || inv.phone);
    const existingIdx = next.findIndex(
      (m) =>
        m.inviteeId === inv.id ||
        (invDigits.length >= 7 &&
          m.phone &&
          normalizePhoneDigits(m.phone) === invDigits),
    );
    if (existingIdx !== -1) {
      next[existingIdx] = {
        ...next[existingIdx],
        name: next[existingIdx].name || inv.fullName,
        phone: next[existingIdx].phone || inv.phone,
        familySide: next[existingIdx].familySide ?? inv.familySide,
        inviteeId: inv.id,
      };
    } else {
      next.push({
        id: crypto.randomUUID(),
        name: inv.fullName,
        role: 'adult',
        phone: inv.phone,
        familySide: inv.familySide,
        inviteeId: inv.id,
      });
    }
  }
  return next;
}

function syncInviteesIntoGroupMembers(
  group: InvitationGroup,
  addedOrUpdated: InviteeRecord[],
): InvitationGroup {
  let members = (group.members ?? []).map((m) => ({ ...m }));
  for (const inv of addedOrUpdated) {
    const invDigits = normalizePhoneDigits(inv.phoneNormalized || inv.phone);
    let idx = members.findIndex(
      (m) =>
        m.inviteeId === inv.id ||
        (invDigits.length >= 7 &&
          m.phone &&
          normalizePhoneDigits(m.phone) === invDigits),
    );
    if (idx === -1) {
      idx = members.findIndex(
        (m) => !m.inviteeId && !m.phone && namesLikelyMatch(m.name, inv.fullName),
      );
    }
    if (idx !== -1) {
      members[idx] = {
        ...members[idx],
        name: inv.fullName,
        phone: inv.phone,
        familySide: inv.familySide,
        inviteeId: inv.id,
      };
    } else {
      members = [
        ...members,
        {
          id: crypto.randomUUID(),
          name: inv.fullName,
          role: 'adult',
          phone: inv.phone,
          familySide: inv.familySide,
          inviteeId: inv.id,
        },
      ];
    }
  }
  const nextSeats = group.isOpenGroup
    ? group.reservedSeats
    : Math.max(group.reservedSeats, members.length);
  return {
    ...group,
    members,
    reservedSeats: nextSeats,
  };
}

function removeInviteeFromGroupMembers(
  group: InvitationGroup,
  inviteeId: string,
): InvitationGroup | null {
  const prev = group.members ?? [];
  const filtered = prev.filter((m) => m.inviteeId !== inviteeId);
  if (filtered.length === prev.length) return null;
  const nextSeats = group.isOpenGroup
    ? group.reservedSeats
    : filtered.length > 0
      ? filtered.length
      : Math.max(1, group.reservedSeats - 1);
  return {
    ...group,
    members: filtered,
    reservedSeats: nextSeats,
  };
}

function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim());
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    msg.includes('could not find') && msg.includes('column')
  );
}

function isMissingTableOrColumnError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    isMissingColumnError(error) ||
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

function mapSuperGroupFromDb(row: Record<string, unknown>): SuperGroup {
  return {
    id: String(row.id),
    eventId: row.event_id ? String(row.event_id) : undefined,
    slug: String(row.slug),
    name: String(row.name ?? ''),
    customMessage: String(row.custom_message ?? ''),
    shareAttendees: row.share_attendees !== false,
    shareGiftActivity: row.share_gift_activity !== false,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapGroupFromDb(row: Record<string, unknown>): InvitationGroup {
  return {
    id: String(row.id),
    eventId: row.event_id ? String(row.event_id) : undefined,
    superGroupId: row.super_group_id ? String(row.super_group_id) : null,
    slug: String(row.slug),
    groupName: String(row.group_name),
    customMessage: String(row.custom_message),
    reservedSeats: Number(row.reserved_seats ?? 2),
    isOpenGroup: Boolean(row.is_open_group),
    maxSeatsPerRsvp: Math.max(1, Number(row.max_seats_per_rsvp ?? 2)),
    showGroupAttendees: Boolean(row.show_group_attendees),
    showGroupGiftActivity: Boolean(row.show_group_gift_activity),
    members: normalizeGroupMembers(row.members),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapInviteeFromDb(row: Record<string, unknown>): InviteeRecord {
  const familySide: FamilySide =
    row.family_side === 'dad' ||
    row.family_side === 'mom' ||
    row.family_side === 'both'
      ? row.family_side
      : 'unspecified';
  const inviteStatus: InviteStatus =
    row.invite_status === 'tested' || row.invite_status === 'sent'
      ? row.invite_status
      : 'draft';

  return {
    id: String(row.id),
    eventId: row.event_id ? String(row.event_id) : undefined,
    fullName: String(row.full_name ?? ''),
    phone: String(row.phone ?? ''),
    phoneNormalized: String(row.phone_normalized ?? normalizePhoneDigits(String(row.phone ?? ''))),
    familySide,
    groupId: row.group_id ? String(row.group_id) : null,
    assignedSeats:
      row.assigned_seats === null || row.assigned_seats === undefined
        ? null
        : Number(row.assigned_seats),
    inviteStatus,
    lastSentAt: row.last_sent_at ? String(row.last_sent_at) : null,
    dismissedDuplicateOf: row.dismissed_duplicate_of
      ? String(row.dismissed_duplicate_of)
      : null,
    notes: row.notes ? String(row.notes) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapGroupPoolFromDb(row: Record<string, unknown>): GroupPoolRecord {
  return {
    id: String(row.id),
    eventId: row.event_id ? String(row.event_id) : undefined,
    superGroupId: row.super_group_id ? String(row.super_group_id) : null,
    groupSlug: String(row.group_slug ?? ''),
    giftId: row.gift_id ? String(row.gift_id) : null,
    title: String(row.title ?? ''),
    targetAmount:
      row.target_amount === null || row.target_amount === undefined
        ? null
        : Number(row.target_amount),
    note: row.note ? String(row.note) : null,
    isActive: row.is_active !== false,
    createdByName: String(row.created_by_name ?? 'Organizador'),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapGroupPoolPledgeFromDb(row: Record<string, unknown>): GroupPoolPledgeRecord {
  return {
    id: String(row.id),
    poolId: String(row.pool_id),
    rsvpId: row.rsvp_id ? String(row.rsvp_id) : null,
    memberName: String(row.member_name ?? ''),
    memberPhone: String(row.member_phone ?? ''),
    amount: Math.max(0, Number(row.amount ?? 0)),
    deliveryMethod: (row.delivery_method as GroupPoolPledgeRecord['deliveryMethod']) || 'nequi_llave',
    status: row.status === 'confirmed' ? 'confirmed' : 'pending',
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
  const attending = Boolean(row.attending);
  const adultsCount = Number(row.adults_count ?? 1);
  const childrenCount = Number(row.children_count ?? 0);
  const alreadyRegisteredByFamily =
    Boolean(row.already_registered_by_family) ||
    (attending && adultsCount === 0 && childrenCount === 0);

  return {
    id: String(row.id),
    guestName: String(row.guest_name),
    guestPhone: String(row.guest_phone),
    attending,
    alreadyRegisteredByFamily,
    confirmedMemberIds: normalizeStringArray(row.confirmed_member_ids),
    adultsCount,
    childrenCount,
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
  const [
    settingsRes,
    superGroupsRes,
    groupsRes,
    giftsRes,
    rsvpsRes,
    contribRes,
    inviteesRes,
    poolsRes,
    pledgesRes,
  ] = await Promise.all([
    supabase.from('event_settings').select('*').eq('id', 'default').maybeSingle(),
    supabase.from('super_groups').select('*').order('created_at', { ascending: false }),
    supabase.from('invitation_groups').select('*').order('created_at', { ascending: false }),
    supabase.from('gifts').select('*').order('sort_order', { ascending: true }),
    supabase.from('rsvps').select('*').order('created_at', { ascending: false }),
    supabase.from('gift_contributions').select('*').order('created_at', { ascending: false }),
    supabase.from('invitees').select('*').order('created_at', { ascending: false }),
    supabase.from('group_pools').select('*').order('created_at', { ascending: false }),
    supabase.from('group_pool_pledges').select('*').order('created_at', { ascending: true }),
  ]);

  if (settingsRes.error) throw new Error(settingsRes.error.message);
  if (groupsRes.error) throw new Error(groupsRes.error.message);
  if (giftsRes.error) throw new Error(giftsRes.error.message);
  if (rsvpsRes.error) throw new Error(rsvpsRes.error.message);
  if (contribRes.error) throw new Error(contribRes.error.message);

  if (superGroupsRes.error && !isMissingTableOrColumnError(superGroupsRes.error)) {
    throw new Error(superGroupsRes.error.message);
  }
  if (inviteesRes.error && !isMissingTableOrColumnError(inviteesRes.error)) {
    throw new Error(inviteesRes.error.message);
  }
  if (poolsRes.error && !isMissingTableOrColumnError(poolsRes.error)) {
    throw new Error(poolsRes.error.message);
  }
  if (pledgesRes.error && !isMissingTableOrColumnError(pledgesRes.error)) {
    throw new Error(pledgesRes.error.message);
  }

  const fallbackSeed = createInitialSeedState();
  let mappedSettings = settingsRes.data
    ? mapSettingsFromDb(settingsRes.data)
    : fallbackSeed.settings;

  const hasMigration006Columns = Boolean(
    settingsRes.data && 'theme_variant' in settingsRes.data,
  );
  if (!hasMigration006Columns) {
    const override = await readAppearanceOverride();
    mappedSettings = {
      ...mappedSettings,
      themeVariant: override.themeVariant ?? mappedSettings.themeVariant,
      balloonStyle: override.balloonStyle ?? mappedSettings.balloonStyle,
      fontPreset: override.fontPreset ?? mappedSettings.fontPreset,
      giftGratitudeNote: override.giftGratitudeNote ?? mappedSettings.giftGratitudeNote,
    };
  }

  return {
    settings: mappedSettings,
    superGroups: superGroupsRes.data ? superGroupsRes.data.map(mapSuperGroupFromDb) : [],
    groups: (groupsRes.data || []).map(mapGroupFromDb),
    gifts: (giftsRes.data || []).map(mapGiftFromDb),
    rsvps: (rsvpsRes.data || []).map(mapRsvpFromDb),
    contributions: (contribRes.data || []).map(mapContributionFromDb),
    invitees: inviteesRes.data ? inviteesRes.data.map(mapInviteeFromDb) : [],
    groupPools: poolsRes.data ? poolsRes.data.map(mapGroupPoolFromDb) : [],
    groupPoolPledges: pledgesRes.data ? pledgesRes.data.map(mapGroupPoolPledgeFromDb) : [],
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
  const matchedSuperGroup =
    normalizedSlug && !matchedGroup
      ? (state.superGroups ?? []).find((sg) => sg.slug.toLowerCase() === normalizedSlug) ?? null
      : null;

  return sanitizeBootstrapForPublic(state, matchedGroup, matchedSuperGroup);
}

function resolveGroupMemberAllocation(
  group: InvitationGroup | undefined,
  input: RsvpSubmissionInput,
): {
  effectiveAttending: boolean;
  effectiveAdults: number;
  effectiveChildren: number;
  effectiveCompanionsNotes: string | null;
  effectiveMemberIds: string[];
} {
  const effectiveAttending = input.alreadyRegisteredByFamily ? true : input.attending;
  if (!effectiveAttending || input.alreadyRegisteredByFamily) {
    return {
      effectiveAttending,
      effectiveAdults: 0,
      effectiveChildren: 0,
      effectiveCompanionsNotes: input.alreadyRegisteredByFamily
        ? 'Cupo ya contado por un familiar del grupo'
        : input.companionsNotes ?? null,
      effectiveMemberIds: [],
    };
  }

  const groupMembers = group?.members ?? [];
  const requestedIds = Array.from(new Set(input.selectedMemberIds ?? []));

  if (groupMembers.length > 0 && requestedIds.length > 0) {
    const memberMap = new Map(groupMembers.map((m) => [m.id, m]));
    const matchedMembers: GroupMember[] = [];
    for (const memberId of requestedIds) {
      const found = memberMap.get(memberId);
      if (!found) {
        throw new ApiError(
          'Uno de los integrantes seleccionados ya no pertenece al grupo. Recarga la página e intenta de nuevo.',
          400,
        );
      }
      matchedMembers.push(found);
    }

    const effectiveAdults = matchedMembers.filter((m) => m.role === 'adult').length;
    const effectiveChildren = matchedMembers.filter((m) => m.role === 'child').length;

    let effectiveCompanionsNotes = input.companionsNotes?.trim() || null;
    if (!effectiveCompanionsNotes) {
      const normalizedGuest = normalizePersonName(input.guestName);
      const companionLabels = matchedMembers
        .filter((m) => normalizePersonName(m.name) !== normalizedGuest)
        .map((m) => m.name);
      effectiveCompanionsNotes = companionLabels.length > 0 ? companionLabels.join(', ') : null;
    }

    return {
      effectiveAttending,
      effectiveAdults,
      effectiveChildren,
      effectiveCompanionsNotes,
      effectiveMemberIds: matchedMembers.map((m) => m.id),
    };
  }

  return {
    effectiveAttending,
    effectiveAdults: input.adultsCount,
    effectiveChildren: input.childrenCount,
    effectiveCompanionsNotes: input.companionsNotes ?? null,
    effectiveMemberIds: [],
  };
}

export async function checkRsvpPhoneDuplicate(
  input: RsvpDuplicateCheckInput,
): Promise<ServerPhoneDuplicateResult> {
  const normalizedSlug = input.groupSlug?.trim().toLowerCase() || '';

  if (!isSupabaseConfigured()) {
    const state = await readLocalState();
    const matchedGroup = normalizedSlug
      ? state.groups.find((g) => g.slug.toLowerCase() === normalizedSlug)
      : undefined;
    return findServerPhoneDuplicate({
      guestPhone: input.guestPhone,
      group: matchedGroup,
      allRsvps: state.rsvps,
      allGroups: state.groups,
    });
  }

  const supabase = getSupabaseAdmin();
  const [groupsRes, rsvpsRes] = await Promise.all([
    supabase.from('invitation_groups').select('*'),
    supabase
      .from('rsvps')
      .select('*')
      .eq('attending', true)
      .eq('already_registered_by_family', false)
      .order('created_at', { ascending: false }),
  ]);

  if (groupsRes.error) throw new Error(groupsRes.error.message);
  if (rsvpsRes.error) throw new Error(rsvpsRes.error.message);

  const allGroups = (groupsRes.data || []).map(mapGroupFromDb);
  const allRsvps = (rsvpsRes.data || []).map(mapRsvpFromDb);
  const matchedGroup = normalizedSlug
    ? allGroups.find((g) => g.slug.toLowerCase() === normalizedSlug)
    : undefined;

  return findServerPhoneDuplicate({
    guestPhone: input.guestPhone,
    group: matchedGroup,
    allRsvps,
    allGroups,
  });
}

export async function createRsvpWithGift(input: RsvpSubmissionInput): Promise<{
  rsvpId: string;
  guestToken: string;
  giftTitle: string | null;
  allocations: CommunalAllocationResult[];
  overflowToEnvelope: number;
}> {
  const guestPhoneDigits = normalizePhoneDigits(input.guestPhone);
  const isMultiGiftMode = (input.giftSelections?.length ?? 0) > 0;
  const overflowToEnvelope =
    input.giftMode === 'communal' || isMultiGiftMode ? input.overflowToEnvelope ?? 0 : 0;

  const requestedMultiItems: Array<{
    giftId: string;
    category: GiftCategory;
    amount: number;
    quantity: number;
    deliveryMethod: DeliveryMethod;
  }> = isMultiGiftMode
    ? [
        ...(input.giftSelections ?? []).map((item) => ({
          giftId: item.giftId,
          category: item.category,
          amount: Math.max(0, item.amount ?? 0),
          quantity: Math.max(1, item.quantity ?? 1),
          deliveryMethod: (item.deliveryMethod ||
            (item.category === 'communal' ? 'nequi_llave' : 'in_person')) as DeliveryMethod,
        })),
        ...(input.overflowAllocations ?? []).map((alloc) => ({
          giftId: alloc.giftId,
          category: 'communal' as GiftCategory,
          amount: Math.max(0, alloc.amount),
          quantity: 1,
          deliveryMethod: (input.deliveryMethod || 'nequi_llave') as DeliveryMethod,
        })),
      ]
    : [];

  const hasMultiCommunal = requestedMultiItems.some((item) => item.category === 'communal');
  const hasMultiIndividual = requestedMultiItems.some((item) => item.category === 'individual');
  const effectiveGiftMode: GiftMode = isMultiGiftMode
    ? hasMultiCommunal
      ? 'communal'
      : hasMultiIndividual
        ? 'individual'
        : input.includeEnvelope
          ? 'envelope'
          : input.customGiftNote?.trim()
            ? 'other'
            : 'none'
    : input.giftMode;

  const buildCustomGiftNote = (): string | null => {
    const parts: string[] = [];
    if (input.customGiftNote?.trim()) {
      parts.push(input.customGiftNote.trim());
    }
    if (input.includeEnvelope && effectiveGiftMode !== 'envelope') {
      parts.push('También participará con Lluvia de Sobres');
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
      const normalizedSlug = input.groupSlug?.trim().toLowerCase() || '';
      const matchedGroup = normalizedSlug
        ? state.groups.find((g) => g.slug.toLowerCase() === normalizedSlug)
        : undefined;

      const {
        effectiveAttending,
        effectiveAdults,
        effectiveChildren,
        effectiveCompanionsNotes,
        effectiveMemberIds,
      } = resolveGroupMemberAllocation(matchedGroup, input);

      const existingGroupRsvps = matchedGroup
        ? state.rsvps.filter(
            (r) => r.groupSlug?.trim().toLowerCase() === normalizedSlug,
          )
        : [];
      const conflict = findServerGroupConflicts({
        guestName: input.guestName,
        guestPhone: input.guestPhone,
        attending: effectiveAttending,
        alreadyRegisteredByFamily: Boolean(input.alreadyRegisteredByFamily),
        adultsCount: effectiveAdults,
        childrenCount: effectiveChildren,
        companionsNotes: effectiveCompanionsNotes,
        selectedMemberIds: effectiveMemberIds,
        confirmDistinctGuests: Boolean(input.confirmDistinctGuests),
        group: matchedGroup,
        existingGroupRsvps,
        allRsvps: state.rsvps,
        allGroups: state.groups,
      });
      if (conflict) {
        throw new ApiError(conflict.message, 409, conflict.code, conflict.details);
      }

      let giftTitle: string | null = null;
      let targetGift: GiftRecord | undefined;
      const allocations: CommunalAllocationResult[] = [];
      const contributionRowsToInsert: Array<{
        giftId: string;
        amount: number;
        deliveryMethod: DeliveryMethod;
      }> = [];

      if (isMultiGiftMode) {
        for (const reqItem of requestedMultiItems) {
          const itemGift = state.gifts.find((g) => g.id === reqItem.giftId && g.isActive);
          if (!itemGift) {
            throw new ApiError('Uno de los regalos seleccionados ya no está disponible.', 404);
          }
          if (itemGift.category !== reqItem.category) {
            throw new ApiError(`El tipo de regalo no coincide para "${itemGift.title}".`, 400);
          }

          if (reqItem.category === 'individual') {
            const maxUnits = Math.max(1, itemGift.maxUnits ?? 1);
            const reservedCount = state.contributions.filter(
              (c) => c.giftId === itemGift.id,
            ).length;
            let expandedUnits = false;

            if (reservedCount + reqItem.quantity > maxUnits) {
              if (input.autoExpandExhaustedIndividual) {
                itemGift.maxUnits = Math.min(50, reservedCount + reqItem.quantity);
                expandedUnits = true;
              } else {
                throw new ApiError(
                  `El regalo "${itemGift.title}" ya completó todos sus cupos disponibles con mucho cariño. Por favor ajústalo en tu canastilla.`,
                  409,
                );
              }
            }

            allocations.push({
              giftId: itemGift.id,
              giftTitle: itemGift.title,
              amount: itemGift.targetAmount,
              category: 'individual',
              quantity: reqItem.quantity,
              deliveryMethod: reqItem.deliveryMethod,
              expandedUnits,
            });

            for (let u = 0; u < reqItem.quantity; u += 1) {
              contributionRowsToInsert.push({
                giftId: itemGift.id,
                amount: itemGift.targetAmount,
                deliveryMethod: reqItem.deliveryMethod,
              });
            }
          } else {
            const liveCollected = state.contributions
              .filter((c) => c.giftId === itemGift.id)
              .reduce((sum, c) => sum + Math.max(0, Number(c.amount) || 0), 0);
            const liveRemaining = Math.max(0, itemGift.targetAmount - liveCollected);

            if (liveRemaining <= 0) {
              throw new ApiError(
                `El regalo "${itemGift.title}" ya completó el 100% de su meta con mucho cariño. Por favor ajústalo en tu canastilla.`,
                409,
              );
            }
            if (reqItem.amount > liveRemaining) {
              throw new ApiError(
                `A "${itemGift.title}" solo le faltan ${formatCop(liveRemaining)} para completarse al 100%. Ajusta el monto en tu canastilla.`,
                409,
              );
            }

            allocations.push({
              giftId: itemGift.id,
              giftTitle: itemGift.title,
              amount: reqItem.amount,
              category: 'communal',
              quantity: 1,
              deliveryMethod: reqItem.deliveryMethod,
              expandedUnits: false,
            });

            contributionRowsToInsert.push({
              giftId: itemGift.id,
              amount: reqItem.amount,
              deliveryMethod: reqItem.deliveryMethod,
            });
          }

          if (!targetGift) {
            targetGift = itemGift;
          }
        }
        giftTitle = allocations.map((a) => a.giftTitle).join(' + ') || null;
      } else if (input.giftMode === 'communal' || input.giftMode === 'individual') {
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
        confirmedMemberIds: effectiveMemberIds,
        adultsCount: effectiveAdults,
        childrenCount: effectiveChildren,
        companionsNotes: effectiveCompanionsNotes,
        groupSlug: matchedGroup ? matchedGroup.slug : input.groupSlug ?? null,
        giftMode: effectiveGiftMode,
        selectedGiftId: targetGift?.id ?? null,
        customGiftNote: buildCustomGiftNote(),
        dedicationMessage: input.dedicationMessage ?? null,
        showDedicationPublicly: Boolean(input.dedicationMessage?.trim()),
        publicDisplayAlias: input.publicDisplayAlias ?? null,
        createdAt: now,
      };

      state.rsvps.unshift(newRsvp);

      if (isMultiGiftMode && contributionRowsToInsert.length > 0) {
        for (let i = contributionRowsToInsert.length - 1; i >= 0; i -= 1) {
          const row = contributionRowsToInsert[i];
          const contribution: PrivateContribution = {
            id: crypto.randomUUID(),
            giftId: row.giftId,
            rsvpId,
            contributorName: input.guestName,
            contributorPhone: input.guestPhone,
            amount: row.amount,
            deliveryMethod: row.deliveryMethod,
            status: 'pending',
            createdAt: now,
          };
          state.contributions.unshift(contribution);
        }
      } else if (targetGift) {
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
      return {
        rsvpId,
        guestToken: createGuestRsvpToken(rsvpId, guestPhoneDigits),
        giftTitle,
        allocations,
        overflowToEnvelope,
      };
    });
  }

  const supabase = getSupabaseAdmin();
  const normalizedSlug = input.groupSlug?.trim().toLowerCase() || '';
  const [groupsRes, rsvpsRes] = await Promise.all([
    supabase.from('invitation_groups').select('*'),
    supabase
      .from('rsvps')
      .select('*')
      .eq('attending', true)
      .eq('already_registered_by_family', false)
      .order('created_at', { ascending: false }),
  ]);

  if (groupsRes.error) throw new Error(groupsRes.error.message);
  if (rsvpsRes.error) throw new Error(rsvpsRes.error.message);

  const allGroups = (groupsRes.data || []).map(mapGroupFromDb);
  const allRsvps = (rsvpsRes.data || []).map(mapRsvpFromDb);
  const matchedGroup = normalizedSlug
    ? allGroups.find((g) => g.slug.toLowerCase() === normalizedSlug)
    : undefined;
  const existingGroupRsvps = matchedGroup
    ? allRsvps.filter((r) => r.groupSlug?.trim().toLowerCase() === normalizedSlug)
    : [];

  const {
    effectiveAttending,
    effectiveAdults,
    effectiveChildren,
    effectiveCompanionsNotes,
    effectiveMemberIds,
  } = resolveGroupMemberAllocation(matchedGroup, input);

  const conflict = findServerGroupConflicts({
    guestName: input.guestName,
    guestPhone: input.guestPhone,
    attending: effectiveAttending,
    alreadyRegisteredByFamily: Boolean(input.alreadyRegisteredByFamily),
    adultsCount: effectiveAdults,
    childrenCount: effectiveChildren,
    companionsNotes: effectiveCompanionsNotes,
    selectedMemberIds: effectiveMemberIds,
    confirmDistinctGuests: Boolean(input.confirmDistinctGuests),
    group: matchedGroup,
    existingGroupRsvps,
    allRsvps,
    allGroups,
  });
  if (conflict) {
    throw new ApiError(conflict.message, 409, conflict.code, conflict.details);
  }

  if (isMultiGiftMode) {
    const { data: multiRpcData, error: multiRpcError } = await supabase.rpc(
      'create_rsvp_multi_gift',
      {
        p_guest_name: input.guestName,
        p_guest_phone: input.guestPhone,
        p_attending: effectiveAttending,
        p_adults_count: effectiveAdults,
        p_children_count: effectiveChildren,
        p_companions_notes: effectiveCompanionsNotes,
        p_group_slug: matchedGroup ? matchedGroup.slug : input.groupSlug ?? null,
        p_gift_mode: effectiveGiftMode,
        p_selected_gift_id: requestedMultiItems[0]?.giftId ?? null,
        p_custom_gift_note: buildCustomGiftNote(),
        p_dedication_message: input.dedicationMessage ?? null,
        p_show_dedication_publicly: Boolean(input.dedicationMessage?.trim()),
        p_public_display_alias: input.publicDisplayAlias ?? null,
        p_gift_items: requestedMultiItems,
        p_already_registered_by_family: Boolean(input.alreadyRegisteredByFamily),
        p_confirmed_member_ids: effectiveMemberIds,
        p_auto_expand_individual_units: Boolean(input.autoExpandExhaustedIndividual),
      },
    );

    if (!multiRpcError && multiRpcData) {
      const parsedRpc = multiRpcData as {
        rsvpId: string;
        giftTitle: string | null;
        allocations?: CommunalAllocationResult[];
      };
      return {
        rsvpId: String(parsedRpc.rsvpId),
        guestToken: createGuestRsvpToken(String(parsedRpc.rsvpId), guestPhoneDigits),
        giftTitle:
          (parsedRpc.allocations ?? []).map((a) => a.giftTitle).join(' + ') ||
          parsedRpc.giftTitle ||
          null,
        allocations: parsedRpc.allocations ?? [],
        overflowToEnvelope,
      };
    }

    if (multiRpcError) {
      const msg = multiRpcError.message || '';
      const isMissingRpc =
        multiRpcError.code === '42883' ||
        multiRpcError.code === 'PGRST202' ||
        msg.toLowerCase().includes('could not find the function');

      if (!isMissingRpc) {
        if (msg.startsWith('CONFLICT_OPEN_GROUP_LIMIT:')) {
          throw new ApiError(
            msg.slice('CONFLICT_OPEN_GROUP_LIMIT:'.length).trim(),
            409,
            'OPEN_GROUP_LIMIT_EXCEEDED',
          );
        }
        if (msg.startsWith('CONFLICT_MEMBERS:')) {
          throw new ApiError(
            msg.slice('CONFLICT_MEMBERS:'.length).trim(),
            409,
            'MEMBERS_ALREADY_CONFIRMED',
          );
        }
        if (msg.startsWith('CONFLICT_GROUP_SEATS:')) {
          throw new ApiError(
            msg.slice('CONFLICT_GROUP_SEATS:'.length).trim(),
            409,
            'GROUP_SEATS_EXCEEDED',
          );
        }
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

    // Respaldo automático si aún no se ha ejecutado la migración 008 en Supabase
    const multiGiftIds = Array.from(new Set(requestedMultiItems.map((i) => i.giftId)));
    const [giftRowsRes, contribRowsRes] = await Promise.all([
      supabase.from('gifts').select('*').in('id', multiGiftIds).eq('is_active', true),
      supabase.from('gift_contributions').select('gift_id, amount').in('gift_id', multiGiftIds),
    ]);
    if (giftRowsRes.error) throw new Error(giftRowsRes.error.message);
    if (contribRowsRes.error) throw new Error(contribRowsRes.error.message);

    const giftById = new Map((giftRowsRes.data || []).map((row) => [String(row.id), mapGiftFromDb(row)]));
    const contribRows = contribRowsRes.data || [];
    const fallbackAllocations: CommunalAllocationResult[] = [];
    const fallbackContribInserts: Array<{
      gift_id: string;
      contributor_name: string;
      contributor_phone: string;
      amount: number;
      delivery_method: DeliveryMethod;
      status: 'pending';
    }> = [];

    for (const reqItem of requestedMultiItems) {
      const itemGift = giftById.get(reqItem.giftId);
      if (!itemGift) {
        throw new ApiError('Uno de los regalos seleccionados ya no está disponible.', 404);
      }
      if (itemGift.category !== reqItem.category) {
        throw new ApiError(`El tipo de regalo no coincide para "${itemGift.title}".`, 400);
      }

      if (reqItem.category === 'individual') {
        const maxUnits = Math.max(1, itemGift.maxUnits ?? 1);
        const reservedCount = contribRows.filter((r) => String(r.gift_id) === itemGift.id).length;
        let expandedUnits = false;

        if (reservedCount + reqItem.quantity > maxUnits) {
          if (input.autoExpandExhaustedIndividual) {
            const nextMax = Math.min(50, reservedCount + reqItem.quantity);
            await supabase.from('gifts').update({ max_units: nextMax }).eq('id', itemGift.id);
            expandedUnits = true;
          } else {
            throw new ApiError(
              `El regalo "${itemGift.title}" ya completó todos sus cupos disponibles con mucho cariño. Por favor ajústalo en tu canastilla.`,
              409,
            );
          }
        }

        fallbackAllocations.push({
          giftId: itemGift.id,
          giftTitle: itemGift.title,
          amount: itemGift.targetAmount,
          category: 'individual',
          quantity: reqItem.quantity,
          deliveryMethod: reqItem.deliveryMethod,
          expandedUnits,
        });

        for (let u = 0; u < reqItem.quantity; u += 1) {
          fallbackContribInserts.push({
            gift_id: itemGift.id,
            contributor_name: input.guestName,
            contributor_phone: input.guestPhone,
            amount: itemGift.targetAmount,
            delivery_method: reqItem.deliveryMethod,
            status: 'pending',
          });
        }
      } else {
        const liveCollected = contribRows
          .filter((r) => String(r.gift_id) === itemGift.id)
          .reduce((sum, row) => sum + Math.max(0, Number(row.amount) || 0), 0);
        const liveRemaining = Math.max(0, itemGift.targetAmount - liveCollected);

        if (liveRemaining <= 0) {
          throw new ApiError(
            `El regalo "${itemGift.title}" ya completó el 100% de su meta con mucho cariño. Por favor ajústalo en tu canastilla.`,
            409,
          );
        }
        if (reqItem.amount > liveRemaining) {
          throw new ApiError(
            `A "${itemGift.title}" solo le faltan ${formatCop(liveRemaining)} para completarse al 100%. Ajusta el monto en tu canastilla.`,
            409,
          );
        }

        fallbackAllocations.push({
          giftId: itemGift.id,
          giftTitle: itemGift.title,
          amount: reqItem.amount,
          category: 'communal',
          quantity: 1,
          deliveryMethod: reqItem.deliveryMethod,
          expandedUnits: false,
        });

        fallbackContribInserts.push({
          gift_id: itemGift.id,
          contributor_name: input.guestName,
          contributor_phone: input.guestPhone,
          amount: reqItem.amount,
          delivery_method: reqItem.deliveryMethod,
          status: 'pending',
        });
      }
    }

    const baseMultiRsvpRow = {
      guest_name: input.guestName,
      guest_phone: input.guestPhone,
      attending: effectiveAttending,
      adults_count: effectiveAdults,
      children_count: effectiveChildren,
      companions_notes: effectiveCompanionsNotes,
      group_slug: matchedGroup ? matchedGroup.slug : input.groupSlug ?? null,
      gift_mode: effectiveGiftMode,
      selected_gift_id: requestedMultiItems[0]?.giftId ?? null,
      custom_gift_note: buildCustomGiftNote(),
      dedication_message: input.dedicationMessage ?? null,
      show_dedication_publicly: Boolean(input.dedicationMessage?.trim()),
      public_display_alias: input.publicDisplayAlias ?? null,
    };

    let { data: rsvpInserted, error: rsvpErr } = await supabase
      .from('rsvps')
      .insert({
        ...baseMultiRsvpRow,
        already_registered_by_family: Boolean(input.alreadyRegisteredByFamily),
        confirmed_member_ids: effectiveMemberIds,
      })
      .select('id')
      .single();

    if (rsvpErr && isMissingColumnError(rsvpErr)) {
      const retry = await supabase.from('rsvps').insert(baseMultiRsvpRow).select('id').single();
      rsvpInserted = retry.data;
      rsvpErr = retry.error;
    }

    if (rsvpErr || !rsvpInserted) {
      throw new Error(rsvpErr?.message || 'No se pudo guardar la confirmación.');
    }

    if (fallbackContribInserts.length > 0) {
      const { error: contribErr } = await supabase.from('gift_contributions').insert(
        fallbackContribInserts.map((row) => ({ ...row, rsvp_id: rsvpInserted.id })),
      );
      if (contribErr) {
        await supabase.from('rsvps').delete().eq('id', rsvpInserted.id);
        throw new Error(contribErr.message);
      }
    }

    return {
      rsvpId: String(rsvpInserted.id),
      guestToken: createGuestRsvpToken(String(rsvpInserted.id), guestPhoneDigits),
      giftTitle: fallbackAllocations.map((a) => a.giftTitle).join(' + ') || null,
      allocations: fallbackAllocations,
      overflowToEnvelope,
    };
  }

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
      p_companions_notes: effectiveCompanionsNotes,
      p_group_slug: matchedGroup ? matchedGroup.slug : input.groupSlug ?? null,
      p_gift_mode: input.giftMode,
      p_selected_gift_id: input.selectedGiftId ?? null,
      p_custom_gift_note: buildCustomGiftNote(),
      p_dedication_message: input.dedicationMessage ?? null,
      p_show_dedication_publicly: Boolean(input.dedicationMessage?.trim()),
      p_public_display_alias: input.publicDisplayAlias ?? null,
      p_delivery_method: input.deliveryMethod ?? null,
      p_allocations: rpcAllocationsPayload,
      p_already_registered_by_family: Boolean(input.alreadyRegisteredByFamily),
      p_confirmed_member_ids: effectiveMemberIds,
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
      guestToken: createGuestRsvpToken(String(parsedRpc.rsvpId), guestPhoneDigits),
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
      if (msg.startsWith('CONFLICT_OPEN_GROUP_LIMIT:')) {
        throw new ApiError(
          msg.slice('CONFLICT_OPEN_GROUP_LIMIT:'.length).trim(),
          409,
          'OPEN_GROUP_LIMIT_EXCEEDED',
        );
      }
      if (msg.startsWith('CONFLICT_MEMBERS:')) {
        throw new ApiError(
          msg.slice('CONFLICT_MEMBERS:'.length).trim(),
          409,
          'MEMBERS_ALREADY_CONFIRMED',
        );
      }
      if (msg.startsWith('CONFLICT_GROUP_SEATS:')) {
        throw new ApiError(
          msg.slice('CONFLICT_GROUP_SEATS:'.length).trim(),
          409,
          'GROUP_SEATS_EXCEEDED',
        );
      }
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

  const baseRsvpRow = {
    guest_name: input.guestName,
    guest_phone: input.guestPhone,
    attending: effectiveAttending,
    adults_count: effectiveAdults,
    children_count: effectiveChildren,
    companions_notes: effectiveCompanionsNotes,
    group_slug: matchedGroup ? matchedGroup.slug : input.groupSlug ?? null,
    gift_mode: input.giftMode,
    selected_gift_id: targetGift?.id ?? null,
    custom_gift_note: buildCustomGiftNote(),
    dedication_message: input.dedicationMessage ?? null,
    show_dedication_publicly: Boolean(input.dedicationMessage?.trim()),
    public_display_alias: input.publicDisplayAlias ?? null,
  };

  let { data: rsvpInserted, error: rsvpErr } = await supabase
    .from('rsvps')
    .insert({
      ...baseRsvpRow,
      already_registered_by_family: Boolean(input.alreadyRegisteredByFamily),
      confirmed_member_ids: effectiveMemberIds,
    })
    .select('id')
    .single();

  if (rsvpErr && isMissingColumnError(rsvpErr)) {
    const retry = await supabase
      .from('rsvps')
      .insert(baseRsvpRow)
      .select('id')
      .single();
    rsvpInserted = retry.data;
    rsvpErr = retry.error;
  }

  if (rsvpErr || !rsvpInserted) {
    throw new Error(rsvpErr?.message || 'No se pudo guardar la confirmación.');
  }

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
    guestToken: createGuestRsvpToken(String(rsvpInserted.id), guestPhoneDigits),
    giftTitle,
    allocations,
    overflowToEnvelope,
  };
}

function buildGuestEditableRsvp(
  rsvp: PrivateRsvp,
  allContributions: PrivateContribution[],
  gifts: GiftRecord[],
  groups: InvitationGroup[],
): GuestEditableRsvp {
  const giftById = new Map(gifts.map((g) => [g.id, g]));
  const rsvpContribs = allContributions.filter((c) => c.rsvpId === rsvp.id);
  const toEditable = (c: PrivateContribution): GuestEditableContribution => {
    const gift = giftById.get(c.giftId);
    return {
      id: c.id,
      giftId: c.giftId,
      giftTitle: gift?.title ?? 'Regalo',
      category: gift?.category ?? 'communal',
      amount: Math.max(0, Number(c.amount) || 0),
      deliveryMethod: c.deliveryMethod,
      status: c.status,
      createdAt: c.createdAt,
    };
  };

  const pendingContributions = rsvpContribs
    .filter((c) => c.status === 'pending')
    .map(toEditable);
  const confirmedContributions = rsvpContribs
    .filter((c) => c.status === 'confirmed')
    .map(toEditable);
  const { cleanNote, includeEnvelope } = parseStoredCustomGiftNote(
    rsvp.customGiftNote,
    rsvp.giftMode,
  );
  const groupName = rsvp.groupSlug
    ? groups.find((g) => g.slug.toLowerCase() === rsvp.groupSlug!.toLowerCase())
        ?.groupName ?? null
    : null;

  return {
    id: rsvp.id,
    guestName: rsvp.guestName,
    attending: rsvp.attending,
    alreadyRegisteredByFamily: Boolean(rsvp.alreadyRegisteredByFamily),
    adultsCount: rsvp.adultsCount,
    childrenCount: rsvp.childrenCount,
    companionsNotes: rsvp.companionsNotes,
    groupSlug: rsvp.groupSlug,
    groupName,
    giftMode: rsvp.giftMode,
    includeEnvelope,
    customGiftNote: cleanNote,
    dedicationMessage: rsvp.dedicationMessage ?? '',
    publicDisplayAlias: rsvp.publicDisplayAlias ?? '',
    pendingContributions,
    confirmedContributions,
    createdAt: rsvp.createdAt,
  };
}

function findConfirmedNominalMemberByPhone(
  phoneDigits: string,
  allRsvps: PrivateRsvp[],
  allGroups: InvitationGroup[],
): { group: InvitationGroup; confirmedBy: PrivateRsvp } | null {
  const seatBearing = allRsvps.filter(isSeatBearingAttendance);
  for (const g of allGroups) {
    if (g.isOpenGroup || !g.members || g.members.length === 0) continue;
    const member = g.members.find(
      (m) =>
        m.phone &&
        normalizePhoneDigits(m.phone).length >= 7 &&
        normalizePhoneDigits(m.phone) === phoneDigits,
    );
    if (!member) continue;
    const gSlugLower = g.slug.trim().toLowerCase();
    const gRsvps = seatBearing.filter(
      (r) => r.groupSlug?.trim().toLowerCase() === gSlugLower,
    );
    const direct = gRsvps.find((r) => (r.confirmedMemberIds ?? []).includes(member.id));
    const legacy =
      direct ??
      gRsvps.find((r) => {
        if ((r.confirmedMemberIds ?? []).length > 0) return false;
        return [r.guestName, ...(r.companionsNotes ?? '').split(/[,;\n]+/)].some((p) =>
          namesLikelyMatch(p, member.name),
        );
      });
    if (legacy) {
      return { group: g, confirmedBy: legacy };
    }
  }
  return null;
}

export async function lookupGuestRsvp(input: RsvpLookupInput): Promise<RsvpLookupResult> {
  const emptyResult: RsvpLookupResult = {
    found: false,
    matchType: null,
    requiresNameVerification: false,
    confirmedByFirstName: null,
  };

  // 1. Verificación por token HMAC guardado en el dispositivo
  if (input.guestToken) {
    const tokenRsvpId = parseGuestRsvpTokenId(input.guestToken);
    if (!tokenRsvpId) return emptyResult;

    if (!isSupabaseConfigured()) {
      const state = await readLocalState();
      const matched = state.rsvps.find((r) => r.id === tokenRsvpId);
      if (!matched) return emptyResult;
      const digits = normalizePhoneDigits(matched.guestPhone);
      if (!verifyGuestRsvpToken(input.guestToken, matched.id, digits)) {
        return emptyResult;
      }
      return {
        found: true,
        matchType: 'own_rsvp',
        requiresNameVerification: false,
        confirmedByFirstName: null,
        guestToken: createGuestRsvpToken(matched.id, digits),
        rsvp: buildGuestEditableRsvp(
          matched,
          state.contributions,
          state.gifts,
          state.groups,
        ),
      };
    }

    const supabase = getSupabaseAdmin();
    const [rsvpRes, contribRes, giftsRes, groupsRes] = await Promise.all([
      supabase.from('rsvps').select('*').eq('id', tokenRsvpId).maybeSingle(),
      supabase.from('gift_contributions').select('*').eq('rsvp_id', tokenRsvpId),
      supabase.from('gifts').select('*'),
      supabase.from('invitation_groups').select('*'),
    ]);
    if (rsvpRes.error) throw new Error(rsvpRes.error.message);
    if (!rsvpRes.data) return emptyResult;
    if (contribRes.error) throw new Error(contribRes.error.message);
    if (giftsRes.error) throw new Error(giftsRes.error.message);
    if (groupsRes.error) throw new Error(groupsRes.error.message);

    const matched = mapRsvpFromDb(rsvpRes.data);
    const digits = normalizePhoneDigits(matched.guestPhone);
    if (!verifyGuestRsvpToken(input.guestToken, matched.id, digits)) {
      return emptyResult;
    }

    return {
      found: true,
      matchType: 'own_rsvp',
      requiresNameVerification: false,
      confirmedByFirstName: null,
      guestToken: createGuestRsvpToken(matched.id, digits),
      rsvp: buildGuestEditableRsvp(
        matched,
        (contribRes.data || []).map(mapContributionFromDb),
        (giftsRes.data || []).map(mapGiftFromDb),
        (groupsRes.data || []).map(mapGroupFromDb),
      ),
    };
  }

  // 2. Verificación por número de WhatsApp + nombre (desde cualquier dispositivo)
  const phoneDigits = normalizePhoneDigits(input.guestPhone || '');
  if (phoneDigits.length < 7) return emptyResult;

  let allRsvps: PrivateRsvp[];
  let allGroups: InvitationGroup[];
  let allContributions: PrivateContribution[];
  let allGifts: GiftRecord[];

  if (!isSupabaseConfigured()) {
    const state = await readLocalState();
    allRsvps = state.rsvps;
    allGroups = state.groups;
    allContributions = state.contributions;
    allGifts = state.gifts;
  } else {
    const supabase = getSupabaseAdmin();
    const [rsvpsRes, groupsRes] = await Promise.all([
      supabase.from('rsvps').select('*').order('created_at', { ascending: false }),
      supabase.from('invitation_groups').select('*'),
    ]);
    if (rsvpsRes.error) throw new Error(rsvpsRes.error.message);
    if (groupsRes.error) throw new Error(groupsRes.error.message);
    allRsvps = (rsvpsRes.data || []).map(mapRsvpFromDb);
    allGroups = (groupsRes.data || []).map(mapGroupFromDb);
    allContributions = [];
    allGifts = [];
  }

  const matchingRsvps = allRsvps.filter(
    (r) => normalizePhoneDigits(r.guestPhone) === phoneDigits,
  );
  const matched = matchingRsvps.find(isSeatBearingAttendance) ?? matchingRsvps[0] ?? null;

  if (matched) {
    const candidateName = input.guestName?.trim() || '';
    if (!candidateName || !guestNameVerifiesMatch(candidateName, matched.guestName)) {
      return {
        found: true,
        matchType: 'own_rsvp',
        requiresNameVerification: true,
        confirmedByFirstName: null,
      };
    }

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdmin();
      const [contribRes, giftsRes] = await Promise.all([
        supabase.from('gift_contributions').select('*').eq('rsvp_id', matched.id),
        supabase.from('gifts').select('*'),
      ]);
      if (contribRes.error) throw new Error(contribRes.error.message);
      if (giftsRes.error) throw new Error(giftsRes.error.message);
      allContributions = (contribRes.data || []).map(mapContributionFromDb);
      allGifts = (giftsRes.data || []).map(mapGiftFromDb);
    }

    return {
      found: true,
      matchType: 'own_rsvp',
      requiresNameVerification: false,
      confirmedByFirstName: null,
      guestToken: createGuestRsvpToken(matched.id, phoneDigits),
      rsvp: buildGuestEditableRsvp(matched, allContributions, allGifts, allGroups),
    };
  }

  const memberMatch = findConfirmedNominalMemberByPhone(phoneDigits, allRsvps, allGroups);
  if (memberMatch) {
    const sameVisibleGroup = Boolean(
      input.groupSlug &&
        input.groupSlug.toLowerCase() === memberMatch.group.slug.toLowerCase() &&
        memberMatch.group.showGroupAttendees,
    );
    return {
      found: true,
      matchType: 'confirmed_by_family',
      requiresNameVerification: false,
      confirmedByFirstName: sameVisibleGroup
        ? memberMatch.confirmedBy.guestName.trim().split(/\s+/)[0] || null
        : null,
    };
  }

  return emptyResult;
}

export async function updateGuestRsvpGiftsAndDedication(
  input: RsvpSelfUpdateInput,
): Promise<{
  rsvpId: string;
  giftTitle: string | null;
  allocations: CommunalAllocationResult[];
  overflowToEnvelope: number;
  confirmedCount: number;
  rsvp: GuestEditableRsvp;
}> {
  const tokenRsvpId = parseGuestRsvpTokenId(input.guestToken);
  if (!tokenRsvpId) {
    throw new ApiError(
      'Tu sesión de edición venció o no es válida. Verifica tu WhatsApp y nombre nuevamente.',
      401,
    );
  }

  const overflowToEnvelope = input.overflowToEnvelope ?? 0;
  const requestedItems: Array<{
    giftId: string;
    category: GiftCategory;
    amount: number;
    quantity: number;
    deliveryMethod: DeliveryMethod;
  }> = [
    ...(input.giftSelections ?? []).map((item) => ({
      giftId: item.giftId,
      category: item.category,
      amount: Math.max(0, item.amount ?? 0),
      quantity: Math.max(1, item.quantity ?? 1),
      deliveryMethod: (item.deliveryMethod ||
        (item.category === 'communal' ? 'nequi_llave' : 'in_person')) as DeliveryMethod,
    })),
    ...(input.overflowAllocations ?? []).map((alloc) => ({
      giftId: alloc.giftId,
      category: 'communal' as GiftCategory,
      amount: Math.max(0, alloc.amount),
      quantity: 1,
      deliveryMethod: (input.deliveryMethod || 'nequi_llave') as DeliveryMethod,
    })),
  ];

  const buildUpdatedCustomNote = (effectiveGiftMode: GiftMode): string | null => {
    const parts: string[] = [];
    if (input.customGiftNote?.trim()) {
      parts.push(input.customGiftNote.trim());
    }
    if (input.includeEnvelope && effectiveGiftMode !== 'envelope') {
      parts.push('También participará con Lluvia de Sobres');
    }
    if (overflowToEnvelope > 0) {
      parts.push(`Sobrante de ${formatCop(overflowToEnvelope)} destinado a Lluvia de Sobres`);
    }
    return parts.length > 0 ? parts.join(' · ') : null;
  };

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const rsvpIdx = state.rsvps.findIndex((r) => r.id === tokenRsvpId);
      if (rsvpIdx === -1) {
        throw new ApiError('No encontramos tu inscripción registrada.', 404);
      }
      const rsvp = state.rsvps[rsvpIdx];
      const phoneDigits = normalizePhoneDigits(rsvp.guestPhone);
      if (!verifyGuestRsvpToken(input.guestToken, rsvp.id, phoneDigits)) {
        throw new ApiError(
          'Tu sesión de edición venció o no es válida. Verifica tu WhatsApp y nombre nuevamente.',
          401,
        );
      }

      const confirmedContribs = state.contributions.filter(
        (c) => c.rsvpId === rsvp.id && c.status === 'confirmed',
      );
      const otherContribs = state.contributions.filter(
        (c) => !(c.rsvpId === rsvp.id && c.status === 'pending'),
      );

      const allocations: CommunalAllocationResult[] = [];
      const pendingInserts: Array<{
        giftId: string;
        amount: number;
        deliveryMethod: DeliveryMethod;
      }> = [];
      const maxUnitsExpansions = new Map<string, number>();

      for (const reqItem of requestedItems) {
        const itemGift = state.gifts.find((g) => g.id === reqItem.giftId && g.isActive);
        if (!itemGift) {
          throw new ApiError('Uno de los regalos seleccionados ya no está disponible.', 404);
        }
        if (itemGift.category !== reqItem.category) {
          throw new ApiError(`El tipo de regalo no coincide para "${itemGift.title}".`, 400);
        }

        if (reqItem.category === 'individual') {
          const maxUnits = Math.max(1, itemGift.maxUnits ?? 1);
          const reservedCount = otherContribs.filter((c) => c.giftId === itemGift.id).length;
          let expandedUnits = false;
          if (reservedCount + reqItem.quantity > maxUnits) {
            if (input.autoExpandExhaustedIndividual !== false) {
              maxUnitsExpansions.set(
                itemGift.id,
                Math.min(50, reservedCount + reqItem.quantity),
              );
              expandedUnits = true;
            } else {
              throw new ApiError(
                `El regalo "${itemGift.title}" ya completó todos sus cupos disponibles.`,
                409,
              );
            }
          }

          allocations.push({
            giftId: itemGift.id,
            giftTitle: itemGift.title,
            amount: itemGift.targetAmount,
            category: 'individual',
            quantity: reqItem.quantity,
            deliveryMethod: reqItem.deliveryMethod,
            expandedUnits,
          });
          for (let u = 0; u < reqItem.quantity; u += 1) {
            pendingInserts.push({
              giftId: itemGift.id,
              amount: itemGift.targetAmount,
              deliveryMethod: reqItem.deliveryMethod,
            });
          }
        } else {
          const liveCollected = otherContribs
            .filter((c) => c.giftId === itemGift.id)
            .reduce((sum, c) => sum + Math.max(0, Number(c.amount) || 0), 0);
          const liveRemaining = Math.max(0, itemGift.targetAmount - liveCollected);

          if (liveRemaining <= 0) {
            throw new ApiError(
              `El regalo "${itemGift.title}" ya completó el 100% de su meta con mucho cariño. Por favor ajústalo en tu canastilla.`,
              409,
            );
          }
          if (reqItem.amount > liveRemaining) {
            throw new ApiError(
              `A "${itemGift.title}" solo le faltan ${formatCop(liveRemaining)} para completarse al 100%. Ajusta el monto en tu canastilla.`,
              409,
            );
          }

          allocations.push({
            giftId: itemGift.id,
            giftTitle: itemGift.title,
            amount: reqItem.amount,
            category: 'communal',
            quantity: 1,
            deliveryMethod: reqItem.deliveryMethod,
            expandedUnits: false,
          });
          pendingInserts.push({
            giftId: itemGift.id,
            amount: reqItem.amount,
            deliveryMethod: reqItem.deliveryMethod,
          });
        }
      }

      // Aplicar expansiones de unidades solo tras pasar todas las validaciones
      for (const [giftId, nextMax] of maxUnitsExpansions.entries()) {
        const gIdx = state.gifts.findIndex((g) => g.id === giftId);
        if (gIdx !== -1) state.gifts[gIdx] = { ...state.gifts[gIdx], maxUnits: nextMax };
      }

      const giftById = new Map(state.gifts.map((g) => [g.id, g]));
      const hasCommunal =
        requestedItems.some((i) => i.category === 'communal') ||
        confirmedContribs.some((c) => giftById.get(c.giftId)?.category === 'communal');
      const hasIndividual =
        requestedItems.some((i) => i.category === 'individual') ||
        confirmedContribs.some((c) => giftById.get(c.giftId)?.category === 'individual');
      const effectiveGiftMode: GiftMode = hasCommunal
        ? 'communal'
        : hasIndividual
          ? 'individual'
          : input.includeEnvelope
            ? 'envelope'
            : input.customGiftNote?.trim()
              ? 'other'
              : 'none';

      const now = new Date().toISOString();
      const newContribRows: PrivateContribution[] = pendingInserts.map((row) => ({
        id: crypto.randomUUID(),
        giftId: row.giftId,
        rsvpId: rsvp.id,
        contributorName: rsvp.guestName,
        contributorPhone: rsvp.guestPhone,
        amount: row.amount,
        deliveryMethod: row.deliveryMethod,
        status: 'pending',
        createdAt: now,
      }));
      state.contributions = [...newContribRows.reverse(), ...otherContribs];

      const newDedication = input.dedicationMessage?.trim() || null;
      const oldDedication = rsvp.dedicationMessage?.trim() || null;
      const nextShowDedication = !newDedication
        ? false
        : newDedication !== oldDedication
          ? true
          : rsvp.showDedicationPublicly;

      const updatedRsvp: PrivateRsvp = {
        ...rsvp,
        giftMode: effectiveGiftMode,
        selectedGiftId: requestedItems[0]?.giftId ?? confirmedContribs[0]?.giftId ?? null,
        customGiftNote: buildUpdatedCustomNote(effectiveGiftMode),
        dedicationMessage: newDedication,
        publicDisplayAlias: input.publicDisplayAlias?.trim() || null,
        showDedicationPublicly: nextShowDedication,
      };
      state.rsvps[rsvpIdx] = updatedRsvp;
      await writeLocalState(state);

      return {
        rsvpId: updatedRsvp.id,
        giftTitle: allocations.map((a) => a.giftTitle).join(' + ') || null,
        allocations,
        overflowToEnvelope,
        confirmedCount: confirmedContribs.length,
        rsvp: buildGuestEditableRsvp(
          updatedRsvp,
          state.contributions,
          state.gifts,
          state.groups,
        ),
      };
    });
  }

  // Supabase
  const supabase = getSupabaseAdmin();
  const [rsvpRes, confirmedRes, giftsRes, groupsRes] = await Promise.all([
    supabase.from('rsvps').select('*').eq('id', tokenRsvpId).maybeSingle(),
    supabase
      .from('gift_contributions')
      .select('*')
      .eq('rsvp_id', tokenRsvpId)
      .eq('status', 'confirmed'),
    supabase.from('gifts').select('*'),
    supabase.from('invitation_groups').select('*'),
  ]);

  if (rsvpRes.error) throw new Error(rsvpRes.error.message);
  if (!rsvpRes.data) {
    throw new ApiError('No encontramos tu inscripción registrada.', 404);
  }
  if (confirmedRes.error) throw new Error(confirmedRes.error.message);
  if (giftsRes.error) throw new Error(giftsRes.error.message);
  if (groupsRes.error) throw new Error(groupsRes.error.message);

  const rsvp = mapRsvpFromDb(rsvpRes.data);
  const phoneDigits = normalizePhoneDigits(rsvp.guestPhone);
  if (!verifyGuestRsvpToken(input.guestToken, rsvp.id, phoneDigits)) {
    throw new ApiError(
      'Tu sesión de edición venció o no es válida. Verifica tu WhatsApp y nombre nuevamente.',
      401,
    );
  }

  const allGifts = (giftsRes.data || []).map(mapGiftFromDb);
  const giftById = new Map(allGifts.map((g) => [g.id, g]));
  const confirmedContribs = (confirmedRes.data || []).map(mapContributionFromDb);
  const hasCommunal =
    requestedItems.some((i) => i.category === 'communal') ||
    confirmedContribs.some((c) => giftById.get(c.giftId)?.category === 'communal');
  const hasIndividual =
    requestedItems.some((i) => i.category === 'individual') ||
    confirmedContribs.some((c) => giftById.get(c.giftId)?.category === 'individual');
  const effectiveGiftMode: GiftMode = hasCommunal
    ? 'communal'
    : hasIndividual
      ? 'individual'
      : input.includeEnvelope
        ? 'envelope'
        : input.customGiftNote?.trim()
          ? 'other'
          : 'none';
  const customNoteToStore = buildUpdatedCustomNote(effectiveGiftMode);

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    'update_rsvp_gifts_and_dedication',
    {
      p_rsvp_id: rsvp.id,
      p_gift_items: requestedItems,
      p_include_envelope: Boolean(input.includeEnvelope),
      p_custom_gift_note: customNoteToStore,
      p_dedication_message: input.dedicationMessage ?? null,
      p_public_display_alias: input.publicDisplayAlias ?? null,
      p_auto_expand_individual_units: input.autoExpandExhaustedIndividual !== false,
    },
  );

  let allocations: CommunalAllocationResult[] = [];
  let confirmedCount = confirmedContribs.length;
  let giftTitle: string | null = null;

  if (!rpcError && rpcData) {
    const parsedRpc = rpcData as {
      rsvpId: string;
      giftTitle: string | null;
      allocations?: CommunalAllocationResult[];
      confirmedCount?: number;
    };
    allocations = parsedRpc.allocations ?? [];
    confirmedCount = parsedRpc.confirmedCount ?? confirmedContribs.length;
    giftTitle =
      allocations.map((a) => a.giftTitle).join(' + ') || parsedRpc.giftTitle || null;
  } else if (rpcError) {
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

    // Fallback seguro si no existiera la RPC en Supabase
    const { data: allContribRows, error: allContribErr } = await supabase
      .from('gift_contributions')
      .select('id, gift_id, rsvp_id, amount, status');
    if (allContribErr) throw new Error(allContribErr.message);

    const otherRows = (allContribRows || []).filter(
      (row) => !(String(row.rsvp_id) === rsvp.id && row.status === 'pending'),
    );
    const pendingInserts: Array<{
      gift_id: string;
      rsvp_id: string;
      contributor_name: string;
      contributor_phone: string;
      amount: number;
      delivery_method: DeliveryMethod;
      status: 'pending';
    }> = [];

    for (const reqItem of requestedItems) {
      const itemGift = giftById.get(reqItem.giftId);
      if (!itemGift || !itemGift.isActive) {
        throw new ApiError('Uno de los regalos seleccionados ya no está disponible.', 404);
      }
      if (itemGift.category !== reqItem.category) {
        throw new ApiError(`El tipo de regalo no coincide para "${itemGift.title}".`, 400);
      }
      if (reqItem.category === 'individual') {
        const reserved = otherRows.filter((row) => String(row.gift_id) === itemGift.id).length;
        const maxUnits = Math.max(1, itemGift.maxUnits ?? 1);
        let expandedUnits = false;
        if (reserved + reqItem.quantity > maxUnits) {
          if (input.autoExpandExhaustedIndividual !== false) {
            await supabase
              .from('gifts')
              .update({ max_units: Math.min(50, reserved + reqItem.quantity) })
              .eq('id', itemGift.id);
            expandedUnits = true;
          } else {
            throw new ApiError(
              `El regalo "${itemGift.title}" ya completó todos sus cupos disponibles.`,
              409,
            );
          }
        }
        allocations.push({
          giftId: itemGift.id,
          giftTitle: itemGift.title,
          amount: itemGift.targetAmount,
          category: 'individual',
          quantity: reqItem.quantity,
          deliveryMethod: reqItem.deliveryMethod,
          expandedUnits,
        });
        for (let u = 0; u < reqItem.quantity; u += 1) {
          pendingInserts.push({
            gift_id: itemGift.id,
            rsvp_id: rsvp.id,
            contributor_name: rsvp.guestName,
            contributor_phone: rsvp.guestPhone,
            amount: itemGift.targetAmount,
            delivery_method: reqItem.deliveryMethod,
            status: 'pending',
          });
        }
      } else {
        const collected = otherRows
          .filter((row) => String(row.gift_id) === itemGift.id)
          .reduce((s, row) => s + Math.max(0, Number(row.amount) || 0), 0);
        const remaining = Math.max(0, itemGift.targetAmount - collected);
        if (remaining <= 0 || reqItem.amount > remaining) {
          throw new ApiError(
            `A "${itemGift.title}" solo le faltan ${formatCop(remaining)} para completarse al 100%. Ajusta el monto en tu canastilla.`,
            409,
          );
        }
        allocations.push({
          giftId: itemGift.id,
          giftTitle: itemGift.title,
          amount: reqItem.amount,
          category: 'communal',
          quantity: 1,
          deliveryMethod: reqItem.deliveryMethod,
          expandedUnits: false,
        });
        pendingInserts.push({
          gift_id: itemGift.id,
          rsvp_id: rsvp.id,
          contributor_name: rsvp.guestName,
          contributor_phone: rsvp.guestPhone,
          amount: reqItem.amount,
          delivery_method: reqItem.deliveryMethod,
          status: 'pending',
        });
      }
    }

    const { error: delErr } = await supabase
      .from('gift_contributions')
      .delete()
      .eq('rsvp_id', rsvp.id)
      .eq('status', 'pending');
    if (delErr) throw new Error(delErr.message);

    if (pendingInserts.length > 0) {
      const { error: insErr } = await supabase
        .from('gift_contributions')
        .insert(pendingInserts);
      if (insErr) throw new Error(insErr.message);
    }

    const newDedication = input.dedicationMessage?.trim() || null;
    const oldDedication = rsvp.dedicationMessage?.trim() || null;
    const nextShow = !newDedication
      ? false
      : newDedication !== oldDedication
        ? true
        : rsvp.showDedicationPublicly;

    const { error: updErr } = await supabase
      .from('rsvps')
      .update({
        gift_mode: effectiveGiftMode,
        selected_gift_id: requestedItems[0]?.giftId ?? confirmedContribs[0]?.giftId ?? null,
        custom_gift_note: customNoteToStore,
        dedication_message: newDedication,
        public_display_alias: input.publicDisplayAlias?.trim() || null,
        show_dedication_publicly: nextShow,
      })
      .eq('id', rsvp.id);
    if (updErr) throw new Error(updErr.message);
    giftTitle = allocations.map((a) => a.giftTitle).join(' + ') || null;
  }

  const [freshRsvpRes, freshContribsRes] = await Promise.all([
    supabase.from('rsvps').select('*').eq('id', rsvp.id).single(),
    supabase.from('gift_contributions').select('*').eq('rsvp_id', rsvp.id),
  ]);
  if (freshRsvpRes.error) throw new Error(freshRsvpRes.error.message);
  if (freshContribsRes.error) throw new Error(freshContribsRes.error.message);

  return {
    rsvpId: rsvp.id,
    giftTitle,
    allocations,
    overflowToEnvelope,
    confirmedCount,
    rsvp: buildGuestEditableRsvp(
      mapRsvpFromDb(freshRsvpRes.data),
      (freshContribsRes.data || []).map(mapContributionFromDb),
      allGifts,
      (groupsRes.data || []).map(mapGroupFromDb),
    ),
  };
}

// ============================================================================
// Operaciones Privadas del Panel de Papás
// ============================================================================

export async function getAdminDashboard(): Promise<AdminDashboardPayload> {
  const state = await loadDatabaseState();
  const { usingDefaultPassword } = getAdminPasswordConfig();
  let migration006Pending = false;
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from('event_settings')
        .select('*')
        .eq('id', 'default')
        .maybeSingle();
      if (data && !('theme_variant' in data)) {
        migration006Pending = true;
      }
    } catch {
      migration006Pending = false;
    }
  }
  return {
    ...state,
    storageMode: isSupabaseConfigured() ? 'supabase' : 'local-json',
    migration006Pending,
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

export async function updateRsvpAdmin(
  id: string,
  patch: AdminRsvpPatchInput,
): Promise<PrivateRsvp> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.rsvps.findIndex((r) => r.id === id);
      if (idx === -1) throw new ApiError('Confirmación no encontrada.', 404);
      const current = state.rsvps[idx];

      let attending = patch.attending !== undefined ? patch.attending : current.attending;
      let alreadyRegisteredByFamily =
        patch.alreadyRegisteredByFamily !== undefined
          ? patch.alreadyRegisteredByFamily
          : Boolean(current.alreadyRegisteredByFamily);
      let adultsCount =
        patch.adultsCount !== undefined ? patch.adultsCount : current.adultsCount;
      let childrenCount =
        patch.childrenCount !== undefined ? patch.childrenCount : current.childrenCount;
      let companionsNotes =
        patch.companionsNotes !== undefined ? patch.companionsNotes : current.companionsNotes;
      let confirmedMemberIds =
        patch.confirmedMemberIds !== undefined
          ? patch.confirmedMemberIds
          : current.confirmedMemberIds ?? [];

      if (patch.alreadyRegisteredByFamily === true) {
        attending = true;
        adultsCount = 0;
        childrenCount = 0;
        confirmedMemberIds = [];
        if (patch.companionsNotes === undefined) {
          companionsNotes = 'Cupo ya contado por un familiar del grupo';
        }
      } else if (attending === false) {
        alreadyRegisteredByFamily = false;
        adultsCount = 0;
        childrenCount = 0;
        confirmedMemberIds = [];
      } else if (
        (patch.adultsCount !== undefined && patch.adultsCount > 0) ||
        (patch.childrenCount !== undefined && patch.childrenCount > 0)
      ) {
        if (patch.alreadyRegisteredByFamily === undefined) {
          alreadyRegisteredByFamily = false;
        }
      }

      const updated: PrivateRsvp = {
        ...current,
        attending,
        alreadyRegisteredByFamily,
        adultsCount,
        childrenCount,
        companionsNotes,
        groupSlug: patch.groupSlug !== undefined ? patch.groupSlug : current.groupSlug,
        confirmedMemberIds,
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
  if (patch.groupSlug !== undefined) {
    dbPatch.group_slug = patch.groupSlug;
  }

  if (patch.alreadyRegisteredByFamily === true) {
    dbPatch.attending = true;
    dbPatch.already_registered_by_family = true;
    dbPatch.adults_count = 0;
    dbPatch.children_count = 0;
    dbPatch.confirmed_member_ids = [];
    dbPatch.companions_notes =
      patch.companionsNotes !== undefined
        ? patch.companionsNotes
        : 'Cupo ya contado por un familiar del grupo';
  } else {
    if (patch.attending !== undefined) {
      dbPatch.attending = patch.attending;
      if (patch.attending === false) {
        dbPatch.already_registered_by_family = false;
        dbPatch.adults_count = 0;
        dbPatch.children_count = 0;
        dbPatch.confirmed_member_ids = [];
      }
    }
    if (patch.alreadyRegisteredByFamily !== undefined) {
      dbPatch.already_registered_by_family = patch.alreadyRegisteredByFamily;
    }
    if (patch.adultsCount !== undefined) {
      dbPatch.adults_count = patch.adultsCount;
    }
    if (patch.childrenCount !== undefined) {
      dbPatch.children_count = patch.childrenCount;
    }
    if (patch.companionsNotes !== undefined) {
      dbPatch.companions_notes = patch.companionsNotes;
    }
    if (patch.confirmedMemberIds !== undefined) {
      dbPatch.confirmed_member_ids = patch.confirmedMemberIds;
    }
  }

  let { data, error } = await supabase
    .from('rsvps')
    .update(dbPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error && isMissingColumnError(error)) {
    const fallbackPatch = { ...dbPatch };
    delete fallbackPatch.already_registered_by_family;
    delete fallbackPatch.confirmed_member_ids;
    const retry = await supabase
      .from('rsvps')
      .update(fallbackPatch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw new Error(error.message);
  if (!data) throw new ApiError('Confirmación no encontrada.', 404);
  return mapRsvpFromDb(data);
}

export async function updateRsvpModeration(
  id: string,
  patch: { showDedicationPublicly?: boolean; dedicationMessage?: string | null },
): Promise<PrivateRsvp> {
  return updateRsvpAdmin(id, patch);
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
  if (patch.themeVariant !== undefined) dbPatch.theme_variant = patch.themeVariant;
  if (patch.balloonStyle !== undefined) dbPatch.balloon_style = patch.balloonStyle;
  if (patch.fontPreset !== undefined) dbPatch.font_preset = patch.fontPreset;
  if (patch.giftGratitudeNote !== undefined) {
    dbPatch.gift_gratitude_note = patch.giftGratitudeNote;
  }

  let { data, error } = await supabase
    .from('event_settings')
    .update(dbPatch)
    .eq('id', 'default')
    .select('*')
    .single();

  let usedAppearanceFallback = false;
  if (error && isMissingColumnError(error)) {
    usedAppearanceFallback = true;
    const savedOverride = await writeAppearanceOverride({
      themeVariant: patch.themeVariant,
      balloonStyle: patch.balloonStyle,
      fontPreset: patch.fontPreset,
      giftGratitudeNote: patch.giftGratitudeNote,
    });
    const fallbackPatch = { ...dbPatch };
    delete fallbackPatch.theme_variant;
    delete fallbackPatch.balloon_style;
    delete fallbackPatch.font_preset;
    delete fallbackPatch.gift_gratitude_note;
    const retry = await supabase
      .from('event_settings')
      .update(fallbackPatch)
      .eq('id', 'default')
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
    if (!error && data) {
      const mapped = mapSettingsFromDb(data);
      return {
        ...mapped,
        themeVariant: savedOverride.themeVariant ?? mapped.themeVariant,
        balloonStyle: savedOverride.balloonStyle ?? mapped.balloonStyle,
        fontPreset: savedOverride.fontPreset ?? mapped.fontPreset,
        giftGratitudeNote: savedOverride.giftGratitudeNote ?? mapped.giftGratitudeNote,
      };
    }
  }

  if (error) throw new Error(error.message);
  const mapped = mapSettingsFromDb(data);
  if (usedAppearanceFallback) {
    const override = await readAppearanceOverride();
    return {
      ...mapped,
      themeVariant: override.themeVariant ?? mapped.themeVariant,
      balloonStyle: override.balloonStyle ?? mapped.balloonStyle,
      fontPreset: override.fontPreset ?? mapped.fontPreset,
      giftGratitudeNote: override.giftGratitudeNote ?? mapped.giftGratitudeNote,
    };
  }
  return mapped;
}

function applyGroupMembersToInviteeList(
  groupId: string,
  members: GroupMember[],
  previousMembers: GroupMember[],
  invitees: InviteeRecord[],
  now: string,
  deleteRemovedInviteeIds: string[] = [],
): {
  nextMembers: GroupMember[];
  nextInvitees: InviteeRecord[];
  movedOutFromGroups: Array<{ groupId: string; inviteeId: string }>;
} {
  let nextInvitees = invitees.map((inv) => ({ ...inv }));
  const nextMembers = members.map((m) => ({ ...m }));
  const movedOutFromGroups: Array<{ groupId: string; inviteeId: string }> = [];

  for (let i = 0; i < nextMembers.length; i += 1) {
    const m = nextMembers[i];
    const mDigits = m.phone ? normalizePhoneDigits(m.phone) : '';

    if (m.inviteeId) {
      const idx = nextInvitees.findIndex((inv) => inv.id === m.inviteeId);
      if (idx !== -1) {
        const cur = nextInvitees[idx];
        if (cur.groupId && cur.groupId !== groupId) {
          movedOutFromGroups.push({ groupId: cur.groupId, inviteeId: cur.id });
        }
        const nextPhone = m.phone && mDigits.length >= 7 ? m.phone : cur.phone;
        nextInvitees[idx] = {
          ...cur,
          groupId,
          phone: nextPhone,
          phoneNormalized: normalizePhoneDigits(nextPhone),
          familySide: m.familySide ?? cur.familySide,
        };
        if (!nextMembers[i].phone && cur.phone) {
          nextMembers[i] = { ...nextMembers[i], phone: cur.phone };
        }
        if (!nextMembers[i].familySide) {
          nextMembers[i] = { ...nextMembers[i], familySide: nextInvitees[idx].familySide };
        }
        continue;
      }
    }

    if (mDigits.length >= 7 && m.phone) {
      const idx = nextInvitees.findIndex(
        (inv) => normalizePhoneDigits(inv.phoneNormalized || inv.phone) === mDigits,
      );
      if (idx !== -1) {
        const cur = nextInvitees[idx];
        if (cur.groupId && cur.groupId !== groupId) {
          movedOutFromGroups.push({ groupId: cur.groupId, inviteeId: cur.id });
        }
        const nextSide =
          cur.familySide === 'unspecified' && m.familySide ? m.familySide : cur.familySide;
        nextInvitees[idx] = {
          ...cur,
          groupId,
          familySide: nextSide,
        };
        nextMembers[i] = {
          ...nextMembers[i],
          inviteeId: cur.id,
          familySide: nextMembers[i].familySide ?? nextSide,
        };
      } else {
        const createdInvitee: InviteeRecord = {
          id: crypto.randomUUID(),
          fullName: m.name,
          phone: m.phone,
          phoneNormalized: mDigits,
          familySide: m.familySide ?? 'unspecified',
          groupId,
          assignedSeats: null,
          inviteStatus: 'draft',
          lastSentAt: null,
          dismissedDuplicateOf: null,
          notes: null,
          createdAt: now,
        };
        nextInvitees.unshift(createdInvitee);
        nextMembers[i] = {
          ...nextMembers[i],
          inviteeId: createdInvitee.id,
          familySide: createdInvitee.familySide,
        };
      }
    }
  }

  const keptInviteeIds = new Set(
    nextMembers.map((m) => m.inviteeId).filter((v): v is string => Boolean(v)),
  );
  const deleteSet = new Set(deleteRemovedInviteeIds);
  const removedToDelete = new Set<string>();

  for (const prev of previousMembers) {
    if (prev.inviteeId && !keptInviteeIds.has(prev.inviteeId)) {
      if (deleteSet.has(prev.inviteeId)) {
        removedToDelete.add(prev.inviteeId);
      } else {
        const idx = nextInvitees.findIndex(
          (inv) => inv.id === prev.inviteeId && inv.groupId === groupId,
        );
        if (idx !== -1) {
          nextInvitees[idx] = { ...nextInvitees[idx], groupId: null };
        }
      }
    }
  }

  if (removedToDelete.size > 0) {
    nextInvitees = nextInvitees.filter((inv) => !removedToDelete.has(inv.id));
  }

  return { nextMembers, nextInvitees, movedOutFromGroups };
}

async function syncGroupMembersToSupabaseInvitees(
  supabase: SupabaseClient,
  groupId: string,
  members: GroupMember[],
  previousMembers: GroupMember[],
  deleteRemovedInviteeIds: string[] = [],
): Promise<GroupMember[]> {
  const nextMembers = members.map((m) => ({ ...m }));
  let membersChanged = false;
  const movedOutFromGroups: Array<{ groupId: string; inviteeId: string }> = [];

  const { data: existingRows, error: listErr } = await supabase
    .from('invitees')
    .select('*');
  if (listErr) {
    if (isMissingTableOrColumnError(listErr)) return nextMembers;
    throw new Error(listErr.message);
  }
  const existing = (existingRows || []).map(mapInviteeFromDb);

  for (let i = 0; i < nextMembers.length; i += 1) {
    const m = nextMembers[i];
    const mDigits = m.phone ? normalizePhoneDigits(m.phone) : '';

    if (m.inviteeId) {
      const cur = existing.find((inv) => inv.id === m.inviteeId);
      if (cur) {
        if (cur.groupId && cur.groupId !== groupId) {
          movedOutFromGroups.push({ groupId: cur.groupId, inviteeId: cur.id });
        }
        const patch: Record<string, unknown> = {};
        if (cur.groupId !== groupId) patch.group_id = groupId;
        if (m.phone && mDigits.length >= 7 && m.phone !== cur.phone) {
          patch.phone = m.phone;
          patch.phone_normalized = mDigits;
        }
        if (m.familySide && m.familySide !== cur.familySide) {
          patch.family_side = m.familySide;
        }
        if (Object.keys(patch).length > 0) {
          await supabase.from('invitees').update(patch).eq('id', cur.id);
        }
        if (!m.phone && cur.phone) {
          nextMembers[i] = { ...nextMembers[i], phone: cur.phone };
          membersChanged = true;
        }
        if (!m.familySide) {
          nextMembers[i] = { ...nextMembers[i], familySide: cur.familySide };
          membersChanged = true;
        }
        continue;
      }
    }

    if (mDigits.length >= 7 && m.phone) {
      const matched = existing.find(
        (inv) => normalizePhoneDigits(inv.phoneNormalized || inv.phone) === mDigits,
      );
      if (matched) {
        if (matched.groupId && matched.groupId !== groupId) {
          movedOutFromGroups.push({ groupId: matched.groupId, inviteeId: matched.id });
        }
        const nextSide =
          matched.familySide === 'unspecified' && m.familySide
            ? m.familySide
            : matched.familySide;
        await supabase
          .from('invitees')
          .update({ group_id: groupId, family_side: nextSide })
          .eq('id', matched.id);
        nextMembers[i] = {
          ...nextMembers[i],
          inviteeId: matched.id,
          familySide: nextMembers[i].familySide ?? nextSide,
        };
        membersChanged = true;
      } else {
        const { data: insData, error: insErr } = await supabase
          .from('invitees')
          .insert({
            full_name: m.name,
            phone: m.phone,
            phone_normalized: mDigits,
            family_side: m.familySide ?? 'unspecified',
            group_id: groupId,
            assigned_seats: null,
            notes: null,
          })
          .select('*')
          .single();
        if (!insErr && insData) {
          const created = mapInviteeFromDb(insData);
          existing.push(created);
          nextMembers[i] = {
            ...nextMembers[i],
            inviteeId: created.id,
            familySide: created.familySide,
          };
          membersChanged = true;
        }
      }
    }
  }

  for (const moved of movedOutFromGroups) {
    await syncInviteesWithSupabaseGroup(supabase, moved.groupId, {
      removeInviteeId: moved.inviteeId,
    });
  }

  const keptInviteeIds = new Set(
    nextMembers.map((m) => m.inviteeId).filter((v): v is string => Boolean(v)),
  );
  const removedInviteeIds = previousMembers
    .map((m) => m.inviteeId)
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .filter((v) => !keptInviteeIds.has(v));

  if (removedInviteeIds.length > 0) {
    const deleteSet = new Set(deleteRemovedInviteeIds);
    const toDelete = removedInviteeIds.filter((rid) => deleteSet.has(rid));
    const toUnlink = removedInviteeIds.filter((rid) => !deleteSet.has(rid));

    if (toDelete.length > 0) {
      await supabase.from('invitees').delete().in('id', toDelete);
    }
    if (toUnlink.length > 0) {
      await supabase
        .from('invitees')
        .update({ group_id: null })
        .in('id', toUnlink)
        .eq('group_id', groupId);
    }
  }

  if (membersChanged) {
    await supabase
      .from('invitation_groups')
      .update({ members: nextMembers })
      .eq('id', groupId);
  }

  return nextMembers;
}

async function syncInviteesWithSupabaseGroup(
  supabase: SupabaseClient,
  groupId: string,
  options: { upsertInvitees?: InviteeRecord[]; removeInviteeId?: string },
): Promise<void> {
  const { data: groupRow, error: fetchErr } = await supabase
    .from('invitation_groups')
    .select('*')
    .eq('id', groupId)
    .maybeSingle();
  if (fetchErr || !groupRow) return;

  let group = mapGroupFromDb(groupRow);
  let changed = false;

  if (options.removeInviteeId) {
    const cleaned = removeInviteeFromGroupMembers(group, options.removeInviteeId);
    if (cleaned) {
      group = cleaned;
      changed = true;
    }
  }

  if (options.upsertInvitees && options.upsertInvitees.length > 0) {
    group = syncInviteesIntoGroupMembers(group, options.upsertInvitees);
    changed = true;
  }

  if (!changed) return;

  const { error: updErr } = await supabase
    .from('invitation_groups')
    .update({
      members: group.members,
      reserved_seats: group.reservedSeats,
    })
    .eq('id', groupId);
  if (updErr && isMissingColumnError(updErr)) {
    return;
  }
}

export async function createGroup(input: GroupInput): Promise<InvitationGroup> {
  const baseMembers = normalizeMemberInputs(input.members);
  const isOpenGroup = Boolean(input.isOpenGroup);
  const maxSeatsPerRsvp = Math.max(1, input.maxSeatsPerRsvp ?? 2);
  const showGroupAttendees = Boolean(input.showGroupAttendees);
  const showGroupGiftActivity = Boolean(input.showGroupGiftActivity);
  const superGroupId = input.superGroupId ?? null;
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      if (
        state.groups.some((g) => g.slug.toLowerCase() === input.slug.toLowerCase()) ||
        (state.superGroups ?? []).some(
          (sg) => sg.slug.toLowerCase() === input.slug.toLowerCase(),
        )
      ) {
        throw new ApiError('Ya existe un grupo o súper grupo con ese identificador (slug).', 409);
      }

      const selectedInvitees =
        input.inviteeIds && input.inviteeIds.length > 0
          ? state.invitees.filter((inv) => input.inviteeIds!.includes(inv.id))
          : [];
      const mergedMembers = mergeInviteesIntoMembers(baseMembers, selectedInvitees);
      const effectiveSeats = isOpenGroup
        ? Math.max(1, input.reservedSeats ?? 2)
        : Math.max(input.reservedSeats ?? 2, mergedMembers.length);

      const groupId = crypto.randomUUID();
      const { nextMembers, nextInvitees, movedOutFromGroups } = applyGroupMembersToInviteeList(
        groupId,
        mergedMembers,
        [],
        state.invitees,
        now,
      );

      for (const moved of movedOutFromGroups) {
        const oldIdx = state.groups.findIndex((g) => g.id === moved.groupId);
        if (oldIdx !== -1) {
          const cleaned = removeInviteeFromGroupMembers(state.groups[oldIdx], moved.inviteeId);
          if (cleaned) state.groups[oldIdx] = cleaned;
        }
      }

      const created: InvitationGroup = {
        id: groupId,
        superGroupId,
        slug: input.slug,
        groupName: input.groupName,
        customMessage: input.customMessage,
        reservedSeats: effectiveSeats,
        isOpenGroup,
        maxSeatsPerRsvp,
        showGroupAttendees,
        showGroupGiftActivity,
        members: nextMembers,
        createdAt: now,
      };
      state.groups.unshift(created);
      state.invitees = nextInvitees;
      await writeLocalState(state);
      return created;
    });
  }

  const supabase = getSupabaseAdmin();
  const { data: sgSlugConflict } = await supabase
    .from('super_groups')
    .select('id')
    .ilike('slug', input.slug)
    .maybeSingle();
  if (sgSlugConflict) {
    throw new ApiError('Ya existe un súper grupo con ese identificador (slug).', 409);
  }

  let mergedMembers = baseMembers;
  if (input.inviteeIds && input.inviteeIds.length > 0) {
    const { data: invRows } = await supabase
      .from('invitees')
      .select('*')
      .in('id', input.inviteeIds);
    if (invRows && invRows.length > 0) {
      mergedMembers = mergeInviteesIntoMembers(
        mergedMembers,
        invRows.map(mapInviteeFromDb),
      );
    }
  }

  const effectiveSeats = isOpenGroup
    ? Math.max(1, input.reservedSeats ?? 2)
    : Math.max(input.reservedSeats ?? 2, mergedMembers.length);

  const baseRow = {
    slug: input.slug,
    group_name: input.groupName,
    custom_message: input.customMessage,
    reserved_seats: effectiveSeats,
  };

  let { data, error } = await supabase
    .from('invitation_groups')
    .insert({
      ...baseRow,
      members: mergedMembers,
      is_open_group: isOpenGroup,
      max_seats_per_rsvp: maxSeatsPerRsvp,
      show_group_attendees: showGroupAttendees,
      show_group_gift_activity: showGroupGiftActivity,
      ...(superGroupId !== null ? { super_group_id: superGroupId } : {}),
    })
    .select('*')
    .single();

  if (error && isMissingColumnError(error)) {
    const retry = await supabase
      .from('invitation_groups')
      .insert(baseRow)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    if (error.code === '23505') {
      throw new ApiError('Ya existe un grupo con ese identificador (slug).', 409);
    }
    throw new Error(error.message);
  }
  const createdGroup = mapGroupFromDb(data);
  const syncedMembers = await syncGroupMembersToSupabaseInvitees(
    supabase,
    createdGroup.id,
    mergedMembers,
    [],
  );
  return { ...createdGroup, members: syncedMembers };
}

export async function updateGroup(
  id: string,
  patch: GroupPatchInput,
): Promise<InvitationGroup> {
  const normalizedMembers =
    patch.members !== undefined ? normalizeMemberInputs(patch.members) : undefined;
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.groups.findIndex((g) => g.id === id);
      if (idx === -1) throw new ApiError('Grupo no encontrado.', 404);
      const current = state.groups[idx];
      const previousMembers = current.members ?? [];
      let mergedMembers = normalizedMembers ?? previousMembers;
      if (patch.inviteeIds && patch.inviteeIds.length > 0) {
        const selected = state.invitees.filter((inv) =>
          patch.inviteeIds!.includes(inv.id),
        );
        mergedMembers = mergeInviteesIntoMembers(mergedMembers, selected);
      }

      const shouldSyncMembers =
        normalizedMembers !== undefined || (patch.inviteeIds && patch.inviteeIds.length > 0);
      const synced = shouldSyncMembers
        ? applyGroupMembersToInviteeList(
            id,
            mergedMembers,
            normalizedMembers !== undefined ? previousMembers : mergedMembers,
            state.invitees,
            now,
            patch.deleteRemovedInviteeIds ?? [],
          )
        : { nextMembers: mergedMembers, nextInvitees: state.invitees, movedOutFromGroups: [] };

      for (const moved of synced.movedOutFromGroups) {
        const oldIdx = state.groups.findIndex((g) => g.id === moved.groupId);
        if (oldIdx !== -1 && oldIdx !== idx) {
          const cleaned = removeInviteeFromGroupMembers(state.groups[oldIdx], moved.inviteeId);
          if (cleaned) state.groups[oldIdx] = cleaned;
        }
      }

      const nextOpen = patch.isOpenGroup ?? current.isOpenGroup;
      const nextSeats = nextOpen
        ? Math.max(1, patch.reservedSeats ?? current.reservedSeats)
        : shouldSyncMembers && synced.nextMembers.length > 0
          ? patch.reservedSeats !== undefined
            ? Math.max(patch.reservedSeats, synced.nextMembers.length)
            : synced.nextMembers.length
          : Math.max(patch.reservedSeats ?? current.reservedSeats, synced.nextMembers.length);
      const updated: InvitationGroup = {
        ...current,
        superGroupId:
          patch.superGroupId !== undefined ? patch.superGroupId : current.superGroupId ?? null,
        groupName: patch.groupName ?? current.groupName,
        customMessage: patch.customMessage ?? current.customMessage,
        reservedSeats: nextSeats,
        isOpenGroup: nextOpen,
        maxSeatsPerRsvp: patch.maxSeatsPerRsvp ?? current.maxSeatsPerRsvp ?? 2,
        showGroupAttendees: patch.showGroupAttendees ?? current.showGroupAttendees ?? false,
        showGroupGiftActivity:
          patch.showGroupGiftActivity ?? current.showGroupGiftActivity ?? false,
        members: synced.nextMembers,
      };
      state.groups[idx] = updated;
      state.invitees = synced.nextInvitees;
      await writeLocalState(state);
      return updated;
    });
  }

  const supabase = getSupabaseAdmin();
  const { data: currentRow, error: fetchErr } = await supabase
    .from('invitation_groups')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (fetchErr) throw new Error(fetchErr.message);
  if (!currentRow) throw new ApiError('Grupo no encontrado.', 404);
  const currentGroup = mapGroupFromDb(currentRow);
  const previousMembers = currentGroup.members ?? [];

  let nextMembers = normalizedMembers ?? previousMembers;
  if (patch.inviteeIds && patch.inviteeIds.length > 0) {
    const { data: invRows } = await supabase
      .from('invitees')
      .select('*')
      .in('id', patch.inviteeIds);
    if (invRows && invRows.length > 0) {
      nextMembers = mergeInviteesIntoMembers(nextMembers, invRows.map(mapInviteeFromDb));
    }
  }

  const shouldWriteMembers =
    normalizedMembers !== undefined || (patch.inviteeIds && patch.inviteeIds.length > 0);
  const nextOpen = patch.isOpenGroup ?? currentGroup.isOpenGroup;
  const nextSeats = nextOpen
    ? Math.max(1, patch.reservedSeats ?? currentGroup.reservedSeats)
    : shouldWriteMembers && nextMembers.length > 0
      ? patch.reservedSeats !== undefined
        ? Math.max(patch.reservedSeats, nextMembers.length)
        : nextMembers.length
      : Math.max(patch.reservedSeats ?? currentGroup.reservedSeats, nextMembers.length);
  const dbPatch: Record<string, unknown> = {};
  if (patch.groupName !== undefined) dbPatch.group_name = patch.groupName;
  if (patch.customMessage !== undefined) dbPatch.custom_message = patch.customMessage;
  if (patch.reservedSeats !== undefined || shouldWriteMembers) {
    dbPatch.reserved_seats = nextSeats;
  }
  if (patch.isOpenGroup !== undefined) dbPatch.is_open_group = patch.isOpenGroup;
  if (patch.maxSeatsPerRsvp !== undefined) {
    dbPatch.max_seats_per_rsvp = patch.maxSeatsPerRsvp;
  }
  if (patch.showGroupAttendees !== undefined) {
    dbPatch.show_group_attendees = patch.showGroupAttendees;
  }
  if (patch.showGroupGiftActivity !== undefined) {
    dbPatch.show_group_gift_activity = patch.showGroupGiftActivity;
  }
  if (patch.superGroupId !== undefined) {
    dbPatch.super_group_id = patch.superGroupId;
  }
  if (shouldWriteMembers) {
    dbPatch.members = nextMembers;
  }

  let { data, error } = await supabase
    .from('invitation_groups')
    .update(dbPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error && isMissingColumnError(error)) {
    const fallbackPatch = { ...dbPatch };
    delete fallbackPatch.members;
    delete fallbackPatch.is_open_group;
    delete fallbackPatch.max_seats_per_rsvp;
    delete fallbackPatch.show_group_attendees;
    delete fallbackPatch.show_group_gift_activity;
    delete fallbackPatch.super_group_id;
    const retry = await supabase
      .from('invitation_groups')
      .update(fallbackPatch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw new Error(error.message);
  if (!data) throw new ApiError('Grupo no encontrado.', 404);
  const updatedGroup = mapGroupFromDb(data);

  if (shouldWriteMembers) {
    const syncedMembers = await syncGroupMembersToSupabaseInvitees(
      supabase,
      id,
      nextMembers,
      normalizedMembers !== undefined ? previousMembers : nextMembers,
      patch.deleteRemovedInviteeIds ?? [],
    );
    return { ...updatedGroup, members: syncedMembers };
  }
  return updatedGroup;
}

export async function deleteGroup(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.groups = state.groups.filter((g) => g.id !== id);
      state.invitees = state.invitees.map((inv) =>
        inv.groupId === id ? { ...inv, groupId: null } : inv,
      );
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('invitation_groups').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ============================================================================
// Súper Grupos (Súper Familias que agrupan varias familias nucleares)
// ============================================================================

export async function createSuperGroup(input: SuperGroupInput): Promise<SuperGroup> {
  const now = new Date().toISOString();
  const assignedIds = Array.from(new Set(input.groupIds ?? []));

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const slugLower = input.slug.toLowerCase();
      if (
        (state.superGroups ?? []).some((sg) => sg.slug.toLowerCase() === slugLower) ||
        state.groups.some((g) => g.slug.toLowerCase() === slugLower)
      ) {
        throw new ApiError(
          'Ya existe un grupo o súper grupo con ese identificador (slug).',
          409,
        );
      }

      const created: SuperGroup = {
        id: crypto.randomUUID(),
        slug: slugLower,
        name: input.name,
        customMessage: input.customMessage ?? '',
        shareAttendees: input.shareAttendees !== false,
        shareGiftActivity: input.shareGiftActivity !== false,
        createdAt: now,
      };
      state.superGroups = [created, ...(state.superGroups ?? [])];

      if (assignedIds.length > 0) {
        const idSet = new Set(assignedIds);
        state.groups = state.groups.map((g) =>
          idSet.has(g.id) ? { ...g, superGroupId: created.id } : g,
        );
      }

      await writeLocalState(state);
      return created;
    });
  }

  const supabase = getSupabaseAdmin();
  const slugLower = input.slug.toLowerCase();
  const { data: groupConflict } = await supabase
    .from('invitation_groups')
    .select('id')
    .ilike('slug', slugLower)
    .maybeSingle();
  if (groupConflict) {
    throw new ApiError('Ya existe una familia con ese identificador (slug).', 409);
  }

  const { data, error } = await supabase
    .from('super_groups')
    .insert({
      slug: slugLower,
      name: input.name,
      custom_message: input.customMessage ?? '',
      share_attendees: input.shareAttendees !== false,
      share_gift_activity: input.shareGiftActivity !== false,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ApiError('Ya existe un súper grupo con ese identificador (slug).', 409);
    }
    throw new Error(error.message);
  }

  const created = mapSuperGroupFromDb(data);
  if (assignedIds.length > 0) {
    await supabase
      .from('invitation_groups')
      .update({ super_group_id: created.id })
      .in('id', assignedIds);
  }
  return created;
}

export async function updateSuperGroup(
  id: string,
  patch: SuperGroupPatchInput,
): Promise<SuperGroup> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = (state.superGroups ?? []).findIndex((sg) => sg.id === id);
      if (idx === -1) throw new ApiError('Súper grupo no encontrado.', 404);
      const current = state.superGroups[idx];
      const updated: SuperGroup = {
        ...current,
        name: patch.name ?? current.name,
        customMessage:
          patch.customMessage !== undefined ? patch.customMessage : current.customMessage,
        shareAttendees:
          patch.shareAttendees !== undefined ? patch.shareAttendees : current.shareAttendees,
        shareGiftActivity:
          patch.shareGiftActivity !== undefined
            ? patch.shareGiftActivity
            : current.shareGiftActivity,
      };
      state.superGroups[idx] = updated;

      if (patch.groupIds !== undefined) {
        const nextSet = new Set(patch.groupIds);
        state.groups = state.groups.map((g) => {
          if (nextSet.has(g.id)) return { ...g, superGroupId: id };
          if (g.superGroupId === id) return { ...g, superGroupId: null };
          return g;
        });
      }

      await writeLocalState(state);
      return updated;
    });
  }

  const supabase = getSupabaseAdmin();
  const dbPatch: Record<string, unknown> = {};
  if (patch.name !== undefined) dbPatch.name = patch.name;
  if (patch.customMessage !== undefined) dbPatch.custom_message = patch.customMessage;
  if (patch.shareAttendees !== undefined) dbPatch.share_attendees = patch.shareAttendees;
  if (patch.shareGiftActivity !== undefined) {
    dbPatch.share_gift_activity = patch.shareGiftActivity;
  }

  let data: Record<string, unknown>;
  if (Object.keys(dbPatch).length > 0) {
    const res = await supabase
      .from('super_groups')
      .update(dbPatch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (res.error) throw new Error(res.error.message);
    if (!res.data) throw new ApiError('Súper grupo no encontrado.', 404);
    data = res.data;
  } else {
    const res = await supabase
      .from('super_groups')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (res.error) throw new Error(res.error.message);
    if (!res.data) throw new ApiError('Súper grupo no encontrado.', 404);
    data = res.data;
  }

  if (patch.groupIds !== undefined) {
    await supabase
      .from('invitation_groups')
      .update({ super_group_id: null })
      .eq('super_group_id', id);
    if (patch.groupIds.length > 0) {
      await supabase
        .from('invitation_groups')
        .update({ super_group_id: id })
        .in('id', patch.groupIds);
    }
  }

  return mapSuperGroupFromDb(data);
}

export async function deleteSuperGroup(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.superGroups = (state.superGroups ?? []).filter((sg) => sg.id !== id);
      state.groups = state.groups.map((g) =>
        g.superGroupId === id ? { ...g, superGroupId: null } : g,
      );
      state.groupPools = (state.groupPools ?? []).map((p) =>
        p.superGroupId === id ? { ...p, superGroupId: null } : p,
      );
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('super_groups').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ============================================================================
// Lista Preliminar Unificada de Invitados (Papá / Mamá) y Centro de Envíos
// ============================================================================

export async function listInvitees(): Promise<InviteeRecord[]> {
  const state = await loadDatabaseState();
  return state.invitees;
}

export async function createInvitee(input: InviteeInput): Promise<InviteeRecord> {
  const now = new Date().toISOString();
  const phoneNorm = normalizePhoneDigits(input.phone);

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const created: InviteeRecord = {
        id: crypto.randomUUID(),
        fullName: input.fullName,
        phone: input.phone,
        phoneNormalized: phoneNorm,
        familySide: input.familySide ?? 'unspecified',
        groupId: input.groupId ?? null,
        assignedSeats: input.assignedSeats ?? null,
        inviteStatus: 'draft',
        lastSentAt: null,
        dismissedDuplicateOf: null,
        notes: input.notes ?? null,
        createdAt: now,
      };
      state.invitees.unshift(created);
      if (created.groupId) {
        const gIdx = state.groups.findIndex((g) => g.id === created.groupId);
        if (gIdx !== -1) {
          state.groups[gIdx] = syncInviteesIntoGroupMembers(state.groups[gIdx], [created]);
        }
      }
      await writeLocalState(state);
      return created;
    });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('invitees')
    .insert({
      full_name: input.fullName,
      phone: input.phone,
      phone_normalized: phoneNorm,
      family_side: input.familySide ?? 'unspecified',
      group_id: input.groupId ?? null,
      assigned_seats: input.assignedSeats ?? null,
      notes: input.notes ?? null,
    })
    .select('*')
    .single();
  if (error) {
    if (isMissingTableOrColumnError(error)) {
      throw new ApiError(
        'La tabla invitees aún no existe en Supabase. Ejecuta la migración 006 en el SQL Editor.',
        503,
      );
    }
    if (error.code === '23503') {
      throw new ApiError(
        'El grupo seleccionado ya no existe. Recarga el panel e intenta de nuevo.',
        400,
      );
    }
    console.error('[Supabase createInvitee error]', error);
    throw new ApiError(
      `No se pudo guardar el invitado en base de datos: ${error.message}`,
      500,
    );
  }
  const created = mapInviteeFromDb(data);
  if (created.groupId) {
    await syncInviteesWithSupabaseGroup(supabase, created.groupId, {
      upsertInvitees: [created],
    });
  }
  return created;
}

function parseBulkInviteeLines(
  input: InviteeBulkImportInput,
): Array<{ fullName: string; phone: string; familySide: FamilySide; notes: string | null }> {
  const countryDigits = input.defaultCountryCode.replace(/\D/g, '') || '57';
  const lines = input.rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: Array<{
    fullName: string;
    phone: string;
    familySide: FamilySide;
    notes: string | null;
  }> = [];

  for (const line of lines) {
    // Soporta "Nombre, Teléfono", "Nombre; Teléfono", "Nombre\tTeléfono" o "Nombre - Teléfono"
    const parts = line
      .split(/[,;\t|]+|\s+-\s+/)
      .map((p) => p.trim())
      .filter(Boolean);

    let nameCandidate = '';
    let phoneCandidate = '';
    let side: FamilySide = input.defaultFamilySide;
    let notes: string | null = null;

    if (parts.length >= 2) {
      const digitIndex = parts.findIndex((p) => p.replace(/\D/g, '').length >= 7);
      if (digitIndex !== -1) {
        phoneCandidate = parts[digitIndex];
        nameCandidate = parts.filter((_, idx) => idx !== digitIndex)[0] ?? '';
      } else {
        nameCandidate = parts[0];
        phoneCandidate = parts[1];
      }
      if (parts[2]) {
        const lowerTag = parts[2].toLowerCase();
        if (lowerTag === 'papa' || lowerTag === 'papá' || lowerTag === 'dad') {
          side = 'dad';
        } else if (lowerTag === 'mama' || lowerTag === 'mamá' || lowerTag === 'mom') {
          side = 'mom';
        } else if (lowerTag === 'ambos' || lowerTag === 'both') {
          side = 'both';
        } else {
          notes = parts[2];
        }
      }
    } else {
      const match = line.match(/^(.*?)(\+?\d[\d\s\-()]{6,18}\d)$/);
      if (match) {
        nameCandidate = match[1].trim();
        phoneCandidate = match[2].trim();
      }
    }

    const cleanName = nameCandidate.replace(/\s+/g, ' ').trim();
    let cleanPhone = phoneCandidate.replace(/[^\d+]/g, '');
    if (!cleanPhone.startsWith('+') && cleanPhone.length === 10 && !cleanPhone.startsWith(countryDigits)) {
      cleanPhone = `+${countryDigits}${cleanPhone}`;
    } else if (!cleanPhone.startsWith('+') && cleanPhone.length >= 7) {
      cleanPhone = `+${cleanPhone}`;
    }

    if (cleanName.length >= 2 && /^\+?\d{7,15}$/.test(cleanPhone)) {
      parsed.push({
        fullName: cleanName.slice(0, 100),
        phone: cleanPhone,
        familySide: side,
        notes,
      });
    }
  }

  return parsed;
}

export async function bulkCreateInvitees(input: InviteeBulkImportInput): Promise<{
  created: InviteeRecord[];
  skippedCount: number;
}> {
  const entries = parseBulkInviteeLines(input);
  if (entries.length === 0) {
    throw new ApiError(
      'No se encontraron líneas válidas. Usa el formato "Nombre Completo, 3001234567" una persona por línea.',
      400,
    );
  }

  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const created: InviteeRecord[] = entries.map((entry) => ({
        id: crypto.randomUUID(),
        fullName: entry.fullName,
        phone: entry.phone,
        phoneNormalized: normalizePhoneDigits(entry.phone),
        familySide: entry.familySide,
        groupId: input.defaultGroupId ?? null,
        assignedSeats: null,
        inviteStatus: 'draft',
        lastSentAt: null,
        dismissedDuplicateOf: null,
        notes: entry.notes,
        createdAt: now,
      }));
      state.invitees = [...created, ...state.invitees];
      if (input.defaultGroupId) {
        const gIdx = state.groups.findIndex((g) => g.id === input.defaultGroupId);
        if (gIdx !== -1) {
          state.groups[gIdx] = syncInviteesIntoGroupMembers(state.groups[gIdx], created);
        }
      }
      await writeLocalState(state);
      return {
        created,
        skippedCount: Math.max(
          0,
          input.rawText.split(/\r?\n/).filter((l) => l.trim()).length - entries.length,
        ),
      };
    });
  }

  const supabase = getSupabaseAdmin();
  const rows = entries.map((entry) => ({
    full_name: entry.fullName,
    phone: entry.phone,
    phone_normalized: normalizePhoneDigits(entry.phone),
    family_side: entry.familySide,
    group_id: input.defaultGroupId ?? null,
    notes: entry.notes,
  }));

  const { data, error } = await supabase.from('invitees').insert(rows).select('*');
  if (error) {
    if (isMissingTableOrColumnError(error)) {
      throw new ApiError(
        'La tabla invitees aún no existe en Supabase. Ejecuta la migración 006 en el SQL Editor.',
        503,
      );
    }
    if (error.code === '23503') {
      throw new ApiError(
        'El grupo seleccionado ya no existe. Recarga el panel e intenta de nuevo.',
        400,
      );
    }
    console.error('[Supabase bulkCreateInvitees error]', error);
    throw new ApiError(
      `No se pudo importar la lista en base de datos: ${error.message}`,
      500,
    );
  }

  const created = (data || []).map(mapInviteeFromDb);
  if (input.defaultGroupId && created.length > 0) {
    await syncInviteesWithSupabaseGroup(supabase, input.defaultGroupId, {
      upsertInvitees: created,
    });
  }

  return {
    created,
    skippedCount: Math.max(
      0,
      input.rawText.split(/\r?\n/).filter((l) => l.trim()).length - entries.length,
    ),
  };
}

export async function updateInvitee(
  id: string,
  patch: InviteePatchInput,
): Promise<InviteeRecord> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.invitees.findIndex((i) => i.id === id);
      if (idx === -1) throw new ApiError('Invitado no encontrado.', 404);
      const current = state.invitees[idx];
      const nextPhone = patch.phone ?? current.phone;
      const updated: InviteeRecord = {
        ...current,
        fullName: patch.fullName ?? current.fullName,
        phone: nextPhone,
        phoneNormalized: normalizePhoneDigits(nextPhone),
        familySide: patch.familySide ?? current.familySide,
        groupId: patch.groupId !== undefined ? patch.groupId : current.groupId,
        assignedSeats:
          patch.assignedSeats !== undefined ? patch.assignedSeats : current.assignedSeats,
        inviteStatus: patch.inviteStatus ?? current.inviteStatus,
        lastSentAt:
          patch.lastSentAt !== undefined
            ? patch.lastSentAt
            : patch.inviteStatus === 'sent'
              ? new Date().toISOString()
              : current.lastSentAt,
        dismissedDuplicateOf:
          patch.dismissedDuplicateOf !== undefined
            ? patch.dismissedDuplicateOf
            : current.dismissedDuplicateOf,
        notes: patch.notes !== undefined ? patch.notes : current.notes,
      };
      state.invitees[idx] = updated;

      if (current.groupId && current.groupId !== updated.groupId) {
        const oldIdx = state.groups.findIndex((g) => g.id === current.groupId);
        if (oldIdx !== -1) {
          const cleaned = removeInviteeFromGroupMembers(state.groups[oldIdx], updated.id);
          if (cleaned) state.groups[oldIdx] = cleaned;
        }
      }
      if (updated.groupId) {
        const newIdx = state.groups.findIndex((g) => g.id === updated.groupId);
        if (newIdx !== -1) {
          state.groups[newIdx] = syncInviteesIntoGroupMembers(state.groups[newIdx], [updated]);
        }
      }

      await writeLocalState(state);
      return updated;
    });
  }

  const supabase = getSupabaseAdmin();
  const { data: existingRow } = await supabase
    .from('invitees')
    .select('id,group_id')
    .eq('id', id)
    .maybeSingle();
  const previousGroupId = existingRow?.group_id ? String(existingRow.group_id) : null;

  const dbPatch: Record<string, unknown> = {};
  if (patch.fullName !== undefined) dbPatch.full_name = patch.fullName;
  if (patch.phone !== undefined) {
    dbPatch.phone = patch.phone;
    dbPatch.phone_normalized = normalizePhoneDigits(patch.phone);
  }
  if (patch.familySide !== undefined) dbPatch.family_side = patch.familySide;
  if (patch.groupId !== undefined) dbPatch.group_id = patch.groupId;
  if (patch.assignedSeats !== undefined) dbPatch.assigned_seats = patch.assignedSeats;
  if (patch.inviteStatus !== undefined) {
    dbPatch.invite_status = patch.inviteStatus;
    if (patch.inviteStatus === 'sent' && patch.lastSentAt === undefined) {
      dbPatch.last_sent_at = new Date().toISOString();
    }
  }
  if (patch.lastSentAt !== undefined) dbPatch.last_sent_at = patch.lastSentAt;
  if (patch.dismissedDuplicateOf !== undefined) {
    dbPatch.dismissed_duplicate_of = patch.dismissedDuplicateOf;
  }
  if (patch.notes !== undefined) dbPatch.notes = patch.notes;

  const { data, error } = await supabase
    .from('invitees')
    .update(dbPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new ApiError('Invitado no encontrado.', 404);
  const updated = mapInviteeFromDb(data);

  if (previousGroupId && previousGroupId !== updated.groupId) {
    await syncInviteesWithSupabaseGroup(supabase, previousGroupId, {
      removeInviteeId: updated.id,
    });
  }
  if (updated.groupId) {
    await syncInviteesWithSupabaseGroup(supabase, updated.groupId, {
      upsertInvitees: [updated],
    });
  }

  return updated;
}

export async function deleteInvitee(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const target = state.invitees.find((i) => i.id === id);
      state.invitees = state.invitees.filter((i) => i.id !== id);
      if (target?.groupId) {
        const gIdx = state.groups.findIndex((g) => g.id === target.groupId);
        if (gIdx !== -1) {
          const cleaned = removeInviteeFromGroupMembers(state.groups[gIdx], id);
          if (cleaned) state.groups[gIdx] = cleaned;
        }
      }
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { data: targetRow } = await supabase
    .from('invitees')
    .select('id,group_id')
    .eq('id', id)
    .maybeSingle();
  const prevGroupId = targetRow?.group_id ? String(targetRow.group_id) : null;

  const { error } = await supabase.from('invitees').delete().eq('id', id);
  if (error) throw new Error(error.message);

  if (prevGroupId) {
    await syncInviteesWithSupabaseGroup(supabase, prevGroupId, {
      removeInviteeId: id,
    });
  }
}

// ============================================================================
// Vaquitas Grupales (Equipos / Amigos que se conocen y coordinan aportes)
// ============================================================================

function toPublicGroupPool(
  pool: GroupPoolRecord,
  pledges: GroupPoolPledgeRecord[],
  scopeLabel: string | null = null,
): PublicGroupPool {
  const poolPledges = pledges
    .filter((pl) => pl.poolId === pool.id)
    .map((pl) => ({
      id: pl.id,
      firstName: pl.memberName.trim().split(/\s+/)[0] || 'Compañero',
      amount: Math.max(0, Number(pl.amount) || 0),
      status: pl.status,
      createdAt: pl.createdAt,
    }));
  const totalAmount = poolPledges.reduce((sum, pl) => sum + pl.amount, 0);
  return {
    id: pool.id,
    superGroupId: pool.superGroupId ?? null,
    scopeLabel,
    groupSlug: pool.groupSlug,
    giftId: pool.giftId,
    title: pool.title,
    targetAmount: pool.targetAmount,
    note: pool.note,
    createdByFirstName: pool.createdByName.trim().split(/\s+/)[0] || 'Organizador',
    totalAmount,
    pledges: poolPledges,
    createdAt: pool.createdAt,
  };
}

export async function executeGroupPoolAction(
  input: GroupPoolActionInput,
): Promise<PublicGroupPool> {
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const group = state.groups.find(
        (g) => g.slug.toLowerCase() === input.groupSlug.toLowerCase(),
      );
      if (!group) {
        throw new ApiError('El grupo indicado no existe.', 404);
      }
      const superGroup = group.superGroupId
        ? (state.superGroups ?? []).find((sg) => sg.id === group.superGroupId) ?? null
        : null;
      const canUsePools = Boolean(
        group.showGroupGiftActivity || superGroup?.shareGiftActivity,
      );
      if (!canUsePools) {
        throw new ApiError(
          'Este grupo no tiene habilitada la coordinación grupal de regalos.',
          403,
        );
      }

      if (input.action === 'create') {
        const shareSuper = Boolean(
          superGroup?.shareGiftActivity && input.shareWithSuperGroup !== false,
        );
        const pool: GroupPoolRecord = {
          id: crypto.randomUUID(),
          superGroupId: shareSuper && superGroup ? superGroup.id : null,
          groupSlug: group.slug,
          giftId: input.giftId ?? null,
          title: input.title,
          targetAmount: input.targetAmount ?? null,
          note: input.note ?? null,
          isActive: true,
          createdByName: input.createdByName,
          createdAt: now,
        };
        state.groupPools.unshift(pool);

        if ((input.initialAmount ?? 0) >= 1000 && input.initialPhone) {
          state.groupPoolPledges.push({
            id: crypto.randomUUID(),
            poolId: pool.id,
            rsvpId: null,
            memberName: input.createdByName,
            memberPhone: input.initialPhone,
            amount: input.initialAmount,
            deliveryMethod: input.deliveryMethod ?? 'nequi_llave',
            status: 'pending',
            createdAt: now,
          });
        }

        await writeLocalState(state);
        return toPublicGroupPool(
          pool,
          state.groupPoolPledges,
          shareSuper && superGroup ? superGroup.name : null,
        );
      }

      const siblingSlugs = new Set(
        superGroup && superGroup.shareGiftActivity
          ? state.groups
              .filter((g) => g.superGroupId === superGroup.id)
              .map((g) => g.slug.toLowerCase())
          : [group.slug.toLowerCase()],
      );

      const pool = state.groupPools.find(
        (p) =>
          p.id === input.poolId &&
          p.isActive &&
          (p.groupSlug.toLowerCase() === group.slug.toLowerCase() ||
            (Boolean(superGroup?.shareGiftActivity) &&
              (p.superGroupId === superGroup?.id ||
                siblingSlugs.has(p.groupSlug.toLowerCase())))),
      );
      if (!pool) {
        throw new ApiError('La vaquita grupal seleccionada no está disponible.', 404);
      }

      state.groupPoolPledges.push({
        id: crypto.randomUUID(),
        poolId: pool.id,
        rsvpId: null,
        memberName: input.memberName,
        memberPhone: input.memberPhone,
        amount: input.amount,
        deliveryMethod: input.deliveryMethod ?? 'nequi_llave',
        status: 'pending',
        createdAt: now,
      });

      await writeLocalState(state);
      return toPublicGroupPool(
        pool,
        state.groupPoolPledges,
        superGroup && superGroup.shareGiftActivity ? superGroup.name : null,
      );
    });
  }

  const supabase = getSupabaseAdmin();
  const { data: groupRow, error: groupErr } = await supabase
    .from('invitation_groups')
    .select('*')
    .ilike('slug', input.groupSlug)
    .maybeSingle();

  if (groupErr) throw new Error(groupErr.message);
  if (!groupRow) throw new ApiError('El grupo indicado no existe.', 404);
  const group = mapGroupFromDb(groupRow);

  let superGroup: SuperGroup | null = null;
  if (group.superGroupId) {
    const { data: sgRow, error: sgErr } = await supabase
      .from('super_groups')
      .select('*')
      .eq('id', group.superGroupId)
      .maybeSingle();
    if (sgErr && !isMissingTableOrColumnError(sgErr)) throw new Error(sgErr.message);
    if (sgRow) superGroup = mapSuperGroupFromDb(sgRow);
  }

  const canUsePools = Boolean(
    group.showGroupGiftActivity || superGroup?.shareGiftActivity,
  );
  if (!canUsePools) {
    throw new ApiError(
      'Este grupo no tiene habilitada la coordinación grupal de regalos.',
      403,
    );
  }

  if (input.action === 'create') {
    const shareSuper = Boolean(
      superGroup?.shareGiftActivity && input.shareWithSuperGroup !== false,
    );
    const { data: poolRow, error: poolErr } = await supabase
      .from('group_pools')
      .insert({
        group_slug: group.slug,
        super_group_id: shareSuper && superGroup ? superGroup.id : null,
        gift_id: input.giftId ?? null,
        title: input.title,
        target_amount: input.targetAmount ?? null,
        note: input.note ?? null,
        is_active: true,
        created_by_name: input.createdByName,
      })
      .select('*')
      .single();
    if (poolErr) throw new Error(poolErr.message);
    const pool = mapGroupPoolFromDb(poolRow);

    const pledges: GroupPoolPledgeRecord[] = [];
    if ((input.initialAmount ?? 0) >= 1000 && input.initialPhone) {
      const { data: pledgeRow, error: pledgeErr } = await supabase
        .from('group_pool_pledges')
        .insert({
          pool_id: pool.id,
          member_name: input.createdByName,
          member_phone: input.initialPhone,
          amount: input.initialAmount,
          delivery_method: input.deliveryMethod ?? 'nequi_llave',
          status: 'pending',
        })
        .select('*')
        .single();
      if (pledgeErr) throw new Error(pledgeErr.message);
      pledges.push(mapGroupPoolPledgeFromDb(pledgeRow));
    }

    return toPublicGroupPool(
      pool,
      pledges,
      shareSuper && superGroup ? superGroup.name : null,
    );
  }

  const { data: poolRow, error: poolFetchErr } = await supabase
    .from('group_pools')
    .select('*')
    .eq('id', input.poolId)
    .eq('is_active', true)
    .maybeSingle();

  if (poolFetchErr) throw new Error(poolFetchErr.message);
  if (!poolRow) throw new ApiError('La vaquita grupal seleccionada no está disponible.', 404);
  const pool = mapGroupPoolFromDb(poolRow);

  let poolAllowed = pool.groupSlug.toLowerCase() === group.slug.toLowerCase();
  if (!poolAllowed && superGroup?.shareGiftActivity) {
    if (pool.superGroupId === superGroup.id) {
      poolAllowed = true;
    } else {
      const { data: sibRows } = await supabase
        .from('invitation_groups')
        .select('slug')
        .eq('super_group_id', superGroup.id);
      const siblingSlugs = new Set(
        (sibRows || []).map((row) => String(row.slug).toLowerCase()),
      );
      poolAllowed = siblingSlugs.has(pool.groupSlug.toLowerCase());
    }
  }
  if (!poolAllowed) {
    throw new ApiError('La vaquita grupal seleccionada no está disponible.', 404);
  }

  const { error: insertErr } = await supabase.from('group_pool_pledges').insert({
    pool_id: pool.id,
    member_name: input.memberName,
    member_phone: input.memberPhone,
    amount: input.amount,
    delivery_method: input.deliveryMethod ?? 'nequi_llave',
    status: 'pending',
  });
  if (insertErr) throw new Error(insertErr.message);

  const { data: pledgeRows, error: listErr } = await supabase
    .from('group_pool_pledges')
    .select('*')
    .eq('pool_id', pool.id)
    .order('created_at', { ascending: true });
  if (listErr) throw new Error(listErr.message);

  return toPublicGroupPool(
    pool,
    (pledgeRows || []).map(mapGroupPoolPledgeFromDb),
    superGroup && superGroup.shareGiftActivity ? superGroup.name : null,
  );
}

export async function updateGroupPoolAdmin(
  id: string,
  patch: AdminGroupPoolPatchInput,
): Promise<{ pool: GroupPoolRecord; pledges: GroupPoolPledgeRecord[] }> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.groupPools.findIndex((p) => p.id === id);
      if (idx === -1) throw new ApiError('Vaquita grupal no encontrada.', 404);

      if (patch.isActive !== undefined) {
        state.groupPools[idx] = { ...state.groupPools[idx], isActive: patch.isActive };
      }
      if (patch.pledgeId && patch.pledgeStatus) {
        const pIdx = state.groupPoolPledges.findIndex(
          (pl) => pl.id === patch.pledgeId && pl.poolId === id,
        );
        if (pIdx !== -1) {
          state.groupPoolPledges[pIdx] = {
            ...state.groupPoolPledges[pIdx],
            status: patch.pledgeStatus,
          };
        }
      }
      if (patch.deletePledgeId) {
        state.groupPoolPledges = state.groupPoolPledges.filter(
          (pl) => !(pl.id === patch.deletePledgeId && pl.poolId === id),
        );
      }

      await writeLocalState(state);
      return {
        pool: state.groupPools[idx],
        pledges: state.groupPoolPledges.filter((pl) => pl.poolId === id),
      };
    });
  }

  const supabase = getSupabaseAdmin();
  if (patch.isActive !== undefined) {
    const { error } = await supabase
      .from('group_pools')
      .update({ is_active: patch.isActive })
      .eq('id', id);
    if (error) throw new Error(error.message);
  }
  if (patch.pledgeId && patch.pledgeStatus) {
    const { error } = await supabase
      .from('group_pool_pledges')
      .update({ status: patch.pledgeStatus })
      .eq('id', patch.pledgeId)
      .eq('pool_id', id);
    if (error) throw new Error(error.message);
  }
  if (patch.deletePledgeId) {
    const { error } = await supabase
      .from('group_pool_pledges')
      .delete()
      .eq('id', patch.deletePledgeId)
      .eq('pool_id', id);
    if (error) throw new Error(error.message);
  }

  const [poolRes, pledgesRes] = await Promise.all([
    supabase.from('group_pools').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('group_pool_pledges')
      .select('*')
      .eq('pool_id', id)
      .order('created_at', { ascending: true }),
  ]);
  if (poolRes.error) throw new Error(poolRes.error.message);
  if (!poolRes.data) throw new ApiError('Vaquita grupal no encontrada.', 404);
  if (pledgesRes.error) throw new Error(pledgesRes.error.message);

  return {
    pool: mapGroupPoolFromDb(poolRes.data),
    pledges: (pledgesRes.data || []).map(mapGroupPoolPledgeFromDb),
  };
}

export async function deleteGroupPoolAdmin(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.groupPools = state.groupPools.filter((p) => p.id !== id);
      state.groupPoolPledges = state.groupPoolPledges.filter((pl) => pl.poolId !== id);
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('group_pools').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
