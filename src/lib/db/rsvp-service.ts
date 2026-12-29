import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createGuestRsvpToken } from '../auth';
import {
  findServerGroupConflicts,
  normalizePersonName,
  normalizePhoneDigits,
} from '../family-dedup';
import { formatCop } from '../format';
import type {
  CommunalAllocationResult,
  DeliveryMethod,
  GiftCategory,
  GiftMode,
  GiftRecord,
  GroupMember,
  InvitationGroup,
  PrivateContribution,
  PrivateRsvp,
} from '../types';
import type { RsvpSubmissionInput } from '../validators';
import {
  ApiError,
  getSupabaseAdmin,
  isMissingColumnError,
  isMissingRpcError,
  isSupabaseConfigured,
} from './client';
import { readLocalState, withLocalLock, writeLocalState } from './local-store';
import { mapContributionFromDb, mapGiftFromDb, mapGroupFromDb, mapRsvpFromDb } from './mappers';

function resolveGroupMemberAllocation(
  group: InvitationGroup | undefined,
  input: RsvpSubmissionInput,
): {
  effectiveAttending: boolean;
  effectiveAdults: number;
  effectiveChildren: number;
  effectiveCompanionsNotes: string | null;
  effectiveMemberIds: string[];
} {
  const effectiveAttending = input.alreadyRegisteredByFamily ? true : input.attending;
  if (!effectiveAttending || input.alreadyRegisteredByFamily) {
    return {
      effectiveAttending,
      effectiveAdults: 0,
      effectiveChildren: 0,
      effectiveCompanionsNotes: input.alreadyRegisteredByFamily
        ? 'Cupo ya contado por un familiar del grupo'
        : input.companionsNotes ?? null,
      effectiveMemberIds: [],
    };
  }

  const groupMembers = group?.members ?? [];
  const requestedIds = Array.from(new Set(input.selectedMemberIds ?? []));

  if (groupMembers.length > 0 && requestedIds.length > 0) {
    const memberMap = new Map(groupMembers.map((m) => [m.id, m]));
    const matchedMembers: GroupMember[] = [];
    for (const memberId of requestedIds) {
      const found = memberMap.get(memberId);
      if (!found) {
        throw new ApiError(
          'Uno de los integrantes seleccionados ya no pertenece al grupo. Recarga la página e intenta de nuevo.',
          400,
        );
      }
      matchedMembers.push(found);
    }

    const effectiveAdults = matchedMembers.filter((m) => m.role === 'adult').length;
    const effectiveChildren = matchedMembers.filter((m) => m.role === 'child').length;

    let effectiveCompanionsNotes = input.companionsNotes?.trim() || null;
    if (!effectiveCompanionsNotes) {
      const normalizedGuest = normalizePersonName(input.guestName);
      const companionLabels = matchedMembers
        .filter((m) => normalizePersonName(m.name) !== normalizedGuest)
        .map((m) => m.name);
      effectiveCompanionsNotes = companionLabels.length > 0 ? companionLabels.join(', ') : null;
    }

    return {
      effectiveAttending,
      effectiveAdults,
      effectiveChildren,
      effectiveCompanionsNotes,
      effectiveMemberIds: matchedMembers.map((m) => m.id),
    };
  }

  return {
    effectiveAttending,
    effectiveAdults: input.adultsCount,
    effectiveChildren: input.childrenCount,
    effectiveCompanionsNotes: input.companionsNotes ?? null,
    effectiveMemberIds: [],
  };
}

function buildIdempotentReplayResult(
  rsvp: PrivateRsvp,
  contributions: PrivateContribution[],
  gifts: GiftRecord[],
  fallbackOverflow = 0,
): {
  rsvpId: string;
  guestToken: string;
  giftTitle: string | null;
  allocations: CommunalAllocationResult[];
  overflowToEnvelope: number;
  idempotentReplay: true;
} {
  const giftById = new Map(gifts.map((g) => [g.id, g]));
  const allocations: CommunalAllocationResult[] = [];
  const individualByKey = new Map<string, CommunalAllocationResult>();

  for (const contrib of contributions) {
    const gift = giftById.get(contrib.giftId);
    const category: GiftCategory = gift?.category ?? 'communal';
    const title = gift?.title ?? 'Regalo';
    const amount = Math.max(0, Number(contrib.amount) || 0);

    if (category === 'individual') {
      const key = `${contrib.giftId}:${contrib.deliveryMethod}`;
      const existing = individualByKey.get(key);
      if (existing) {
        existing.quantity = (existing.quantity ?? 1) + 1;
      } else {
        const entry: CommunalAllocationResult = {
          giftId: contrib.giftId,
          giftTitle: title,
          amount,
          category: 'individual',
          quantity: 1,
          deliveryMethod: contrib.deliveryMethod,
        };
        individualByKey.set(key, entry);
        allocations.push(entry);
      }
    } else {
      allocations.push({
        giftId: contrib.giftId,
        giftTitle: title,
        amount,
        category: 'communal',
        quantity: 1,
        deliveryMethod: contrib.deliveryMethod,
      });
    }
  }

  const giftTitle =
    allocations.map((a) => a.giftTitle).join(' + ') ||
    (rsvp.selectedGiftId ? giftById.get(rsvp.selectedGiftId)?.title ?? null : null);

  return {
    rsvpId: rsvp.id,
    guestToken: createGuestRsvpToken(rsvp.id, normalizePhoneDigits(rsvp.guestPhone)),
    giftTitle,
    allocations,
    overflowToEnvelope: fallbackOverflow,
    idempotentReplay: true,
  };
}

async function findSupabaseIdempotentRsvp(
  supabase: SupabaseClient,
  idempotencyKey: string,
  fallbackOverflow = 0,
): Promise<{
  rsvpId: string;
  guestToken: string;
  giftTitle: string | null;
  allocations: CommunalAllocationResult[];
  overflowToEnvelope: number;
  idempotentReplay: true;
} | null> {
  const { data: rsvpRow, error: rsvpErr } = await supabase
    .from('rsvps')
    .select('*')
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle();

  if (rsvpErr) {
    if (isMissingColumnError(rsvpErr)) {
      return null;
    }
    throw new Error(rsvpErr.message);
  }
  if (!rsvpRow) return null;

  const rsvp = mapRsvpFromDb(rsvpRow);
  const [contribRes, giftsRes] = await Promise.all([
    supabase
      .from('gift_contributions')
      .select('*')
      .eq('rsvp_id', rsvp.id)
      .order('created_at', { ascending: true }),
    supabase.from('gifts').select('*'),
  ]);
  if (contribRes.error) throw new Error(contribRes.error.message);
  if (giftsRes.error) throw new Error(giftsRes.error.message);

  return buildIdempotentReplayResult(
    rsvp,
    (contribRes.data || []).map(mapContributionFromDb),
    (giftsRes.data || []).map(mapGiftFromDb),
    fallbackOverflow,
  );
}

export async function createRsvpWithGift(input: RsvpSubmissionInput): Promise<{
  rsvpId: string;
  guestToken: string;
  giftTitle: string | null;
  allocations: CommunalAllocationResult[];
  overflowToEnvelope: number;
  idempotentReplay?: boolean;
}> {
  const normalizedIdempotencyKey = input.idempotencyKey?.trim() || null;
  const guestPhoneDigits = normalizePhoneDigits(input.guestPhone);
  const isMultiGiftMode = (input.giftSelections?.length ?? 0) > 0;
  const overflowToEnvelope =
    input.giftMode === 'communal' || isMultiGiftMode ? input.overflowToEnvelope ?? 0 : 0;

  const requestedMultiItems: Array<{
    giftId: string;
    category: GiftCategory;
    amount: number;
    quantity: number;
    deliveryMethod: DeliveryMethod;
  }> = isMultiGiftMode
    ? [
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
      ]
    : [];

  const hasMultiCommunal = requestedMultiItems.some((item) => item.category === 'communal');
  const hasMultiIndividual = requestedMultiItems.some((item) => item.category === 'individual');
  const effectiveGiftMode: GiftMode = isMultiGiftMode
    ? hasMultiCommunal
      ? 'communal'
      : hasMultiIndividual
        ? 'individual'
        : input.includeEnvelope
          ? 'envelope'
          : input.customGiftNote?.trim()
            ? 'other'
            : 'none'
    : input.giftMode;

  const buildCustomGiftNote = (): string | null => {
    const parts: string[] = [];
    if (input.customGiftNote?.trim()) {
      parts.push(input.customGiftNote.trim());
    }
    if (input.includeEnvelope && effectiveGiftMode !== 'envelope') {
      parts.push('También participará con Lluvia de Sobres');
    }
    if (overflowToEnvelope > 0) {
      parts.push(
        `Sobrante de ${formatCop(overflowToEnvelope)} destinado a Lluvia de Sobres`,
      );
    }
    return parts.length > 0 ? parts.join(' · ') : null;
  };

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      if (normalizedIdempotencyKey) {
        const existingRsvp = state.rsvps.find(
          (r) => r.idempotencyKey === normalizedIdempotencyKey,
        );
        if (existingRsvp) {
          return buildIdempotentReplayResult(
            existingRsvp,
            state.contributions.filter((c) => c.rsvpId === existingRsvp.id),
            state.gifts,
            overflowToEnvelope,
          );
        }
      }

      const normalizedSlug = input.groupSlug?.trim().toLowerCase() || '';
      const matchedGroup = normalizedSlug
        ? state.groups.find((g) => g.slug.toLowerCase() === normalizedSlug)
        : undefined;

      const {
        effectiveAttending,
        effectiveAdults,
        effectiveChildren,
        effectiveCompanionsNotes,
        effectiveMemberIds,
      } = resolveGroupMemberAllocation(matchedGroup, input);

      const existingGroupRsvps = matchedGroup
        ? state.rsvps.filter(
            (r) => r.groupSlug?.trim().toLowerCase() === normalizedSlug,
          )
        : [];
      const conflict = findServerGroupConflicts({
        guestName: input.guestName,
        guestPhone: input.guestPhone,
        attending: effectiveAttending,
        alreadyRegisteredByFamily: Boolean(input.alreadyRegisteredByFamily),
        adultsCount: effectiveAdults,
        childrenCount: effectiveChildren,
        companionsNotes: effectiveCompanionsNotes,
        selectedMemberIds: effectiveMemberIds,
        confirmDistinctGuests: Boolean(input.confirmDistinctGuests),
        group: matchedGroup,
        existingGroupRsvps,
        allRsvps: state.rsvps,
        allGroups: state.groups,
      });
      if (conflict) {
        throw new ApiError(conflict.message, 409, conflict.code, conflict.details);
      }

      let giftTitle: string | null = null;
      let targetGift: GiftRecord | undefined;
      const allocations: CommunalAllocationResult[] = [];
      const contributionRowsToInsert: Array<{
        giftId: string;
        amount: number;
        deliveryMethod: DeliveryMethod;
      }> = [];

      if (isMultiGiftMode) {
        for (const reqItem of requestedMultiItems) {
          const itemGift = state.gifts.find((g) => g.id === reqItem.giftId && g.isActive);
          if (!itemGift) {
            throw new ApiError('Uno de los regalos seleccionados ya no está disponible.', 404);
          }
          if (itemGift.category !== reqItem.category) {
            throw new ApiError(`El tipo de regalo no coincide para "${itemGift.title}".`, 400);
          }

          if (reqItem.category === 'individual') {
            const maxUnits = Math.max(1, itemGift.maxUnits ?? 1);
            const reservedCount = state.contributions.filter(
              (c) => c.giftId === itemGift.id,
            ).length;
            let expandedUnits = false;

            if (reservedCount + reqItem.quantity > maxUnits) {
              if (input.autoExpandExhaustedIndividual) {
                itemGift.maxUnits = Math.min(50, reservedCount + reqItem.quantity);
                expandedUnits = true;
              } else {
                throw new ApiError(
                  `El regalo "${itemGift.title}" ya completó todos sus cupos disponibles con mucho cariño. Por favor ajústalo en tu canastilla.`,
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
              contributionRowsToInsert.push({
                giftId: itemGift.id,
                amount: itemGift.targetAmount,
                deliveryMethod: reqItem.deliveryMethod,
              });
            }
          } else {
            const liveCollected = state.contributions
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

            contributionRowsToInsert.push({
              giftId: itemGift.id,
              amount: reqItem.amount,
              deliveryMethod: reqItem.deliveryMethod,
            });
          }

          if (!targetGift) {
            targetGift = itemGift;
          }
        }
        giftTitle = allocations.map((a) => a.giftTitle).join(' + ') || null;
      } else if (input.giftMode === 'communal' || input.giftMode === 'individual') {
        targetGift = state.gifts.find((g) => g.id === input.selectedGiftId && g.isActive);
        if (!targetGift) {
          throw new ApiError('El regalo elegido no está disponible.', 404);
        }
        if (targetGift.category !== input.giftMode) {
          throw new ApiError('El tipo de regalo no coincide con el seleccionado.', 400);
        }
        if (input.giftMode === 'individual') {
          const maxUnits = Math.max(1, targetGift.maxUnits ?? 1);
          const reservedCount = state.contributions.filter(
            (c) => c.giftId === targetGift!.id,
          ).length;
          if (reservedCount >= maxUnits) {
            throw new ApiError(
              'Este regalo ya completó todos sus cupos disponibles con mucho cariño. Por favor elige otro.',
              409,
            );
          }
          allocations.push({
            giftId: targetGift.id,
            giftTitle: targetGift.title,
            amount: targetGift.targetAmount,
          });
        } else {
          const requestedAllocations = [
            { giftId: targetGift.id, amount: input.contributionAmount },
            ...(input.overflowAllocations ?? []),
          ];

          for (let idx = 0; idx < requestedAllocations.length; idx += 1) {
            const reqAlloc = requestedAllocations[idx];
            const allocGift = state.gifts.find(
              (g) => g.id === reqAlloc.giftId && g.isActive,
            );
            if (!allocGift) {
              throw new ApiError('Uno de los regalos seleccionados ya no está disponible.', 404);
            }
            if (allocGift.category !== 'communal') {
              throw new ApiError(
                'El sobrante solo puede redirigirse a otro regalo comunitario.',
                400,
              );
            }
            const liveCollected = state.contributions
              .filter((c) => c.giftId === allocGift.id)
              .reduce((sum, c) => sum + Math.max(0, Number(c.amount) || 0), 0);
            const liveRemaining = Math.max(0, allocGift.targetAmount - liveCollected);

            if (liveRemaining <= 0) {
              throw new ApiError(
                idx === 0
                  ? 'Este regalo ya completó el 100% de su meta con mucho cariño. Por favor elige otro regalo disponible.'
                  : `El regalo "${allocGift.title}" ya completó el 100% de su meta. Elige otro regalo para tu sobrante.`,
                409,
              );
            }
            if (reqAlloc.amount > liveRemaining) {
              throw new ApiError(
                `A "${allocGift.title}" solo le faltan ${formatCop(liveRemaining)} para completarse al 100%. Ajusta el monto o redirige el sobrante a otro regalo.`,
                409,
              );
            }

            allocations.push({
              giftId: allocGift.id,
              giftTitle: allocGift.title,
              amount: reqAlloc.amount,
            });
          }
        }
        giftTitle = targetGift.title;
      }

      const now = new Date().toISOString();
      const rsvpId = crypto.randomUUID();
      const newRsvp: PrivateRsvp = {
        id: rsvpId,
        guestName: input.guestName,
        guestPhone: input.guestPhone,
        attending: effectiveAttending,
        alreadyRegisteredByFamily: Boolean(input.alreadyRegisteredByFamily),
        confirmedMemberIds: effectiveMemberIds,
        adultsCount: effectiveAdults,
        childrenCount: effectiveChildren,
        companionsNotes: effectiveCompanionsNotes,
        groupSlug: matchedGroup ? matchedGroup.slug : input.groupSlug ?? null,
        giftMode: effectiveGiftMode,
        selectedGiftId: targetGift?.id ?? null,
        customGiftNote: buildCustomGiftNote(),
        dedicationMessage: input.dedicationMessage ?? null,
        showDedicationPublicly: Boolean(input.dedicationMessage?.trim()),
        publicDisplayAlias: input.publicDisplayAlias ?? null,
        idempotencyKey: normalizedIdempotencyKey,
        createdAt: now,
      };

      state.rsvps.unshift(newRsvp);

      if (isMultiGiftMode && contributionRowsToInsert.length > 0) {
        for (let i = contributionRowsToInsert.length - 1; i >= 0; i -= 1) {
          const row = contributionRowsToInsert[i];
          const contribution: PrivateContribution = {
            id: crypto.randomUUID(),
            giftId: row.giftId,
            rsvpId,
            contributorName: input.guestName,
            contributorPhone: input.guestPhone,
            amount: row.amount,
            deliveryMethod: row.deliveryMethod,
            status: 'pending',
            createdAt: now,
          };
          state.contributions.unshift(contribution);
        }
      } else if (targetGift) {
        const delivery =
          input.giftMode === 'communal'
            ? input.deliveryMethod || 'nequi_llave'
            : input.deliveryMethod || 'in_person';

        for (let i = allocations.length - 1; i >= 0; i -= 1) {
          const alloc = allocations[i];
          const contribution: PrivateContribution = {
            id: crypto.randomUUID(),
            giftId: alloc.giftId,
            rsvpId,
            contributorName: input.guestName,
            contributorPhone: input.guestPhone,
            amount: alloc.amount,
            deliveryMethod: delivery,
            status: 'pending',
            createdAt: now,
          };
          state.contributions.unshift(contribution);
        }
      }

      await writeLocalState(state);
      return {
        rsvpId,
        guestToken: createGuestRsvpToken(rsvpId, guestPhoneDigits),
        giftTitle,
        allocations,
        overflowToEnvelope,
      };
    });
  }

  const supabase = getSupabaseAdmin();
  if (normalizedIdempotencyKey) {
    const existingReplay = await findSupabaseIdempotentRsvp(
      supabase,
      normalizedIdempotencyKey,
      overflowToEnvelope,
    );
    if (existingReplay) {
      return existingReplay;
    }
  }

  const normalizedSlug = input.groupSlug?.trim().toLowerCase() || '';
  const [groupsRes, rsvpsRes] = await Promise.all([
    supabase.from('invitation_groups').select('*'),
    supabase
      .from('rsvps')
      .select('*')
      .eq('attending', true)
      .eq('already_registered_by_family', false)
      .order('created_at', { ascending: false }),
  ]);

  if (groupsRes.error) throw new Error(groupsRes.error.message);
  if (rsvpsRes.error) throw new Error(rsvpsRes.error.message);

  const allGroups = (groupsRes.data || []).map(mapGroupFromDb);
  const allRsvps = (rsvpsRes.data || []).map(mapRsvpFromDb);
  const matchedGroup = normalizedSlug
    ? allGroups.find((g) => g.slug.toLowerCase() === normalizedSlug)
    : undefined;
  const existingGroupRsvps = matchedGroup
    ? allRsvps.filter((r) => r.groupSlug?.trim().toLowerCase() === normalizedSlug)
    : [];

  const {
    effectiveAttending,
    effectiveAdults,
    effectiveChildren,
    effectiveCompanionsNotes,
    effectiveMemberIds,
  } = resolveGroupMemberAllocation(matchedGroup, input);

  const conflict = findServerGroupConflicts({
    guestName: input.guestName,
    guestPhone: input.guestPhone,
    attending: effectiveAttending,
    alreadyRegisteredByFamily: Boolean(input.alreadyRegisteredByFamily),
    adultsCount: effectiveAdults,
    childrenCount: effectiveChildren,
    companionsNotes: effectiveCompanionsNotes,
    selectedMemberIds: effectiveMemberIds,
    confirmDistinctGuests: Boolean(input.confirmDistinctGuests),
    group: matchedGroup,
    existingGroupRsvps,
    allRsvps,
    allGroups,
  });
  if (conflict) {
    throw new ApiError(conflict.message, 409, conflict.code, conflict.details);
  }

  if (isMultiGiftMode) {
    const multiRpcParams = {
      p_guest_name: input.guestName,
      p_guest_phone: input.guestPhone,
      p_attending: effectiveAttending,
      p_adults_count: effectiveAdults,
      p_children_count: effectiveChildren,
      p_companions_notes: effectiveCompanionsNotes,
      p_group_slug: matchedGroup ? matchedGroup.slug : input.groupSlug ?? null,
      p_gift_mode: effectiveGiftMode,
      p_selected_gift_id: requestedMultiItems[0]?.giftId ?? null,
      p_custom_gift_note: buildCustomGiftNote(),
      p_dedication_message: input.dedicationMessage ?? null,
      p_show_dedication_publicly: Boolean(input.dedicationMessage?.trim()),
      p_public_display_alias: input.publicDisplayAlias ?? null,
      p_gift_items: requestedMultiItems,
      p_already_registered_by_family: Boolean(input.alreadyRegisteredByFamily),
      p_confirmed_member_ids: effectiveMemberIds,
      p_auto_expand_individual_units: Boolean(input.autoExpandExhaustedIndividual),
    };

    let { data: multiRpcData, error: multiRpcError } = await supabase.rpc(
      'create_rsvp_multi_gift',
      {
        ...multiRpcParams,
        p_idempotency_key: normalizedIdempotencyKey,
      },
    );

    if (multiRpcError && isMissingRpcError(multiRpcError)) {
      const legacyRetry = await supabase.rpc('create_rsvp_multi_gift', multiRpcParams);
      multiRpcData = legacyRetry.data;
      multiRpcError = legacyRetry.error;
    }

    if (!multiRpcError && multiRpcData) {
      const parsedRpc = multiRpcData as {
        rsvpId: string;
        giftTitle: string | null;
        allocations?: CommunalAllocationResult[];
        idempotentReplay?: boolean;
      };
      if (parsedRpc.idempotentReplay && normalizedIdempotencyKey) {
        const replayed = await findSupabaseIdempotentRsvp(
          supabase,
          normalizedIdempotencyKey,
          overflowToEnvelope,
        );
        if (replayed) return replayed;
        return {
          rsvpId: String(parsedRpc.rsvpId),
          guestToken: createGuestRsvpToken(String(parsedRpc.rsvpId), guestPhoneDigits),
          giftTitle: parsedRpc.giftTitle ?? null,
          allocations: parsedRpc.allocations ?? [],
          overflowToEnvelope,
          idempotentReplay: true,
        };
      }
      return {
        rsvpId: String(parsedRpc.rsvpId),
        guestToken: createGuestRsvpToken(String(parsedRpc.rsvpId), guestPhoneDigits),
        giftTitle:
          (parsedRpc.allocations ?? []).map((a) => a.giftTitle).join(' + ') ||
          parsedRpc.giftTitle ||
          null,
        allocations: parsedRpc.allocations ?? [],
        overflowToEnvelope,
        idempotentReplay: false,
      };
    }

    if (multiRpcError) {
      const msg = multiRpcError.message || '';
      const isMissingRpc = isMissingRpcError(multiRpcError);

      if (!isMissingRpc) {
        if (msg.startsWith('CONFLICT_OPEN_GROUP_LIMIT:')) {
          throw new ApiError(
            msg.slice('CONFLICT_OPEN_GROUP_LIMIT:'.length).trim(),
            409,
            'OPEN_GROUP_LIMIT_EXCEEDED',
          );
        }
        if (msg.startsWith('CONFLICT_MEMBERS:')) {
          throw new ApiError(
            msg.slice('CONFLICT_MEMBERS:'.length).trim(),
            409,
            'MEMBERS_ALREADY_CONFIRMED',
          );
        }
        if (msg.startsWith('CONFLICT_GROUP_SEATS:')) {
          throw new ApiError(
            msg.slice('CONFLICT_GROUP_SEATS:'.length).trim(),
            409,
            'GROUP_SEATS_EXCEEDED',
          );
        }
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
    }

    // Respaldo automático si aún no se ha ejecutado la migración 008 en Supabase
    const multiGiftIds = Array.from(new Set(requestedMultiItems.map((i) => i.giftId)));
    const [giftRowsRes, contribRowsRes] = await Promise.all([
      supabase.from('gifts').select('*').in('id', multiGiftIds).eq('is_active', true),
      supabase.from('gift_contributions').select('gift_id, amount').in('gift_id', multiGiftIds),
    ]);
    if (giftRowsRes.error) throw new Error(giftRowsRes.error.message);
    if (contribRowsRes.error) throw new Error(contribRowsRes.error.message);

    const giftById = new Map((giftRowsRes.data || []).map((row) => [String(row.id), mapGiftFromDb(row)]));
    const contribRows = contribRowsRes.data || [];
    const fallbackAllocations: CommunalAllocationResult[] = [];
    const fallbackContribInserts: Array<{
      gift_id: string;
      contributor_name: string;
      contributor_phone: string;
      amount: number;
      delivery_method: DeliveryMethod;
      status: 'pending';
    }> = [];

    for (const reqItem of requestedMultiItems) {
      const itemGift = giftById.get(reqItem.giftId);
      if (!itemGift) {
        throw new ApiError('Uno de los regalos seleccionados ya no está disponible.', 404);
      }
      if (itemGift.category !== reqItem.category) {
        throw new ApiError(`El tipo de regalo no coincide para "${itemGift.title}".`, 400);
      }

      if (reqItem.category === 'individual') {
        const maxUnits = Math.max(1, itemGift.maxUnits ?? 1);
        const reservedCount = contribRows.filter((r) => String(r.gift_id) === itemGift.id).length;
        let expandedUnits = false;

        if (reservedCount + reqItem.quantity > maxUnits) {
          if (input.autoExpandExhaustedIndividual) {
            const nextMax = Math.min(50, reservedCount + reqItem.quantity);
            await supabase.from('gifts').update({ max_units: nextMax }).eq('id', itemGift.id);
            expandedUnits = true;
          } else {
            throw new ApiError(
              `El regalo "${itemGift.title}" ya completó todos sus cupos disponibles con mucho cariño. Por favor ajústalo en tu canastilla.`,
              409,
            );
          }
        }

        fallbackAllocations.push({
          giftId: itemGift.id,
          giftTitle: itemGift.title,
          amount: itemGift.targetAmount,
          category: 'individual',
          quantity: reqItem.quantity,
          deliveryMethod: reqItem.deliveryMethod,
          expandedUnits,
        });

        for (let u = 0; u < reqItem.quantity; u += 1) {
          fallbackContribInserts.push({
            gift_id: itemGift.id,
            contributor_name: input.guestName,
            contributor_phone: input.guestPhone,
            amount: itemGift.targetAmount,
            delivery_method: reqItem.deliveryMethod,
            status: 'pending',
          });
        }
      } else {
        const liveCollected = contribRows
          .filter((r) => String(r.gift_id) === itemGift.id)
          .reduce((sum, row) => sum + Math.max(0, Number(row.amount) || 0), 0);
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

        fallbackAllocations.push({
          giftId: itemGift.id,
          giftTitle: itemGift.title,
          amount: reqItem.amount,
          category: 'communal',
          quantity: 1,
          deliveryMethod: reqItem.deliveryMethod,
          expandedUnits: false,
        });

        fallbackContribInserts.push({
          gift_id: itemGift.id,
          contributor_name: input.guestName,
          contributor_phone: input.guestPhone,
          amount: reqItem.amount,
          delivery_method: reqItem.deliveryMethod,
          status: 'pending',
        });
      }
    }

    const baseMultiRsvpRow = {
      guest_name: input.guestName,
      guest_phone: input.guestPhone,
      attending: effectiveAttending,
      adults_count: effectiveAdults,
      children_count: effectiveChildren,
      companions_notes: effectiveCompanionsNotes,
      group_slug: matchedGroup ? matchedGroup.slug : input.groupSlug ?? null,
      gift_mode: effectiveGiftMode,
      selected_gift_id: requestedMultiItems[0]?.giftId ?? null,
      custom_gift_note: buildCustomGiftNote(),
      dedication_message: input.dedicationMessage ?? null,
      show_dedication_publicly: Boolean(input.dedicationMessage?.trim()),
      public_display_alias: input.publicDisplayAlias ?? null,
    };

    const multiRsvpWithMigration006 = {
      ...baseMultiRsvpRow,
      already_registered_by_family: Boolean(input.alreadyRegisteredByFamily),
      confirmed_member_ids: effectiveMemberIds,
    };

    let { data: rsvpInserted, error: rsvpErr } = await supabase
      .from('rsvps')
      .insert({
        ...multiRsvpWithMigration006,
        idempotency_key: normalizedIdempotencyKey,
      })
      .select('id')
      .single();

    if (rsvpErr && isMissingColumnError(rsvpErr)) {
      const retryNoIdem = await supabase
        .from('rsvps')
        .insert(multiRsvpWithMigration006)
        .select('id')
        .single();
      rsvpInserted = retryNoIdem.data;
      rsvpErr = retryNoIdem.error;
    }

    if (rsvpErr && isMissingColumnError(rsvpErr)) {
      const retry = await supabase.from('rsvps').insert(baseMultiRsvpRow).select('id').single();
      rsvpInserted = retry.data;
      rsvpErr = retry.error;
    }

    if (rsvpErr?.code === '23505' && normalizedIdempotencyKey) {
      const replayed = await findSupabaseIdempotentRsvp(
        supabase,
        normalizedIdempotencyKey,
        overflowToEnvelope,
      );
      if (replayed) return replayed;
    }

    if (rsvpErr || !rsvpInserted) {
      throw new Error(rsvpErr?.message || 'No se pudo guardar la confirmación.');
    }

    if (fallbackContribInserts.length > 0) {
      const { error: contribErr } = await supabase.from('gift_contributions').insert(
        fallbackContribInserts.map((row) => ({ ...row, rsvp_id: rsvpInserted.id })),
      );
      if (contribErr) {
        await supabase.from('rsvps').delete().eq('id', rsvpInserted.id);
        throw new Error(contribErr.message);
      }
    }

    return {
      rsvpId: String(rsvpInserted.id),
      guestToken: createGuestRsvpToken(String(rsvpInserted.id), guestPhoneDigits),
      giftTitle: fallbackAllocations.map((a) => a.giftTitle).join(' + ') || null,
      allocations: fallbackAllocations,
      overflowToEnvelope,
    };
  }

  const rpcAllocationsPayload =
    input.giftMode === 'communal' && input.selectedGiftId
      ? [
          { giftId: input.selectedGiftId, amount: input.contributionAmount },
          ...(input.overflowAllocations ?? []),
        ]
      : [];

  const singleRpcParams = {
    p_guest_name: input.guestName,
    p_guest_phone: input.guestPhone,
    p_attending: effectiveAttending,
    p_adults_count: effectiveAdults,
    p_children_count: effectiveChildren,
    p_companions_notes: effectiveCompanionsNotes,
    p_group_slug: matchedGroup ? matchedGroup.slug : input.groupSlug ?? null,
    p_gift_mode: input.giftMode,
    p_selected_gift_id: input.selectedGiftId ?? null,
    p_custom_gift_note: buildCustomGiftNote(),
    p_dedication_message: input.dedicationMessage ?? null,
    p_show_dedication_publicly: Boolean(input.dedicationMessage?.trim()),
    p_public_display_alias: input.publicDisplayAlias ?? null,
    p_delivery_method: input.deliveryMethod ?? null,
    p_allocations: rpcAllocationsPayload,
    p_already_registered_by_family: Boolean(input.alreadyRegisteredByFamily),
    p_confirmed_member_ids: effectiveMemberIds,
  };

  let { data: rpcData, error: rpcError } = await supabase.rpc(
    'create_rsvp_with_allocations',
    {
      ...singleRpcParams,
      p_idempotency_key: normalizedIdempotencyKey,
    },
  );

  if (rpcError && isMissingRpcError(rpcError)) {
    const legacyRetry = await supabase.rpc('create_rsvp_with_allocations', singleRpcParams);
    rpcData = legacyRetry.data;
    rpcError = legacyRetry.error;
  }

  if (!rpcError && rpcData) {
    const parsedRpc = rpcData as {
      rsvpId: string;
      giftTitle: string | null;
      allocations?: CommunalAllocationResult[];
      idempotentReplay?: boolean;
    };
    if (parsedRpc.idempotentReplay && normalizedIdempotencyKey) {
      const replayed = await findSupabaseIdempotentRsvp(
        supabase,
        normalizedIdempotencyKey,
        overflowToEnvelope,
      );
      if (replayed) return replayed;
      return {
        rsvpId: String(parsedRpc.rsvpId),
        guestToken: createGuestRsvpToken(String(parsedRpc.rsvpId), guestPhoneDigits),
        giftTitle: parsedRpc.giftTitle ?? null,
        allocations: parsedRpc.allocations ?? [],
        overflowToEnvelope,
        idempotentReplay: true,
      };
    }
    return {
      rsvpId: String(parsedRpc.rsvpId),
      guestToken: createGuestRsvpToken(String(parsedRpc.rsvpId), guestPhoneDigits),
      giftTitle: parsedRpc.giftTitle ?? null,
      allocations: parsedRpc.allocations ?? [],
      overflowToEnvelope,
      idempotentReplay: false,
    };
  }

  if (rpcError) {
    const msg = rpcError.message || '';
    const isMissingRpc = isMissingRpcError(rpcError);

    if (!isMissingRpc) {
      if (msg.startsWith('CONFLICT_OPEN_GROUP_LIMIT:')) {
        throw new ApiError(
          msg.slice('CONFLICT_OPEN_GROUP_LIMIT:'.length).trim(),
          409,
          'OPEN_GROUP_LIMIT_EXCEEDED',
        );
      }
      if (msg.startsWith('CONFLICT_MEMBERS:')) {
        throw new ApiError(
          msg.slice('CONFLICT_MEMBERS:'.length).trim(),
          409,
          'MEMBERS_ALREADY_CONFIRMED',
        );
      }
      if (msg.startsWith('CONFLICT_GROUP_SEATS:')) {
        throw new ApiError(
          msg.slice('CONFLICT_GROUP_SEATS:'.length).trim(),
          409,
          'GROUP_SEATS_EXCEEDED',
        );
      }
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
  }

  let giftTitle: string | null = null;
  let targetGift: GiftRecord | null = null;
  const allocations: CommunalAllocationResult[] = [];

  if (input.giftMode === 'communal' || input.giftMode === 'individual') {
    const { data: giftRow, error: giftErr } = await supabase
      .from('gifts')
      .select('*')
      .eq('id', input.selectedGiftId!)
      .eq('is_active', true)
      .maybeSingle();

    if (giftErr) throw new Error(giftErr.message);
    if (!giftRow) throw new ApiError('El regalo elegido no está disponible.', 404);

    targetGift = mapGiftFromDb(giftRow);
    if (targetGift.category !== input.giftMode) {
      throw new ApiError('El tipo de regalo no coincide con el seleccionado.', 400);
    }

    if (input.giftMode === 'individual') {
      const maxUnits = Math.max(1, targetGift.maxUnits ?? 1);
      const { count, error: countErr } = await supabase
        .from('gift_contributions')
        .select('id', { count: 'exact', head: true })
        .eq('gift_id', targetGift.id);
      if (countErr) throw new Error(countErr.message);
      if ((count ?? 0) >= maxUnits) {
        throw new ApiError(
          'Este regalo ya completó todos sus cupos disponibles con mucho cariño. Por favor elige otro.',
          409,
        );
      }
      allocations.push({
        giftId: targetGift.id,
        giftTitle: targetGift.title,
        amount: targetGift.targetAmount,
      });
    } else {
      const requestedAllocations = [
        { giftId: targetGift.id, amount: input.contributionAmount },
        ...(input.overflowAllocations ?? []),
      ];

      for (let idx = 0; idx < requestedAllocations.length; idx += 1) {
        const reqAlloc = requestedAllocations[idx];
        const { data: allocRow, error: allocGiftErr } = await supabase
          .from('gifts')
          .select('*')
          .eq('id', reqAlloc.giftId)
          .eq('is_active', true)
          .maybeSingle();

        if (allocGiftErr) throw new Error(allocGiftErr.message);
        if (!allocRow) {
          throw new ApiError('Uno de los regalos seleccionados ya no está disponible.', 404);
        }
        const allocGift = mapGiftFromDb(allocRow);
        if (allocGift.category !== 'communal') {
          throw new ApiError(
            'El sobrante solo puede redirigirse a otro regalo comunitario.',
            400,
          );
        }

        const { data: contribRows, error: contribSumErr } = await supabase
          .from('gift_contributions')
          .select('amount')
          .eq('gift_id', allocGift.id);

        if (contribSumErr) throw new Error(contribSumErr.message);
        const liveCollected = (contribRows || []).reduce(
          (sum, row) => sum + Math.max(0, Number(row.amount) || 0),
          0,
        );
        const liveRemaining = Math.max(0, allocGift.targetAmount - liveCollected);

        if (liveRemaining <= 0) {
          throw new ApiError(
            idx === 0
              ? 'Este regalo ya completó el 100% de su meta con mucho cariño. Por favor elige otro regalo disponible.'
              : `El regalo "${allocGift.title}" ya completó el 100% de su meta. Elige otro regalo para tu sobrante.`,
            409,
          );
        }
        if (reqAlloc.amount > liveRemaining) {
          throw new ApiError(
            `A "${allocGift.title}" solo le faltan ${formatCop(liveRemaining)} para completarse al 100%. Ajusta el monto o redirige el sobrante a otro regalo.`,
            409,
          );
        }

        allocations.push({
          giftId: allocGift.id,
          giftTitle: allocGift.title,
          amount: reqAlloc.amount,
        });
      }
    }
    giftTitle = targetGift.title;
  }

  const baseRsvpRow = {
    guest_name: input.guestName,
    guest_phone: input.guestPhone,
    attending: effectiveAttending,
    adults_count: effectiveAdults,
    children_count: effectiveChildren,
    companions_notes: effectiveCompanionsNotes,
    group_slug: matchedGroup ? matchedGroup.slug : input.groupSlug ?? null,
    gift_mode: input.giftMode,
    selected_gift_id: targetGift?.id ?? null,
    custom_gift_note: buildCustomGiftNote(),
    dedication_message: input.dedicationMessage ?? null,
    show_dedication_publicly: Boolean(input.dedicationMessage?.trim()),
    public_display_alias: input.publicDisplayAlias ?? null,
  };

  const rsvpWithMigration006 = {
    ...baseRsvpRow,
    already_registered_by_family: Boolean(input.alreadyRegisteredByFamily),
    confirmed_member_ids: effectiveMemberIds,
  };

  let { data: rsvpInserted, error: rsvpErr } = await supabase
    .from('rsvps')
    .insert({
      ...rsvpWithMigration006,
      idempotency_key: normalizedIdempotencyKey,
    })
    .select('id')
    .single();

  if (rsvpErr && isMissingColumnError(rsvpErr)) {
    const retryNoIdem = await supabase
      .from('rsvps')
      .insert(rsvpWithMigration006)
      .select('id')
      .single();
    rsvpInserted = retryNoIdem.data;
    rsvpErr = retryNoIdem.error;
  }

  if (rsvpErr && isMissingColumnError(rsvpErr)) {
    const retry = await supabase
      .from('rsvps')
      .insert(baseRsvpRow)
      .select('id')
      .single();
    rsvpInserted = retry.data;
    rsvpErr = retry.error;
  }

  if (rsvpErr?.code === '23505' && normalizedIdempotencyKey) {
    const replayed = await findSupabaseIdempotentRsvp(
      supabase,
      normalizedIdempotencyKey,
      overflowToEnvelope,
    );
    if (replayed) return replayed;
  }

  if (rsvpErr || !rsvpInserted) {
    throw new Error(rsvpErr?.message || 'No se pudo guardar la confirmación.');
  }

  if (targetGift && allocations.length > 0) {
    const delivery =
      input.giftMode === 'communal'
        ? input.deliveryMethod || 'nequi_llave'
        : input.deliveryMethod || 'in_person';

    const { error: contribErr } = await supabase.from('gift_contributions').insert(
      allocations.map((alloc) => ({
        gift_id: alloc.giftId,
        rsvp_id: rsvpInserted.id,
        contributor_name: input.guestName,
        contributor_phone: input.guestPhone,
        amount: alloc.amount,
        delivery_method: delivery,
        status: 'pending',
      })),
    );

    if (contribErr) {
      await supabase.from('rsvps').delete().eq('id', rsvpInserted.id);
      throw new Error(contribErr.message);
    }
  }

  return {
    rsvpId: String(rsvpInserted.id),
    guestToken: createGuestRsvpToken(String(rsvpInserted.id), guestPhoneDigits),
    giftTitle,
    allocations,
    overflowToEnvelope,
  };
}
