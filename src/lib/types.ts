export type GiftCategory = 'communal' | 'individual';

export type GiftMode = 'communal' | 'individual' | 'envelope' | 'other' | 'none';

export type DeliveryMethod = 'nequi_llave' | 'in_person' | 'envelope' | 'buy_directly';

export type ContributionStatus = 'pending' | 'confirmed';

export type GroupMemberRole = 'adult' | 'child';

export interface GroupMember {
  id: string;
  name: string;
  role: GroupMemberRole;
}

export interface PublicGroupMemberStatus {
  id: string;
  name: string;
  role: GroupMemberRole;
  confirmedByFirstName: string | null;
  confirmedRsvpId: string | null;
}

export type FamilyConflictCode =
  | 'GROUP_FULL'
  | 'GROUP_SEATS_EXCEEDED'
  | 'MEMBERS_ALREADY_CONFIRMED'
  | 'DUPLICATE_PHONE'
  | 'NAME_OVERLAP';

/** Configuración privada completa en base de datos */
export interface EventSettings {
  id: string;
  babyName: string;
  parentsNames: string;
  invitationPhrase: string;
  eventDate: string | null;
  eventTimeLabel: string;
  locationName: string;
  locationAddress: string;
  mapsUrl: string;
  nequiNumber: string;
  nequiQrUrl?: string;
  llaveBreB: string;
  whatsappContact: string;
  communalShortfallNote: string;
  updatedAt: string;
}

/** Grupo personalizado de invitación */
export interface InvitationGroup {
  id: string;
  slug: string;
  groupName: string;
  customMessage: string;
  reservedSeats: number;
  members?: GroupMember[];
  createdAt: string;
}

/** Registro interno de regalo */
export interface GiftRecord {
  id: string;
  title: string;
  description: string;
  category: GiftCategory;
  targetAmount: number;
  maxUnits?: number;
  imageUrl: string;
  referenceUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

/** Registro privado de confirmación RSVP (contiene PII, NUNCA sale al cliente público) */
export interface PrivateRsvp {
  id: string;
  guestName: string;
  guestPhone: string;
  attending: boolean;
  alreadyRegisteredByFamily?: boolean;
  confirmedMemberIds?: string[];
  adultsCount: number;
  childrenCount: number;
  companionsNotes: string | null;
  groupSlug: string | null;
  giftMode: GiftMode;
  selectedGiftId: string | null;
  customGiftNote: string | null;
  dedicationMessage: string | null;
  showDedicationPublicly: boolean;
  publicDisplayAlias: string | null;
  createdAt: string;
}

export interface CommunalAllocationInput {
  giftId: string;
  amount: number;
}

export interface CommunalAllocationResult {
  giftId: string;
  giftTitle: string;
  amount: number;
}

/** Registro privado de aporte/reserva (contiene PII, NUNCA sale al cliente público) */
export interface PrivateContribution {
  id: string;
  giftId: string;
  rsvpId: string | null;
  contributorName: string;
  contributorPhone: string;
  amount: number;
  deliveryMethod: DeliveryMethod;
  status: ContributionStatus;
  createdAt: string;
}

export interface DatabaseState {
  settings: EventSettings;
  groups: InvitationGroup[];
  gifts: GiftRecord[];
  rsvps: PrivateRsvp[];
  contributions: PrivateContribution[];
}

/** Proyección pública 100% libre de PII */
export interface PublicEventSettings {
  babyName: string;
  parentsNames: string;
  invitationPhrase: string;
  eventDate: string | null;
  eventTimeLabel: string;
  locationName: string;
  locationAddress: string;
  mapsUrl: string;
  nequiNumber: string;
  nequiQrUrl?: string;
  llaveBreB: string;
  whatsappContact: string;
  communalShortfallNote: string;
}

export interface PublicGroupConfirmedEntry {
  id: string;
  primaryFirstName: string;
  attending: boolean;
  alreadyRegisteredByFamily: boolean;
  seatsCount: number;
  companionNames: string[];
  confirmedMemberIds: string[];
  createdAt: string;
}

export interface PublicGroupGreeting {
  slug: string;
  groupName: string;
  customMessage: string;
  reservedSeats: number;
  confirmedSeatsCount: number;
  remainingSeats: number;
  members: PublicGroupMemberStatus[];
  confirmedEntries: PublicGroupConfirmedEntry[];
}

export interface PublicGift {
  id: string;
  title: string;
  description: string;
  category: GiftCategory;
  targetAmount: number;
  imageUrl: string;
  referenceUrl: string | null;
  sortOrder: number;
  collectedAmount: number;
  remainingAmount: number;
  progressPercent: number;
  contributorsCount: number;
  hasContributors: boolean;
  isReserved: boolean;
  maxUnits: number;
  reservedUnits: number;
  remainingUnits: number;
}

export interface PublicWish {
  id: string;
  displayAlias: string;
  message: string;
  createdAt: string;
}

export interface PublicBootstrapPayload {
  settings: PublicEventSettings;
  group: PublicGroupGreeting | null;
  gifts: PublicGift[];
  wishes: PublicWish[];
  stats: {
    confirmedFamiliesCount: number;
    wishesCount: number;
  };
}

export interface AdminDashboardPayload {
  settings: EventSettings;
  groups: InvitationGroup[];
  gifts: GiftRecord[];
  rsvps: PrivateRsvp[];
  contributions: PrivateContribution[];
  storageMode: 'supabase' | 'local-json';
  usingDefaultPassword: boolean;
}
