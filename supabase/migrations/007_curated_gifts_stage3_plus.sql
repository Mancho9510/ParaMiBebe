-- ============================================================================
-- Migración 007: Catálogo curado de larga vida útil (Etapa 3+, ropa 3m+,
-- precios Infantiles Goggy, ilustraciones propias por producto)
-- Idempotente y segura: mantiene intactos RSVPs, aportes y políticas RLS.
-- ============================================================================

insert into public.gifts (
  id,
  title,
  description,
  category,
  target_amount,
  max_units,
  image_url,
  reference_url,
  sort_order,
  is_active
) values
  (
    '11111111-1111-4111-8111-111111111101',
    'Moisés + Portabebé (Travel System)',
    'Coche travel system con moisés convertible y portabebé incluido, pañalera, cubrepíes, forro de lluvia, amortiguación y toldillo (ref. Infantiles Goggy).',
    'communal',
    890000,
    1,
    '/illustrations/gift-stroller.png',
    'https://wa.me/c/573138240401',
    1,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Colecho / Corral Colecho',
    'Corral colecho de dos niveles con cambiador, toldillo y lateral abatible para acompañar sus noches desde los primeros meses hasta los 2.5 años (ref. Infantiles Goggy).',
    'communal',
    600000,
    1,
    '/illustrations/gift-crib.png',
    'https://wa.me/c/573138240401',
    2,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Silla para Carro Evolutiva',
    'Silla ergonómica certificada con arnés de 5 puntos y protección lateral para viajar siempre seguro junto a mamá y papá (ref. Infantiles Goggy).',
    'communal',
    550000,
    1,
    '/illustrations/gift-carseat.png',
    'https://wa.me/c/573138240401',
    3,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111107',
    'Extractor de Leche Eléctrico Doble / Manos Libres',
    'Extractor eléctrico silencioso y doble para acompañar la lactancia y facilitar el banco de leche en casa o al volver al trabajo.',
    'communal',
    550000,
    1,
    '/illustrations/gift-breast-pump.png',
    'https://listado.mercadolibre.com.co/extractor-leche-electrico-doble',
    4,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111118',
    'Silla de Comer Evolutiva (6m a 3 años)',
    'Silla alta evolutiva con bandeja extraíble, arnés de seguridad y cojín lavable para su alimentación complementaria hasta los 3 años.',
    'communal',
    380000,
    1,
    '/illustrations/gift-highchair.png',
    'https://listado.mercadolibre.com.co/silla-de-comer-evolutiva-bebe',
    5,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111109',
    'Monitor de Bebé con Cámara 5" (Sin Wi-Fi)',
    'Monitor privado con visión nocturna, audio bidireccional y sensor de temperatura para cuidar cada siesta hasta sus primeros años.',
    'communal',
    420000,
    1,
    '/illustrations/gift-baby-monitor.png',
    'https://listado.mercadolibre.com.co/monitor-bebe-camara-sin-wifi',
    6,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111108',
    'Esterilizador y Secador Eléctrico de Teteros',
    'Esterilizador a vapor que desinfecta y seca automáticamente teteros, chupos y piezas del extractor durante toda su etapa de lactancia.',
    'communal',
    420000,
    1,
    '/illustrations/gift-sterilizer.png',
    'https://listado.mercadolibre.com.co/esterilizador-secador-teteros',
    7,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111115',
    'Pañales Etapa 3 (6–9.5 kg / ~4–9 meses)',
    'Pañales hipoalergénicos Etapa 3 (6 a 9.5 kg) — pedimos desde etapa 3 en adelante para evitar desperdicio en recién nacido.',
    'individual',
    80000,
    5,
    '/illustrations/gift-diapers.png',
    'https://listado.mercadolibre.com.co/panales-etapa-3-huggies-o-pequenin',
    8,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111119',
    'Pañales Etapa 4 (9–12.5 kg / ~9–18 meses)',
    'Pañales Etapa 4 (9 a 12.5 kg) — la etapa que más tiempo usa el bebé; cada pack ahorro ayuda muchísimo durante su primer año y medio.',
    'individual',
    85000,
    6,
    '/illustrations/gift-diapers.png',
    'https://listado.mercadolibre.com.co/panales-etapa-4-huggies-o-pequenin',
    9,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111120',
    'Pañales Etapa 5 (12–15 kg / ~15–24m+)',
    'Pañales Etapa 5 (12 a 15 kg) — ideales para cuando empiece a caminar y dormir toda la noche sin filtraciones.',
    'individual',
    90000,
    4,
    '/illustrations/gift-diapers.png',
    'https://listado.mercadolibre.com.co/panales-etapa-5-huggies-o-pequenin',
    10,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111116',
    'Pañitos Húmedos Piel Sensible (Pack Ahorro)',
    'Toallitas sin alcohol ni fragancia a base de agua pura para cuidar su piel delicada hasta los 3 años.',
    'individual',
    55000,
    6,
    '/illustrations/gift-wipes.png',
    'https://listado.mercadolibre.com.co/panitos-humedos-agua-pura-bebe',
    11,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111121',
    'Kit Crema Antipañalitis + Aseo Diario Piel Sensible',
    'Combo práctico de crema protectora antipañalitis, jabón líquido sin lágrimas y crema hidratante suave sin fragancias fuertes.',
    'individual',
    85000,
    3,
    '/illustrations/gift-skincare.png',
    'https://listado.mercadolibre.com.co/crema-antipanalitis-shampoo-bebe',
    12,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111117',
    'Bolsas de Almacenamiento de Leche Materna',
    'Bolsitas pre-esterilizadas con doble cierre hermético libres de BPA para conservar su banco de leche.',
    'individual',
    65000,
    4,
    '/illustrations/gift-milk-bags.png',
    'https://listado.mercadolibre.com.co/bolsas-almacenamiento-leche-materna',
    13,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111122',
    'Ropita y Pijamas de Algodón Talla 3–6 meses',
    'Bodies y pijamas enterizas de algodón suave con cremallera en talla 3–6 meses (preferimos tallas desde 3m+ para que las aproveche más tiempo).',
    'individual',
    100000,
    3,
    '/illustrations/gift-clothes-3m.png',
    'https://listado.mercadolibre.com.co/ropa-bebe-algodon-3-a-6-meses',
    14,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111123',
    'Conjuntos Cómodos Talla 6–12 meses',
    'Conjuntos térmicos o de algodón transpirable talla 6–12 meses, ideales para su etapa de sentarse y explorar sin quedarse pequeños rápido.',
    'individual',
    115000,
    4,
    '/illustrations/gift-clothes-3m.png',
    'https://listado.mercadolibre.com.co/ropa-bebe-algodon-6-a-12-meses',
    15,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111124',
    'Conjuntos y Pijamas Talla 12–18 meses',
    'Ropa cómoda talla 12–18 meses en algodón suave para acompañar su gateo y primeros pasos con total libertad.',
    'individual',
    120000,
    3,
    '/illustrations/gift-clothes-12m.png',
    'https://listado.mercadolibre.com.co/ropa-bebe-algodon-12-a-18-meses',
    16,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111111',
    'Set de Teteros Anticólicos Evolutivos (5 oz y 9 oz)',
    'Set de teteros anticólicos de capacidad media y grande (5 a 9 oz con tetinas flujo 3m+) para acompañar toda su etapa de alimentación.',
    'individual',
    190000,
    1,
    '/illustrations/deco-pacifier.png',
    'https://listado.mercadolibre.com.co/set-teteros-anticolicos-avent-o-dr-browns',
    17,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111125',
    'Kit de Alimentación Complementaria BLW (Silicona)',
    'Plato con ventosa en silicona grado alimenticio, bowl, babero recogemigas, vaso con pitillo y cucharitas suaves desde los 6 meses hasta los 3 años.',
    'individual',
    120000,
    1,
    '/illustrations/gift-highchair.png',
    'https://listado.mercadolibre.com.co/set-alimentacion-complementaria-silicona-blw',
    18,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111126',
    'Cojín de Lactancia y Soporte (3 en 1)',
    'Cojín ergonómico multiusos que apoya la lactancia, el tiempo boca abajo (tummy time) y los primeros intentos para sentarse.',
    'individual',
    130000,
    1,
    '/illustrations/gift-nursing-pillow.png',
    'https://listado.mercadolibre.com.co/cojin-de-lactancia-ergonomico',
    19,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111127',
    'Termo de Comida + Dispensador de Leche en Polvo',
    'Termo térmico en acero inoxidable para agua o papillas junto con dosificador por niveles para paseos y citas médicas hasta los 3 años.',
    'individual',
    100000,
    1,
    '/illustrations/gift-thermos-set.png',
    'https://listado.mercadolibre.com.co/termo-papilla-bebe-dispensador-leche',
    20,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'Bañera Plegable Evolutiva con Soporte + Toallón',
    'Bañera amplia plegable (0 a 24 meses) con hamaca desmontable y toallón grande con capucha que no se queda pequeña a los 4 meses.',
    'individual',
    180000,
    1,
    '/illustrations/gift-skincare.png',
    'https://listado.mercadolibre.com.co/banera-plegable-bebe-con-soporte',
    21,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111114',
    'Kit de Salud, Botiquín e Higiene (0–3 años)',
    'Termómetro digital confiable, aspirador nasal suave, lima/cortauñas eléctrico de seguridad y cepillito para usar desde bebé hasta preescolar.',
    'individual',
    185000,
    1,
    '/illustrations/gift-nursery-kit.png',
    'https://listado.mercadolibre.com.co/kit-salud-cuidado-bebe-termometro-aspirador',
    22,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    'Juego de Sábanas para Corral/Cuna + Cobija Antialérgica',
    'Sábanas ajustables en algodón hipoalergénico para corral o cuna estándar con cobija suave térmica para acompañar su descanso por años.',
    'individual',
    130000,
    2,
    '/illustrations/gift-crib.png',
    'https://listado.mercadolibre.com.co/juego-sabanas-corral-cuna-cobija-bebe',
    23,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111128',
    'Tapete Plegable de Gateo XPE Antigolpes (200×180 cm)',
    'Alfombra acolchada impermeable y térmica fácil de limpiar que protege del frío del piso desde tummy time y gateo hasta los 4 años.',
    'individual',
    160000,
    1,
    '/illustrations/deco-blocks.png',
    'https://listado.mercadolibre.com.co/tapete-plegable-gateo-xpe-200x180',
    24,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111112',
    'Gimnasio de Estimulación con Piano (2m–18m)',
    'Tapete sensorial con arcos de juego, espejo seguro y piano musical desmontable que crece con él desde pataditas hasta jugar sentado.',
    'individual',
    250000,
    1,
    '/illustrations/deco-rattle.png',
    'https://listado.mercadolibre.com.co/gimnasio-piano-pataditas-bebe',
    25,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111129',
    'Silla Mecedora / Vibradora Evolutiva (hasta 18 kg)',
    'Silla descansadora evolutiva con barra de juguetes desmontable que luego se convierte en sillita infantil hasta los 18 kg.',
    'individual',
    280000,
    1,
    '/illustrations/baby-cloud.png',
    'https://listado.mercadolibre.com.co/silla-mecedora-vibradora-evolutiva-bebe',
    26,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111130',
    'Humidificador + Máquina de Ruido Blanco',
    'Humidificador ultrasónico de vapor frío con máquina de ruido blanco para cuidar sus vías respiratorias y favorecer siestas profundas hasta la infancia.',
    'individual',
    170000,
    1,
    '/illustrations/gift-baby-monitor.png',
    'https://listado.mercadolibre.com.co/humidificador-vapor-frio-ruido-blanco-bebe',
    27,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111110',
    'Portabebés Ergonómico / Fular Evolutivo (3m–24m)',
    'Canguro o portabebés ergonómico transpirable que respeta la postura natural en M de su cadera para paseos ligeros hasta los 2 años.',
    'individual',
    240000,
    1,
    '/illustrations/deco-booties.png',
    'https://listado.mercadolibre.com.co/portabebes-ergonomico-evolutivo',
    28,
    true
  )
on conflict (id) do update set
  title = excluded.title,
  description = excluded.description,
  category = excluded.category,
  target_amount = excluded.target_amount,
  max_units = excluded.max_units,
  image_url = excluded.image_url,
  reference_url = excluded.reference_url,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- Desactivar sin borrar los ítems antiguos centrados en recién nacido para conservar integridad referencial
update public.gifts
set is_active = false
where id in (
  '11111111-1111-4111-8111-111111111104',
  '11111111-1111-4111-8111-111111111113'
);
