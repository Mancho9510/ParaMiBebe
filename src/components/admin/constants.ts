import type { AdminDashboardPayload } from '@/lib/types';

export interface AdminDashboardProps {
  initialAuthenticated: boolean;
  initialData: AdminDashboardPayload | null;
}

export type AdminTab = 'guests' | 'invitees' | 'mural' | 'gifts' | 'groups' | 'settings';

export const PRESET_ILLUSTRATIONS = [
  { label: 'Moisés / Coche', value: '/illustrations/gift-stroller.png' },
  { label: 'Colecho / Corral', value: '/illustrations/gift-crib.png' },
  { label: 'Silla de Carro', value: '/illustrations/gift-carseat.png' },
  { label: 'Extractor de Leche', value: '/illustrations/gift-breast-pump.png' },
  { label: 'Silla de Comer', value: '/illustrations/gift-highchair.png' },
  { label: 'Monitor de Bebé', value: '/illustrations/gift-baby-monitor.png' },
  { label: 'Esterilizador', value: '/illustrations/gift-sterilizer.png' },
  { label: 'Pañales', value: '/illustrations/gift-diapers.png' },
  { label: 'Pañitos Húmedos', value: '/illustrations/gift-wipes.png' },
  { label: 'Cuidado y Aseo', value: '/illustrations/gift-skincare.png' },
  { label: 'Bolsas de Leche', value: '/illustrations/gift-milk-bags.png' },
  { label: 'Ropita 3–12m', value: '/illustrations/gift-clothes-3m.png' },
  { label: 'Ropita 12–18m', value: '/illustrations/gift-clothes-12m.png' },
  { label: 'Cojín Lactancia', value: '/illustrations/gift-nursing-pillow.png' },
  { label: 'Termo + Dispensador', value: '/illustrations/gift-thermos-set.png' },
  { label: 'Canasta / Kit', value: '/illustrations/gift-nursery-kit.png' },
  { label: 'Sonajero Acuarela', value: '/illustrations/deco-rattle.png' },
  { label: 'Cubos Acuarela', value: '/illustrations/deco-blocks.png' },
  { label: 'Chupo Acuarela', value: '/illustrations/deco-pacifier.png' },
  { label: 'Boticas Acuarela', value: '/illustrations/deco-booties.png' },
  { label: 'Bebé en Nube', value: '/illustrations/baby-cloud.png' },
  { label: 'Cigüeña', value: '/illustrations/stork-frame-1.png' },
];

export const DELIVERY_LABELS: Record<string, string> = {
  nequi_llave: 'Llave / Nequi',
  in_person: 'En persona',
  envelope: 'En sobre',
  buy_directly: 'Compra directa',
};
