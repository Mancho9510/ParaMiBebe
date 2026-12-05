export interface GiftSuggestionLink {
  label: string;
  subtitle: string;
  url: string;
  store?: 'Amazon' | 'MercadoLibre CO';
}

export const CURATED_GIFT_SUGGESTIONS: Record<string, GiftSuggestionLink[]> = {
  // 1. Coche de Paseo Clásico
  '11111111-1111-4111-8111-111111111101': [
    {
      label: 'Graco Modes Nest Travel System',
      subtitle: 'Asiento reversible que acerca al bebé + silla de carro incluida',
      url: 'https://www.amazon.com/s?k=Graco+Modes+Nest+Travel+System',
      store: 'Amazon',
    },
    {
      label: 'Chicco Bravo 3-in-1 Trio',
      subtitle: 'Plegado rápido con una sola mano y suspensión suave',
      url: 'https://www.amazon.com/s?k=Chicco+Bravo+3+in+1+Trio+Travel+System',
      store: 'Amazon',
    },
    {
      label: 'Coches Travel System en Colombia',
      subtitle: 'Compra local en pesos con envío rápido',
      url: 'https://listado.mercadolibre.com.co/coche-bebe-travel-system-graco-chicco',
      store: 'MercadoLibre CO',
    },
  ],
  // 2. Cuna Colecho de Madera
  '11111111-1111-4111-8111-111111111102': [
    {
      label: 'Chicco Next2Me / Colecho Respirable',
      subtitle: 'Altura ajustable junto a la cama y malla lateral transpirable',
      url: 'https://www.amazon.com/s?k=Chicco+Next2Me+Bedside+Bassinet',
      store: 'Amazon',
    },
    {
      label: 'Cuna Colecho de Madera Natural',
      subtitle: 'Madera cálida con colchón firme certificado para recién nacido',
      url: 'https://www.amazon.com/s?k=wooden+baby+bedside+sleeper+bassinet',
      store: 'Amazon',
    },
    {
      label: 'Cunas Colecho en Colombia',
      subtitle: 'Opciones nacionales e importadas en MercadoLibre',
      url: 'https://listado.mercadolibre.com.co/cuna-colecho-bebe-madera',
      store: 'MercadoLibre CO',
    },
  ],
  // 3. Silla de Carro Evolutiva
  '11111111-1111-4111-8111-111111111103': [
    {
      label: 'Graco 4Ever DLX 4-in-1',
      subtitle: 'Acompaña desde recién nacido hasta los 10 años en un solo asiento',
      url: 'https://www.amazon.com/s?k=Graco+4Ever+DLX+4+in+1+Car+Seat',
      store: 'Amazon',
    },
    {
      label: 'Chicco KeyFit 35 Infant Seat',
      subtitle: 'Calificación top en seguridad e instalación fácil con base',
      url: 'https://www.amazon.com/s?k=Chicco+KeyFit+35+Infant+Car+Seat',
      store: 'Amazon',
    },
    {
      label: 'Sillas de Carro Isofix Colombia',
      subtitle: 'Modelos certificados disponibles localmente',
      url: 'https://listado.mercadolibre.com.co/silla-carro-bebe-evolutiva-isofix',
      store: 'MercadoLibre CO',
    },
  ],
  // 4. Canasta de Bienvenida y Pañalera
  '11111111-1111-4111-8111-111111111104': [
    {
      label: 'Parker Baby Diaper Caddy',
      subtitle: 'Organizador de pañales portátil para cuarto y sala',
      url: 'https://www.amazon.com/s?k=Parker+Baby+Diaper+Caddy+Organizer',
      store: 'Amazon',
    },
    {
      label: 'Canastas y Pañaleras Colombia',
      subtitle: 'Mochilas pañaleras y organizadores locales',
      url: 'https://listado.mercadolibre.com.co/organizador-panales-bebe-canasta',
      store: 'MercadoLibre CO',
    },
  ],
  // 5. Kit de Baño y Cuidado Tierno
  '11111111-1111-4111-8111-111111111105': [
    {
      label: 'Skip Hop Moby Smart Sling Tub',
      subtitle: 'Bañera evolutiva de 3 etapas con soporte suave antideslizante',
      url: 'https://www.amazon.com/s?k=Skip+Hop+Moby+Smart+Sling+Baby+Bathtub',
      store: 'Amazon',
    },
    {
      label: 'Bañera Ergonómica y Toalla Capucha',
      subtitle: 'Opciones con termómetro y malla de soporte',
      url: 'https://listado.mercadolibre.com.co/banera-ergonomica-bebe-recien-nacido',
      store: 'MercadoLibre CO',
    },
  ],
  // 6. Juego de Sábanas y Cobijas de Nubes
  '11111111-1111-4111-8111-111111111106': [
    {
      label: 'HALO 100% Cotton SleepSack Swaddle',
      subtitle: 'Saco seguro para dormir sin cobijas sueltas en la cuna',
      url: 'https://www.amazon.com/s?k=HALO+100+Cotton+SleepSack+Swaddle+Newborn',
      store: 'Amazon',
    },
    {
      label: 'Sábanas y Swaddles Algodón Colombia',
      subtitle: 'Juegos hipoalergénicos en tonos pastel',
      url: 'https://listado.mercadolibre.com.co/sabanas-cuna-bebe-algodon-swaddle',
      store: 'MercadoLibre CO',
    },
  ],
  // 7. Extractor de Leche Eléctrico Motorizado
  '11111111-1111-4111-8111-111111111107': [
    {
      label: 'Spectra S1 Plus (Grado Hospitalario)',
      subtitle: '#1 recomendado por asesoras: batería recargable, silencioso y alta extracción',
      url: 'https://www.amazon.com/s?k=Spectra+S1+Plus+Electric+Breast+Pump',
      store: 'Amazon',
    },
    {
      label: 'Momcozy M5 (Manos Libres Portátil)',
      subtitle: '#1 calidad-precio portátil: sin cables, discreto dentro del brasier',
      url: 'https://www.amazon.com/s?k=Momcozy+M5+Wearable+Breast+Pump',
      store: 'Amazon',
    },
    {
      label: 'Medela Freestyle Hands-Free',
      subtitle: 'Motor liviano de bolsillo con copas anatómicas recolectoras',
      url: 'https://www.amazon.com/s?k=Medela+Freestyle+Hands+Free+Breast+Pump',
      store: 'Amazon',
    },
    {
      label: 'Extractores Eléctricos en Colombia',
      subtitle: 'Spectra, Momcozy y Medela disponibles en el país',
      url: 'https://listado.mercadolibre.com.co/extractor-leche-electrico-manos-libres',
      store: 'MercadoLibre CO',
    },
  ],
  // 8. Esterilizador y Secador Eléctrico de Teteros
  '11111111-1111-4111-8111-111111111108': [
    {
      label: 'Baby Brezza Sterilizer & Dryer Advanced',
      subtitle: 'Elimina el 99.9% de gérmenes con vapor y seca con aire filtrado HEPA',
      url: 'https://www.amazon.com/s?k=Baby+Brezza+Bottle+Sterilizer+and+Dryer+Advanced',
      store: 'Amazon',
    },
    {
      label: "Dr. Brown's Clean Steam Sterilizer",
      subtitle: 'Gran capacidad para 6 teteros y piezas de extractor a la vez',
      url: 'https://www.amazon.com/s?k=Dr+Browns+Clean+Steam+Baby+Bottle+Sterilizer+and+Dryer',
      store: 'Amazon',
    },
    {
      label: 'Esterilizador y Secador en Colombia',
      subtitle: 'Envío nacional en MercadoLibre Colombia',
      url: 'https://listado.mercadolibre.com.co/esterilizador-secador-teteros-electrico',
      store: 'MercadoLibre CO',
    },
  ],
  // 9. Monitor de Bebé con Cámara 5" sin Wi-Fi
  '11111111-1111-4111-8111-111111111109': [
    {
      label: 'HelloBaby HB6550 (Pantalla 5")',
      subtitle: 'Conexión privada sin Wi-Fi, visión nocturna y giro remoto',
      url: 'https://www.amazon.com/s?k=HelloBaby+5+Inch+Baby+Monitor+HB6550',
      store: 'Amazon',
    },
    {
      label: 'Infant Optics DXR-8 PRO',
      subtitle: 'Reducción activa de ruido de fondo y lente intercambiable',
      url: 'https://www.amazon.com/s?k=Infant+Optics+DXR-8+PRO+Baby+Monitor',
      store: 'Amazon',
    },
    {
      label: 'Monitores HelloBaby / VTech Colombia',
      subtitle: 'Monitores con pantalla privada sin Wi-Fi',
      url: 'https://listado.mercadolibre.com.co/monitor-bebe-camara-hellobaby-sin-wifi',
      store: 'MercadoLibre CO',
    },
  ],
  // 10. Portabebés Ergonómico Evolutivo
  '11111111-1111-4111-8111-111111111110': [
    {
      label: 'Ergobaby Omni Breeze',
      subtitle: 'Malla 100% transpirable en posición ergonómica M (desde recién nacido)',
      url: 'https://www.amazon.com/s?k=Ergobaby+Omni+Breeze+Baby+Carrier',
      store: 'Amazon',
    },
    {
      label: 'Boba Wrap Fular Elástico',
      subtitle: 'Suave y acogedor para los primeros 3 meses pegadito al pecho',
      url: 'https://www.amazon.com/s?k=Boba+Baby+Wrap+Carrier',
      store: 'Amazon',
    },
    {
      label: 'Cargadores Ergonómicos Colombia',
      subtitle: 'Opciones transpirables Ergobaby y fulares locales',
      url: 'https://listado.mercadolibre.com.co/portabebe-ergonomico-ergobaby',
      store: 'MercadoLibre CO',
    },
  ],
  // 11. Set de Teteros Anticólicos
  '11111111-1111-4111-8111-111111111111': [
    {
      label: "Dr. Brown's Natural Flow Options+",
      subtitle: '#1 recomendado por pediatras para prevenir cólicos, gases y reflujo',
      url: 'https://www.amazon.com/s?k=Dr+Browns+Natural+Flow+Anti+Colic+Options+Plus+Gift+Set',
      store: 'Amazon',
    },
    {
      label: 'Philips Avent Natural Response',
      subtitle: 'Tetina de flujo natural (como el pecho) y súper fácil de lavar',
      url: 'https://www.amazon.com/s?k=Philips+Avent+Natural+Response+Baby+Bottle+Gift+Set',
      store: 'Amazon',
    },
    {
      label: "Sets Dr. Brown's / Avent en Colombia",
      subtitle: 'Disponibles en sets recién nacido en pesos',
      url: 'https://listado.mercadolibre.com.co/set-teteros-anticolicos-dr-browns-avent',
      store: 'MercadoLibre CO',
    },
  ],
  // 12. Gimnasio de Estimulación Temprana con Piano
  '11111111-1111-4111-8111-111111111112': [
    {
      label: 'Fisher-Price Glow & Grow Kick & Play Piano',
      subtitle: 'Piano desmontable con luces y música para estimular pataditas y tummy time',
      url: 'https://www.amazon.com/s?k=Fisher-Price+Glow+and+Grow+Kick+and+Play+Piano+Gym',
      store: 'Amazon',
    },
    {
      label: 'The Lovevery Play Gym',
      subtitle: 'Arcos de madera orgánica Montessori con zonas de desarrollo por etapas',
      url: 'https://www.amazon.com/s?k=Lovevery+Play+Gym+Baby',
      store: 'Amazon',
    },
    {
      label: 'Gimnasio Piano Pataditas Colombia',
      subtitle: 'Fisher-Price original en tienda local',
      url: 'https://listado.mercadolibre.com.co/gimnasio-bebe-piano-pataditas-fisher-price',
      store: 'MercadoLibre CO',
    },
  ],
  // 13. Kit de Juguetes de Estimulación Sensorial (0-12 meses)
  '11111111-1111-4111-8111-111111111113': [
    {
      label: 'Tarjetas Alto Contraste + Sonajeros Montessori',
      subtitle: 'Estimulación visual temprana (blanco/negro) y agarre sensorial',
      url: 'https://www.amazon.com/s?k=High+Contrast+Newborn+Sensory+Toys+Montessori+0-6+months',
      store: 'Amazon',
    },
    {
      label: 'Set de Bloques Suaves y Mordedores BPA-Free',
      subtitle: 'Texturas seguras para explorar con manos y encías',
      url: 'https://www.amazon.com/s?k=Montessori+Baby+Sensory+Toys+Soft+Blocks+Teethers',
      store: 'Amazon',
    },
    {
      label: 'Juguetes Estimulación Sensorial Colombia',
      subtitle: 'Tarjetas alto contraste y sonajeros suaves',
      url: 'https://listado.mercadolibre.com.co/juguetes-estimulacion-sensorial-recien-nacido',
      store: 'MercadoLibre CO',
    },
  ],
  // 14. Kit de Salud, Higiene y Cuidado Recién Nacido
  '11111111-1111-4111-8111-111111111114': [
    {
      label: 'FridaBaby Ultimate Baby Kit',
      subtitle: 'Incluye aspirador nasal NoseFrida, cortauñas seguro, termómetro y alivio de gases',
      url: 'https://www.amazon.com/s?k=FridaBaby+Ultimate+Baby+Kit',
      store: 'Amazon',
    },
    {
      label: 'Kit FridaBaby / Cuidado RN en Colombia',
      subtitle: 'Aspirador nasal y kit de botiquín disponibles localmente',
      url: 'https://listado.mercadolibre.com.co/kit-cuidado-bebe-fridababy-aspirador-nasal',
      store: 'MercadoLibre CO',
    },
  ],
  // 15. Pañales Etapa RN / Etapa 1 (Pack)
  '11111111-1111-4111-8111-111111111115': [
    {
      label: 'Huggies Natural Care / Winny Gold RN-E1',
      subtitle: 'Suaves, transpirables e hipoalergénicos para piel de recién nacido',
      url: 'https://listado.mercadolibre.com.co/panales-huggies-natural-care-rn',
      store: 'MercadoLibre CO',
    },
    {
      label: 'Pampers Swaddlers Newborn / Size 1',
      subtitle: 'Indicador de humedad y ajuste suave en el ombligo',
      url: 'https://www.amazon.com/s?k=Pampers+Swaddlers+Newborn+Size+1',
      store: 'Amazon',
    },
  ],
  // 16. Pañitos Húmedos Piel Sensible
  '11111111-1111-4111-8111-111111111116': [
    {
      label: 'WaterWipes / Huggies Puro y Natural',
      subtitle: '99% agua pura, sin fragancias ni alcohol para evitar irritaciones',
      url: 'https://listado.mercadolibre.com.co/panitos-humedos-waterwipes-o-huggies',
      store: 'MercadoLibre CO',
    },
    {
      label: 'WaterWipes Sensitive Baby Wipes Pack',
      subtitle: 'Aprobados por dermatólogos para recién nacidos',
      url: 'https://www.amazon.com/s?k=WaterWipes+Sensitive+Baby+Wipes',
      store: 'Amazon',
    },
  ],
  // 17. Bolsas de Almacenamiento de Leche Materna
  '11111111-1111-4111-8111-111111111117': [
    {
      label: 'Bolsas Lansinoh / Medela (Colombia)',
      subtitle: 'Doble cierre anti-derrames, pre-esterilizadas y libres de BPA',
      url: 'https://listado.mercadolibre.com.co/bolsas-almacenamiento-leche-materna-lansinoh',
      store: 'MercadoLibre CO',
    },
    {
      label: 'Lansinoh Breastmilk Storage Bags',
      subtitle: 'Las favoritas para congelar y organizar banco de leche',
      url: 'https://www.amazon.com/s?k=Lansinoh+Breastmilk+Storage+Bags',
      store: 'Amazon',
    },
  ],
};

export function getGiftSuggestions(
  giftId: string,
  fallbackUrl: string | null,
): GiftSuggestionLink[] {
  const curated = CURATED_GIFT_SUGGESTIONS[giftId];
  if (curated && curated.length > 0) {
    return curated;
  }
  if (fallbackUrl) {
    return [
      {
        label: 'Ver referencia sugerida',
        subtitle: 'Opción recomendada por los papás',
        url: fallbackUrl,
      },
    ];
  }
  return [];
}
