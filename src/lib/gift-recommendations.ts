export interface GiftSuggestionLink {
  label: string;
  subtitle: string;
  url: string;
}

export const CURATED_GIFT_SUGGESTIONS: Record<string, GiftSuggestionLink[]> = {
  // 1. Coche de Paseo Clásico
  '11111111-1111-4111-8111-111111111101': [
    {
      label: 'Graco Modes Nest Travel System',
      subtitle: 'Asiento reversible que acerca al bebé + silla de carro incluida',
      url: 'https://www.amazon.com/s?k=Graco+Modes+Nest+Travel+System',
    },
    {
      label: 'Chicco Bravo 3-in-1 Trio',
      subtitle: 'Plegado rápido con una sola mano y suspensión suave',
      url: 'https://www.amazon.com/s?k=Chicco+Bravo+3+in+1+Trio+Travel+System',
    },
  ],
  // 2. Cuna Colecho de Madera
  '11111111-1111-4111-8111-111111111102': [
    {
      label: 'Chicco Next2Me / Colecho Respirable',
      subtitle: 'Altura ajustable junto a la cama y malla lateral transpirable',
      url: 'https://www.amazon.com/s?k=Chicco+Next2Me+Bedside+Bassinet',
    },
    {
      label: 'Cuna Colecho de Madera Natural',
      subtitle: 'Madera cálida con colchón firme certificado para recién nacido',
      url: 'https://www.amazon.com/s?k=wooden+baby+bedside+sleeper+bassinet',
    },
  ],
  // 3. Silla de Carro Evolutiva
  '11111111-1111-4111-8111-111111111103': [
    {
      label: 'Graco 4Ever DLX 4-in-1',
      subtitle: 'Acompaña desde recién nacido hasta los 10 años en un solo asiento',
      url: 'https://www.amazon.com/s?k=Graco+4Ever+DLX+4+in+1+Car+Seat',
    },
    {
      label: 'Chicco KeyFit 35 Infant Seat',
      subtitle: 'Calificación top en seguridad e instalación fácil con base',
      url: 'https://www.amazon.com/s?k=Chicco+KeyFit+35+Infant+Car+Seat',
    },
  ],
  // 4. Canasta de Bienvenida y Pañalera
  '11111111-1111-4111-8111-111111111104': [
    {
      label: 'Parker Baby Diaper Caddy',
      subtitle: 'Organizador de pañales portátil para cuarto y sala',
      url: 'https://www.amazon.com/s?k=Parker+Baby+Diaper+Caddy+Organizer',
    },
  ],
  // 5. Kit de Baño y Cuidado Tierno
  '11111111-1111-4111-8111-111111111105': [
    {
      label: 'Skip Hop Moby Smart Sling Tub',
      subtitle: 'Bañera evolutiva de 3 etapas con soporte suave antideslizante',
      url: 'https://www.amazon.com/s?k=Skip+Hop+Moby+Smart+Sling+Baby+Bathtub',
    },
  ],
  // 6. Juego de Sábanas y Cobijas de Nubes
  '11111111-1111-4111-8111-111111111106': [
    {
      label: 'HALO 100% Cotton SleepSack Swaddle',
      subtitle: 'Saco seguro para dormir sin cobijas sueltas en la cuna',
      url: 'https://www.amazon.com/s?k=HALO+100+Cotton+SleepSack+Swaddle+Newborn',
    },
  ],
  // 7. Extractor de Leche Eléctrico Motorizado
  '11111111-1111-4111-8111-111111111107': [
    {
      label: 'Spectra S1 Plus (Grado Hospitalario)',
      subtitle: '#1 recomendado por asesoras: batería recargable, silencioso y alta extracción',
      url: 'https://www.amazon.com/s?k=Spectra+S1+Plus+Electric+Breast+Pump',
    },
    {
      label: 'Momcozy M5 (Manos Libres Portátil)',
      subtitle: '#1 calidad-precio portátil: sin cables, discreto dentro del brasier',
      url: 'https://www.amazon.com/s?k=Momcozy+M5+Wearable+Breast+Pump',
    },
    {
      label: 'Medela Freestyle Hands-Free',
      subtitle: 'Motor liviano de bolsillo con copas anatómicas recolectoras',
      url: 'https://www.amazon.com/s?k=Medela+Freestyle+Hands+Free+Breast+Pump',
    },
  ],
  // 8. Esterilizador y Secador Eléctrico de Teteros
  '11111111-1111-4111-8111-111111111108': [
    {
      label: 'Baby Brezza Sterilizer & Dryer Advanced',
      subtitle: 'Elimina el 99.9% de gérmenes con vapor y seca con aire filtrado HEPA',
      url: 'https://www.amazon.com/s?k=Baby+Brezza+Bottle+Sterilizer+and+Dryer+Advanced',
    },
    {
      label: "Dr. Brown's Clean Steam Sterilizer",
      subtitle: 'Gran capacidad para 6 teteros y piezas de extractor a la vez',
      url: 'https://www.amazon.com/s?k=Dr+Browns+Clean+Steam+Baby+Bottle+Sterilizer+and+Dryer',
    },
  ],
  // 9. Monitor de Bebé con Cámara 5" sin Wi-Fi
  '11111111-1111-4111-8111-111111111109': [
    {
      label: 'HelloBaby HB6550 (Pantalla 5")',
      subtitle: 'Conexión privada sin Wi-Fi, visión nocturna y giro remoto',
      url: 'https://www.amazon.com/s?k=HelloBaby+5+Inch+Baby+Monitor+HB6550',
    },
    {
      label: 'Infant Optics DXR-8 PRO',
      subtitle: 'Reducción activa de ruido de fondo y lente intercambiable',
      url: 'https://www.amazon.com/s?k=Infant+Optics+DXR-8+PRO+Baby+Monitor',
    },
  ],
  // 10. Portabebés Ergonómico Evolutivo
  '11111111-1111-4111-8111-111111111110': [
    {
      label: 'Ergobaby Omni Breeze',
      subtitle: 'Malla 100% transpirable en posición ergonómica M (desde recién nacido)',
      url: 'https://www.amazon.com/s?k=Ergobaby+Omni+Breeze+Baby+Carrier',
    },
    {
      label: 'Boba Wrap Fular Elástico',
      subtitle: 'Suave y acogedor para los primeros 3 meses pegadito al pecho',
      url: 'https://www.amazon.com/s?k=Boba+Baby+Wrap+Carrier',
    },
  ],
  // 11. Set de Teteros Anticólicos
  '11111111-1111-4111-8111-111111111111': [
    {
      label: "Dr. Brown's Natural Flow Options+",
      subtitle: '#1 recomendado por pediatras para prevenir cólicos, gases y reflujo',
      url: 'https://www.amazon.com/s?k=Dr+Browns+Natural+Flow+Anti+Colic+Options+Plus+Gift+Set',
    },
    {
      label: 'Philips Avent Natural Response',
      subtitle: 'Tetina de flujo natural (como el pecho) y súper fácil de lavar',
      url: 'https://www.amazon.com/s?k=Philips+Avent+Natural+Response+Baby+Bottle+Gift+Set',
    },
  ],
  // 12. Gimnasio de Estimulación Temprana con Piano
  '11111111-1111-4111-8111-111111111112': [
    {
      label: 'Fisher-Price Glow & Grow Kick & Play Piano',
      subtitle: 'Piano desmontable con luces y música para estimular pataditas y tummy time',
      url: 'https://www.amazon.com/s?k=Fisher-Price+Glow+and+Grow+Kick+and+Play+Piano+Gym',
    },
    {
      label: 'The Lovevery Play Gym',
      subtitle: 'Arcos de madera orgánica Montessori con zonas de desarrollo por etapas',
      url: 'https://www.amazon.com/s?k=Lovevery+Play+Gym+Baby',
    },
  ],
  // 13. Kit de Juguetes de Estimulación Sensorial (0-12 meses)
  '11111111-1111-4111-8111-111111111113': [
    {
      label: 'Tarjetas Alto Contraste + Sonajeros Montessori',
      subtitle: 'Estimulación visual temprana (blanco/negro) y agarre sensorial',
      url: 'https://www.amazon.com/s?k=High+Contrast+Newborn+Sensory+Toys+Montessori+0-6+months',
    },
    {
      label: 'Set de Bloques Suaves y Mordedores BPA-Free',
      subtitle: 'Texturas seguras para explorar con manos y encías',
      url: 'https://www.amazon.com/s?k=Montessori+Baby+Sensory+Toys+Soft+Blocks+Teethers',
    },
  ],
  // 14. Kit de Salud, Higiene y Cuidado Recién Nacido
  '11111111-1111-4111-8111-111111111114': [
    {
      label: 'FridaBaby Ultimate Baby Kit',
      subtitle: 'Incluye aspirador nasal NoseFrida, cortauñas seguro, termómetro y alivio de gases',
      url: 'https://www.amazon.com/s?k=FridaBaby+Ultimate+Baby+Kit',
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
