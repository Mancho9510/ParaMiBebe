import crypto from 'node:crypto';
import {
  createGuestRsvpToken,
  parseGuestRsvpTokenId,
  verifyGuestRsvpToken,
} from '../auth';
import {
  guestNameVerifiesMatch,
  isSeatBearingAttendance,
  namesLikelyMatch,
  normalizePhoneDigits,
  parseStoredCustomGiftNote,
} from '../family-dedup';
import { formatCop } from '../format';
import type {
  CommunalAllocationResult,
  DeliveryMethod,
  GiftCategory,
  GiftMode,
  GiftRecord,
  GuestEditableContribution,
  GuestEditableRsvp,
  InvitationGroup,
  PrivateContribution,
  PrivateRsvp,
  RsvpLookupResult,
} from '../types';
import type { RsvpLookupInput, RsvpSelfUpdateInput } from '../validators';
import { ApiError, getSupabaseAdmin, isSupabaseConfigured } from './client';
import { readLocalState, withLocalLock, writeLocalState } from './local-store';
import { mapContributionFromDb, mapGiftFromDb, mapGroupFromDb, mapRsvpFromDb } from './mappers';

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
