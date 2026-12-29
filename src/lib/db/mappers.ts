import crypto from 'node:crypto';
import { namesLikelyMatch, normalizePhoneDigits } from '../family-dedup';
import type {
  DatabaseState,
  EventSettings,
  FamilySide,
  GiftRecord,
  GroupMember,
  GroupPoolPledgeRecord,
  GroupPoolRecord,
  InvitationGroup,
  InviteeRecord,
  InviteStatus,
  PrivateContribution,
  PrivateRsvp,
  SuperGroup,
} from '../types';
import { normalizePhone, type GroupMemberInput } from '../validators';
import { getSupabaseAdmin, isMissingTableOrColumnError, isSupabaseConfigured } from './client';
import { readLocalState } from './local-store';
import { createInitialSeedState } from './seed';

export function mapSettingsFromDb(row: Record<string, unknown>): EventSettings {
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

export function normalizeOptionalFamilySide(raw: unknown): FamilySide | undefined {
  if (raw === 'dad' || raw === 'mom' || raw === 'both' || raw === 'unspecified') {
    return raw;
  }
  return undefined;
}

export function normalizeGroupMembers(raw: unknown): GroupMember[] {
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

export function normalizeMemberInputs(members: GroupMemberInput[] | undefined): GroupMember[] {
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

export function mergeInviteesIntoMembers(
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

export function syncInviteesIntoGroupMembers(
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

export function removeInviteeFromGroupMembers(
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

export function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim());
}

export function mapSuperGroupFromDb(row: Record<string, unknown>): SuperGroup {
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

export function mapGroupFromDb(row: Record<string, unknown>): InvitationGroup {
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

export function mapInviteeFromDb(row: Record<string, unknown>): InviteeRecord {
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

export function mapGroupPoolFromDb(row: Record<string, unknown>): GroupPoolRecord {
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

export function mapGroupPoolPledgeFromDb(row: Record<string, unknown>): GroupPoolPledgeRecord {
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

export function mapGiftFromDb(row: Record<string, unknown>): GiftRecord {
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

export function mapRsvpFromDb(row: Record<string, unknown>): PrivateRsvp {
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
    idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapContributionFromDb(row: Record<string, unknown>): PrivateContribution {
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

export async function loadDatabaseState(): Promise<DatabaseState> {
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
  const mappedSettings = settingsRes.data
    ? mapSettingsFromDb(settingsRes.data)
    : fallbackSeed.settings;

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
