import type { DeliveryMethod, PublicBootstrapPayload } from '@/lib/types';

export interface RsvpWizardProps {
  initialData: PublicBootstrapPayload;
  startInLookupMode?: boolean;
  onGuestSessionSaved?: (info: { firstName: string } | null) => void;
  isTransitioning: boolean;
  onCloudTransition: (onMidpoint: () => void) => void;
  onRefreshData: () => Promise<void>;
  onBackToIntro: () => void;
  onViewMural?: () => void;
}

export const MAX_BASKET_ITEMS = 15;

export const DELIVERY_LABELS_SHORT: Record<DeliveryMethod, string> = {
  nequi_llave: 'Llave / Nequi',
  in_person: 'En persona',
  envelope: 'En sobre',
  buy_directly: 'Compra directa',
};

export type GiftTab = 'communal' | 'individual' | 'envelope' | 'other';

export interface CommunalCartEntry {
  amount: number;
  deliveryMethod: DeliveryMethod;
  overflowTarget: string;
}

export const STEPS = [
  { id: 1, title: 'Tus datos' },
  { id: 2, title: 'Asistencia' },
  { id: 3, title: 'Regalo' },
  { id: 4, title: 'Dedicatoria' },
];

export const EDIT_STEPS = [
  { id: 3, title: 'Tus regalos' },
  { id: 4, title: 'Dedicatoria' },
];
