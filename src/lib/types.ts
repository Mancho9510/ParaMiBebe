export type GiftCategory = 'communal' | 'individual';

export type GiftMode = 'communal' | 'individual' | 'envelope' | 'other' | 'none';

export type DeliveryMethod = 'nequi_llave' | 'in_person' | 'envelope' | 'buy_directly';

export type ContributionStatus = 'pending' | 'confirmed';

export type GroupMemberRole = 'adult' | 'child';

export type ThemeVariant = 'boy' | 'girl';

export type BalloonStyle = 'watercolor_bubble' | 'foil_3d';

export type FontPreset = 'fredoka' | 'baloo2';

export type FamilySide = 'dad' | 'mom' | 'both' | 'unspecified';

export type InviteStatus = 'draft' | 'tested' | 'sent';

export interface GroupMember {
  id: string;
  name: string;
  role: GroupMemberRole;
  phone?: string | null;
  familySide?: FamilySide;
  inviteeId?: string | null;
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
  | 'OPEN_GROUP_LIMIT_EXCEEDED'
  | 'MEMBERS_ALREADY_CONFIRMED'
  | 'DUPLICATE_PHONE'
  | 'NAME_OVERLAP';

/** Configuración privada completa en base de datos */
export interface EventSettings {
  id: string;
  eventId?: string;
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
  themeVariant: ThemeVariant;
  balloonStyle: BalloonStyle;
  fontPreset: FontPreset;
  giftGratitudeNote: string;
  updatedAt: string;
}

/** Súper Grupo (Súper Familia) que agrupa varias familias nucleares */
export interface SuperGroup {
  id: string;
  eventId?: string;
  slug: string;
  name: string;
  customMessage: string;
  shareAttendees: boolean;
  shareGiftActivity: boolean;
  createdAt: string;
}

/** Grupo personalizado de invitación */
export interface InvitationGroup {
  id: string;
  eventId?: string;
  superGroupId?: string | null;
  slug: string;
  groupName: string;
  customMessage: string;
  reservedSeats: number;
  isOpenGroup: boolean;
  maxSeatsPerRsvp: number;
  showGroupAttendees: boolean;
  showGroupGiftActivity: boolean;
  members?: GroupMember[];
  createdAt: string;
}

/** Registro interno de regalo */
export interface GiftRecord {
  id: string;
  eventId?: string;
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
  eventId?: string;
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
  idempotencyKey?: string | null;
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
  category?: GiftCategory;
  quantity?: number;
  deliveryMethod?: DeliveryMethod;
  expandedUnits?: boolean;
}

export interface RsvpGiftSelectionItem {
  giftId: string;
  category: GiftCategory;
  amount: number;
  quantity: number;
  deliveryMethod?: DeliveryMethod | null;
}

/** Registro privado de aporte/reserva (contiene PII, NUNCA sale al cliente público) */
export interface PrivateContribution {
  id: string;
  eventId?: string;
  giftId: string;
  rsvpId: string | null;
  contributorName: string;
  contributorPhone: string;
  amount: number;
  deliveryMethod: DeliveryMethod;
  status: ContributionStatus;
  createdAt: string;
}

/** Lista preliminar unificada de invitados (contiene PII, NUNCA sale al cliente público) */
export interface InviteeRecord {
  id: string;
  eventId?: string;
  fullName: string;
  phone: string;
  phoneNormalized: string;
  familySide: FamilySide;
  groupId: string | null;
  assignedSeats: number | null;
  inviteStatus: InviteStatus;
  lastSentAt: string | null;
  dismissedDuplicateOf: string | null;
  notes: string | null;
  createdAt: string;
}

/** Vaquita grupal privada en base de datos */
export interface GroupPoolRecord {
  id: string;
  eventId?: string;
  superGroupId?: string | null;
  groupSlug: string;
  giftId: string | null;
  title: string;
  targetAmount: number | null;
  note: string | null;
  isActive: boolean;
  createdByName: string;
  createdAt: string;
}

/** Aporte a vaquita grupal en base de datos (contiene teléfono privado) */
export interface GroupPoolPledgeRecord {
  id: string;
  poolId: string;
  rsvpId: string | null;
  memberName: string;
  memberPhone: string;
  amount: number;
  deliveryMethod: DeliveryMethod;
  status: ContributionStatus;
  createdAt: string;
}

export interface DatabaseState {
  settings: EventSettings;
  superGroups: SuperGroup[];
  groups: InvitationGroup[];
  gifts: GiftRecord[];
  rsvps: PrivateRsvp[];
  contributions: PrivateContribution[];
  invitees: InviteeRecord[];
  groupPools: GroupPoolRecord[];
  groupPoolPledges: GroupPoolPledgeRecord[];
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
  themeVariant: ThemeVariant;
  balloonStyle: BalloonStyle;
  fontPreset: FontPreset;
  giftGratitudeNote: string;
  updatedAt: string;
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

export interface PublicGroupGiftContributor {
  firstName: string;
  amount: number;
  familyName?: string | null;
  createdAt: string;
}

export interface PublicGroupPoolPledge {
  id: string;
  firstName: string;
  amount: number;
  status: ContributionStatus;
  createdAt: string;
}

export interface PublicGroupPool {
  id: string;
  superGroupId?: string | null;
  scopeLabel?: string | null;
  groupSlug: string;
  giftId: string | null;
  title: string;
  targetAmount: number | null;
  note: string | null;
  createdByFirstName: string;
  totalAmount: number;
  pledges: PublicGroupPoolPledge[];
  createdAt: string;
}

export interface PublicSuperGroupFamilySummary {
  slug: string;
  groupName: string;
  customMessage: string;
  reservedSeats: number;
  confirmedSeatsCount: number;
  remainingSeats: number;
  isOpenGroup: boolean;
  maxSeatsPerRsvp: number;
  confirmedFirstNames: string[];
  memberFirstNames?: string[];
}

export interface PublicSuperGroupContext {
  id: string;
  slug: string;
  name: string;
  customMessage: string;
  shareAttendees: boolean;
  shareGiftActivity: boolean;
  siblingFamilies: PublicSuperGroupFamilySummary[];
}

export interface PublicSuperGroupLanding {
  id: string;
  slug: string;
  name: string;
  customMessage: string;
  shareAttendees: boolean;
  shareGiftActivity: boolean;
  families: PublicSuperGroupFamilySummary[];
}

export interface PublicGroupGreeting {
  slug: string;
  groupName: string;
  customMessage: string;
  reservedSeats: number;
  confirmedSeatsCount: number;
  remainingSeats: number;
  isOpenGroup: boolean;
  maxSeatsPerRsvp: number;
  showGroupAttendees: boolean;
  showGroupGiftActivity: boolean;
  members: PublicGroupMemberStatus[];
  confirmedEntries: PublicGroupConfirmedEntry[];
  groupGiftActivity: Record<string, PublicGroupGiftContributor[]>;
  groupPools: PublicGroupPool[];
  superGroup?: PublicSuperGroupContext | null;
}

export interface GuestEditableContribution {
  id: string;
  giftId: string;
  giftTitle: string;
  category: GiftCategory;
  amount: number;
  deliveryMethod: DeliveryMethod;
  status: ContributionStatus;
  createdAt: string;
}

export interface GuestEditableRsvp {
  id: string;
  guestName: string;
  attending: boolean;
  alreadyRegisteredByFamily: boolean;
  adultsCount: number;
  childrenCount: number;
  companionsNotes: string | null;
  groupSlug: string | null;
  groupName: string | null;
  giftMode: GiftMode;
  includeEnvelope: boolean;
  customGiftNote: string;
  dedicationMessage: string;
  publicDisplayAlias: string;
  pendingContributions: GuestEditableContribution[];
  confirmedContributions: GuestEditableContribution[];
  createdAt: string;
}

export interface RsvpLookupResult {
  found: boolean;
  matchType: 'own_rsvp' | 'confirmed_by_family' | null;
  requiresNameVerification: boolean;
  confirmedByFirstName: string | null;
  guestToken?: string;
  rsvp?: GuestEditableRsvp;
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
  superGroupLanding?: PublicSuperGroupLanding | null;
  gifts: PublicGift[];
  wishes: PublicWish[];
  stats: {
    confirmedFamiliesCount: number;
    wishesCount: number;
  };
}

export interface AdminDashboardPayload {
  settings: EventSettings;
  superGroups: SuperGroup[];
  groups: InvitationGroup[];
  gifts: GiftRecord[];
  rsvps: PrivateRsvp[];
  contributions: PrivateContribution[];
  invitees: InviteeRecord[];
  groupPools: GroupPoolRecord[];
  groupPoolPledges: GroupPoolPledgeRecord[];
  storageMode: 'supabase' | 'local-json';
  migration006Pending?: boolean;
  usingDefaultPassword: boolean;
}
