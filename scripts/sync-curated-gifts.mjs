import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const RETIRED_GIFT_IDS = [
  '11111111-1111-4111-8111-111111111104',
  '11111111-1111-4111-8111-111111111113',
];

const CURATED_GIFTS = [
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
  },
];

async function readEnvLocal(filePath) {
  const out = {};
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      out[key] = val;
    }
  } catch {
    // .env.local not present
  }
  return out;
}

async function syncLocalJson() {
  const dbPath = path.join(process.cwd(), '.data', 'baby-shower-db.json');
  let raw;
  try {
    raw = await fs.readFile(dbPath, 'utf8');
  } catch {
    console.log('Local JSON .data/baby-shower-db.json not found — skipped.');
    return;
  }

  const db = JSON.parse(raw);
  const existingById = new Map((db.gifts || []).map((g) => [g.id, g]));
  const now = new Date().toISOString();

  const updatedGifts = [];
  const curatedIds = new Set(CURATED_GIFTS.map((g) => g.id));

  for (const item of CURATED_GIFTS) {
    const prev = existingById.get(item.id);
    updatedGifts.push({
      ...item,
      createdAt: prev?.createdAt || now,
    });
  }

  for (const old of db.gifts || []) {
    if (curatedIds.has(old.id)) continue;
    if (RETIRED_GIFT_IDS.includes(old.id)) {
      updatedGifts.push({
        ...old,
        isActive: false,
      });
    } else {
      updatedGifts.push(old);
    }
  }

  db.gifts = updatedGifts;
  await fs.writeFile(dbPath, JSON.stringify(db, null, 2), 'utf8');
  console.log(
    `Local JSON synced: ${CURATED_GIFTS.length} active curated gifts, retired ${RETIRED_GIFT_IDS.length} newborn-only items; preserved ${(db.rsvps || []).length} RSVPs and ${(db.contributions || []).length} contributions.`,
  );
}

async function syncSupabase() {
  const env = await readEnvLocal(path.join(process.cwd(), '.env.local'));
  const url = (env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const key = (
    env.SUPABASE_SERVICE_ROLE_KEY ||
    env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();

  if (!url.startsWith('https://') || url.includes('TU-NUEVO-PROYECTO') || key.length <= 20) {
    console.log('Supabase credentials not configured in .env.local — skipped remote sync.');
    return;
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const rows = CURATED_GIFTS.map((g) => ({
    id: g.id,
    title: g.title,
    description: g.description,
    category: g.category,
    target_amount: g.targetAmount,
    max_units: g.maxUnits,
    image_url: g.imageUrl,
    reference_url: g.referenceUrl,
    sort_order: g.sortOrder,
    is_active: g.isActive,
  }));

  const { error: upsertErr } = await supabase
    .from('gifts')
    .upsert(rows, { onConflict: 'id' });

  if (upsertErr) {
    console.warn(`Supabase upsert warning: ${upsertErr.message}. Run supabase/migrations/007_curated_gifts_stage3_plus.sql in SQL Editor.`);
    return;
  }

  const { error: retireErr } = await supabase
    .from('gifts')
    .update({ is_active: false })
    .in('id', RETIRED_GIFT_IDS);

  if (retireErr) {
    console.warn(`Supabase retire warning: ${retireErr.message}`);
    return;
  }

  console.log(`Supabase synced: upserted ${rows.length} curated gifts and deactivated retired RN items.`);
}

async function main() {
  await syncLocalJson();
  await syncSupabase();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
