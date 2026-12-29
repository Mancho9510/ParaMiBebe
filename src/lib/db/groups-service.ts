import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { namesLikelyMatch, normalizePhoneDigits } from '../family-dedup';
import type {
  GroupMember,
  InvitationGroup,
  InviteeRecord,
  SuperGroup,
} from '../types';
import {
  normalizePhone,
  type GroupInput,
  type GroupPatchInput,
  type SuperGroupInput,
  type SuperGroupPatchInput,
} from '../validators';
import {
  ApiError,
  getSupabaseAdmin,
  isMissingColumnError,
  isMissingTableOrColumnError,
  isSupabaseConfigured,
} from './client';
import { readLocalState, withLocalLock, writeLocalState } from './local-store';
import {
  mapGroupFromDb,
  mapInviteeFromDb,
  mapSuperGroupFromDb,
  mergeInviteesIntoMembers,
  normalizeMemberInputs,
  removeInviteeFromGroupMembers,
  syncInviteesIntoGroupMembers,
} from './mappers';

function applyGroupMembersToInviteeList(
  groupId: string,
  members: GroupMember[],
  previousMembers: GroupMember[],
  invitees: InviteeRecord[],
  now: string,
  deleteRemovedInviteeIds: string[] = [],
): {
  nextMembers: GroupMember[];
  nextInvitees: InviteeRecord[];
  movedOutFromGroups: Array<{ groupId: string; inviteeId: string }>;
} {
  let nextInvitees = invitees.map((inv) => ({ ...inv }));
  const nextMembers = members.map((m) => ({ ...m }));
  const movedOutFromGroups: Array<{ groupId: string; inviteeId: string }> = [];

  for (let i = 0; i < nextMembers.length; i += 1) {
    const m = nextMembers[i];
    const mDigits = m.phone ? normalizePhoneDigits(m.phone) : '';

    if (m.inviteeId) {
      const idx = nextInvitees.findIndex((inv) => inv.id === m.inviteeId);
      if (idx !== -1) {
        const cur = nextInvitees[idx];
        if (cur.groupId && cur.groupId !== groupId) {
          movedOutFromGroups.push({ groupId: cur.groupId, inviteeId: cur.id });
        }
        const nextPhone = m.phone && mDigits.length >= 7 ? m.phone : cur.phone;
        nextInvitees[idx] = {
          ...cur,
          groupId,
          phone: nextPhone,
          phoneNormalized: normalizePhoneDigits(nextPhone),
          familySide: m.familySide ?? cur.familySide,
        };
        if (!nextMembers[i].phone && cur.phone) {
          nextMembers[i] = { ...nextMembers[i], phone: cur.phone };
        }
        if (!nextMembers[i].familySide) {
          nextMembers[i] = { ...nextMembers[i], familySide: nextInvitees[idx].familySide };
        }
        continue;
      }
    }

    if (mDigits.length >= 7 && m.phone) {
      const idx = nextInvitees.findIndex(
        (inv) => normalizePhoneDigits(inv.phoneNormalized || inv.phone) === mDigits,
      );
      if (idx !== -1) {
        const cur = nextInvitees[idx];
        if (cur.groupId && cur.groupId !== groupId) {
          movedOutFromGroups.push({ groupId: cur.groupId, inviteeId: cur.id });
        }
        const nextSide =
          cur.familySide === 'unspecified' && m.familySide ? m.familySide : cur.familySide;
        nextInvitees[idx] = {
          ...cur,
          groupId,
          familySide: nextSide,
        };
        nextMembers[i] = {
          ...nextMembers[i],
          inviteeId: cur.id,
          familySide: nextMembers[i].familySide ?? nextSide,
        };
      } else {
        const createdInvitee: InviteeRecord = {
          id: crypto.randomUUID(),
          fullName: m.name,
          phone: m.phone,
          phoneNormalized: mDigits,
          familySide: m.familySide ?? 'unspecified',
          groupId,
          assignedSeats: null,
          inviteStatus: 'draft',
          lastSentAt: null,
          dismissedDuplicateOf: null,
          notes: null,
          createdAt: now,
        };
        nextInvitees.unshift(createdInvitee);
        nextMembers[i] = {
          ...nextMembers[i],
          inviteeId: createdInvitee.id,
          familySide: createdInvitee.familySide,
        };
      }
    }
  }

  const keptInviteeIds = new Set(
    nextMembers.map((m) => m.inviteeId).filter((v): v is string => Boolean(v)),
  );
  const deleteSet = new Set(deleteRemovedInviteeIds);
  const removedToDelete = new Set<string>();

  for (const prev of previousMembers) {
    if (prev.inviteeId && !keptInviteeIds.has(prev.inviteeId)) {
      if (deleteSet.has(prev.inviteeId)) {
        removedToDelete.add(prev.inviteeId);
      } else {
        const idx = nextInvitees.findIndex(
          (inv) => inv.id === prev.inviteeId && inv.groupId === groupId,
        );
        if (idx !== -1) {
          nextInvitees[idx] = { ...nextInvitees[idx], groupId: null };
        }
      }
    }
  }

  if (removedToDelete.size > 0) {
    nextInvitees = nextInvitees.filter((inv) => !removedToDelete.has(inv.id));
  }

  return { nextMembers, nextInvitees, movedOutFromGroups };
}

async function syncGroupMembersToSupabaseInvitees(
  supabase: SupabaseClient,
  groupId: string,
  members: GroupMember[],
  previousMembers: GroupMember[],
  deleteRemovedInviteeIds: string[] = [],
): Promise<GroupMember[]> {
  const nextMembers = members.map((m) => ({ ...m }));
  let membersChanged = false;
  const movedOutFromGroups: Array<{ groupId: string; inviteeId: string }> = [];

  const { data: existingRows, error: listErr } = await supabase
    .from('invitees')
    .select('*');
  if (listErr) {
    if (isMissingTableOrColumnError(listErr)) return nextMembers;
    throw new Error(listErr.message);
  }
  const existing = (existingRows || []).map(mapInviteeFromDb);

  for (let i = 0; i < nextMembers.length; i += 1) {
    const m = nextMembers[i];
    const mDigits = m.phone ? normalizePhoneDigits(m.phone) : '';

    if (m.inviteeId) {
      const cur = existing.find((inv) => inv.id === m.inviteeId);
      if (cur) {
        if (cur.groupId && cur.groupId !== groupId) {
          movedOutFromGroups.push({ groupId: cur.groupId, inviteeId: cur.id });
        }
        const patch: Record<string, unknown> = {};
        if (cur.groupId !== groupId) patch.group_id = groupId;
        if (m.phone && mDigits.length >= 7 && m.phone !== cur.phone) {
          patch.phone = m.phone;
          patch.phone_normalized = mDigits;
        }
        if (m.familySide && m.familySide !== cur.familySide) {
          patch.family_side = m.familySide;
        }
        if (Object.keys(patch).length > 0) {
          await supabase.from('invitees').update(patch).eq('id', cur.id);
        }
        if (!m.phone && cur.phone) {
          nextMembers[i] = { ...nextMembers[i], phone: cur.phone };
          membersChanged = true;
        }
        if (!m.familySide) {
          nextMembers[i] = { ...nextMembers[i], familySide: cur.familySide };
          membersChanged = true;
        }
        continue;
      }
    }

    if (mDigits.length >= 7 && m.phone) {
      const matched = existing.find(
        (inv) => normalizePhoneDigits(inv.phoneNormalized || inv.phone) === mDigits,
      );
      if (matched) {
        if (matched.groupId && matched.groupId !== groupId) {
          movedOutFromGroups.push({ groupId: matched.groupId, inviteeId: matched.id });
        }
        const nextSide =
          matched.familySide === 'unspecified' && m.familySide
            ? m.familySide
            : matched.familySide;
        await supabase
          .from('invitees')
          .update({ group_id: groupId, family_side: nextSide })
          .eq('id', matched.id);
        nextMembers[i] = {
          ...nextMembers[i],
          inviteeId: matched.id,
          familySide: nextMembers[i].familySide ?? nextSide,
        };
        membersChanged = true;
      } else {
        const { data: insData, error: insErr } = await supabase
          .from('invitees')
          .insert({
            full_name: m.name,
            phone: m.phone,
            phone_normalized: mDigits,
            family_side: m.familySide ?? 'unspecified',
            group_id: groupId,
            assigned_seats: null,
            notes: null,
          })
          .select('*')
          .single();
        if (!insErr && insData) {
          const created = mapInviteeFromDb(insData);
          existing.push(created);
          nextMembers[i] = {
            ...nextMembers[i],
            inviteeId: created.id,
            familySide: created.familySide,
          };
          membersChanged = true;
        }
      }
    }
  }

  for (const moved of movedOutFromGroups) {
    await syncInviteesWithSupabaseGroup(supabase, moved.groupId, {
      removeInviteeId: moved.inviteeId,
    });
  }

  const keptInviteeIds = new Set(
    nextMembers.map((m) => m.inviteeId).filter((v): v is string => Boolean(v)),
  );
  const removedInviteeIds = previousMembers
    .map((m) => m.inviteeId)
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .filter((v) => !keptInviteeIds.has(v));

  if (removedInviteeIds.length > 0) {
    const deleteSet = new Set(deleteRemovedInviteeIds);
    const toDelete = removedInviteeIds.filter((rid) => deleteSet.has(rid));
    const toUnlink = removedInviteeIds.filter((rid) => !deleteSet.has(rid));

    if (toDelete.length > 0) {
      await supabase.from('invitees').delete().in('id', toDelete);
    }
    if (toUnlink.length > 0) {
      await supabase
        .from('invitees')
        .update({ group_id: null })
        .in('id', toUnlink)
        .eq('group_id', groupId);
    }
  }

  if (membersChanged) {
    await supabase
      .from('invitation_groups')
      .update({ members: nextMembers })
      .eq('id', groupId);
  }

  return nextMembers;
}

export async function syncInviteesWithSupabaseGroup(
  supabase: SupabaseClient,
  groupId: string,
  options: { upsertInvitees?: InviteeRecord[]; removeInviteeId?: string },
): Promise<void> {
  const { data: groupRow, error: fetchErr } = await supabase
    .from('invitation_groups')
    .select('*')
    .eq('id', groupId)
    .maybeSingle();
  if (fetchErr || !groupRow) return;

  let group = mapGroupFromDb(groupRow);
  let changed = false;

  if (options.removeInviteeId) {
    const cleaned = removeInviteeFromGroupMembers(group, options.removeInviteeId);
    if (cleaned) {
      group = cleaned;
      changed = true;
    }
  }

  if (options.upsertInvitees && options.upsertInvitees.length > 0) {
    group = syncInviteesIntoGroupMembers(group, options.upsertInvitees);
    changed = true;
  }

  if (!changed) return;

  const { error: updErr } = await supabase
    .from('invitation_groups')
    .update({
      members: group.members,
      reserved_seats: group.reservedSeats,
    })
    .eq('id', groupId);
  if (updErr && isMissingColumnError(updErr)) {
    return;
  }
}

export async function createGroup(input: GroupInput): Promise<InvitationGroup> {
  const baseMembers = normalizeMemberInputs(input.members);
  const isOpenGroup = Boolean(input.isOpenGroup);
  const maxSeatsPerRsvp = Math.max(1, input.maxSeatsPerRsvp ?? 2);
  const showGroupAttendees = Boolean(input.showGroupAttendees);
  const showGroupGiftActivity = Boolean(input.showGroupGiftActivity);
  const superGroupId = input.superGroupId ?? null;
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      if (
        state.groups.some((g) => g.slug.toLowerCase() === input.slug.toLowerCase()) ||
        (state.superGroups ?? []).some(
          (sg) => sg.slug.toLowerCase() === input.slug.toLowerCase(),
        )
      ) {
        throw new ApiError('Ya existe un grupo o súper grupo con ese identificador (slug).', 409);
      }

      const selectedInvitees =
        input.inviteeIds && input.inviteeIds.length > 0
          ? state.invitees.filter((inv) => input.inviteeIds!.includes(inv.id))
          : [];
      const mergedMembers = mergeInviteesIntoMembers(baseMembers, selectedInvitees);
      const effectiveSeats = isOpenGroup
        ? Math.max(1, input.reservedSeats ?? 2)
        : Math.max(input.reservedSeats ?? 2, mergedMembers.length);

      const groupId = crypto.randomUUID();
      const { nextMembers, nextInvitees, movedOutFromGroups } = applyGroupMembersToInviteeList(
        groupId,
        mergedMembers,
        [],
        state.invitees,
        now,
      );

      for (const moved of movedOutFromGroups) {
        const oldIdx = state.groups.findIndex((g) => g.id === moved.groupId);
        if (oldIdx !== -1) {
          const cleaned = removeInviteeFromGroupMembers(state.groups[oldIdx], moved.inviteeId);
          if (cleaned) state.groups[oldIdx] = cleaned;
        }
      }

      const created: InvitationGroup = {
        id: groupId,
        superGroupId,
        slug: input.slug,
        groupName: input.groupName,
        customMessage: input.customMessage,
        reservedSeats: effectiveSeats,
        isOpenGroup,
        maxSeatsPerRsvp,
        showGroupAttendees,
        showGroupGiftActivity,
        members: nextMembers,
        createdAt: now,
      };
      state.groups.unshift(created);
      state.invitees = nextInvitees;
      await writeLocalState(state);
      return created;
    });
  }

  const supabase = getSupabaseAdmin();
  const { data: sgSlugConflict } = await supabase
    .from('super_groups')
    .select('id')
    .ilike('slug', input.slug)
    .maybeSingle();
  if (sgSlugConflict) {
    throw new ApiError('Ya existe un súper grupo con ese identificador (slug).', 409);
  }

  let mergedMembers = baseMembers;
  if (input.inviteeIds && input.inviteeIds.length > 0) {
    const { data: invRows } = await supabase
      .from('invitees')
      .select('*')
      .in('id', input.inviteeIds);
    if (invRows && invRows.length > 0) {
      mergedMembers = mergeInviteesIntoMembers(
        mergedMembers,
        invRows.map(mapInviteeFromDb),
      );
    }
  }

  const effectiveSeats = isOpenGroup
    ? Math.max(1, input.reservedSeats ?? 2)
    : Math.max(input.reservedSeats ?? 2, mergedMembers.length);

  const baseRow = {
    slug: input.slug,
    group_name: input.groupName,
    custom_message: input.customMessage,
    reserved_seats: effectiveSeats,
  };

  let { data, error } = await supabase
    .from('invitation_groups')
    .insert({
      ...baseRow,
      members: mergedMembers,
      is_open_group: isOpenGroup,
      max_seats_per_rsvp: maxSeatsPerRsvp,
      show_group_attendees: showGroupAttendees,
      show_group_gift_activity: showGroupGiftActivity,
      ...(superGroupId !== null ? { super_group_id: superGroupId } : {}),
    })
    .select('*')
    .single();

  if (error && isMissingColumnError(error)) {
    const retry = await supabase
      .from('invitation_groups')
      .insert(baseRow)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    if (error.code === '23505') {
      throw new ApiError('Ya existe un grupo con ese identificador (slug).', 409);
    }
    throw new Error(error.message);
  }
  const createdGroup = mapGroupFromDb(data);
  const syncedMembers = await syncGroupMembersToSupabaseInvitees(
    supabase,
    createdGroup.id,
    mergedMembers,
    [],
  );
  return { ...createdGroup, members: syncedMembers };
}

export async function updateGroup(
  id: string,
  patch: GroupPatchInput,
): Promise<InvitationGroup> {
  const normalizedMembers =
    patch.members !== undefined ? normalizeMemberInputs(patch.members) : undefined;
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.groups.findIndex((g) => g.id === id);
      if (idx === -1) throw new ApiError('Grupo no encontrado.', 404);
      const current = state.groups[idx];
      const previousMembers = current.members ?? [];
      let mergedMembers = normalizedMembers ?? previousMembers;
      if (patch.inviteeIds && patch.inviteeIds.length > 0) {
        const selected = state.invitees.filter((inv) =>
          patch.inviteeIds!.includes(inv.id),
        );
        mergedMembers = mergeInviteesIntoMembers(mergedMembers, selected);
      }

      const shouldSyncMembers =
        normalizedMembers !== undefined || (patch.inviteeIds && patch.inviteeIds.length > 0);
      const synced = shouldSyncMembers
        ? applyGroupMembersToInviteeList(
            id,
            mergedMembers,
            normalizedMembers !== undefined ? previousMembers : mergedMembers,
            state.invitees,
            now,
            patch.deleteRemovedInviteeIds ?? [],
          )
        : { nextMembers: mergedMembers, nextInvitees: state.invitees, movedOutFromGroups: [] };

      for (const moved of synced.movedOutFromGroups) {
        const oldIdx = state.groups.findIndex((g) => g.id === moved.groupId);
        if (oldIdx !== -1 && oldIdx !== idx) {
          const cleaned = removeInviteeFromGroupMembers(state.groups[oldIdx], moved.inviteeId);
          if (cleaned) state.groups[oldIdx] = cleaned;
        }
      }

      const nextOpen = patch.isOpenGroup ?? current.isOpenGroup;
      const nextSeats = nextOpen
        ? Math.max(1, patch.reservedSeats ?? current.reservedSeats)
        : shouldSyncMembers && synced.nextMembers.length > 0
          ? patch.reservedSeats !== undefined
            ? Math.max(patch.reservedSeats, synced.nextMembers.length)
            : synced.nextMembers.length
          : Math.max(patch.reservedSeats ?? current.reservedSeats, synced.nextMembers.length);
      const updated: InvitationGroup = {
        ...current,
        superGroupId:
          patch.superGroupId !== undefined ? patch.superGroupId : current.superGroupId ?? null,
        groupName: patch.groupName ?? current.groupName,
        customMessage: patch.customMessage ?? current.customMessage,
        reservedSeats: nextSeats,
        isOpenGroup: nextOpen,
        maxSeatsPerRsvp: patch.maxSeatsPerRsvp ?? current.maxSeatsPerRsvp ?? 2,
        showGroupAttendees: patch.showGroupAttendees ?? current.showGroupAttendees ?? false,
        showGroupGiftActivity:
          patch.showGroupGiftActivity ?? current.showGroupGiftActivity ?? false,
        members: synced.nextMembers,
      };
      state.groups[idx] = updated;
      state.invitees = synced.nextInvitees;
      await writeLocalState(state);
      return updated;
    });
  }

  const supabase = getSupabaseAdmin();
  const { data: currentRow, error: fetchErr } = await supabase
    .from('invitation_groups')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (fetchErr) throw new Error(fetchErr.message);
  if (!currentRow) throw new ApiError('Grupo no encontrado.', 404);
  const currentGroup = mapGroupFromDb(currentRow);
  const previousMembers = currentGroup.members ?? [];

  let nextMembers = normalizedMembers ?? previousMembers;
  if (patch.inviteeIds && patch.inviteeIds.length > 0) {
    const { data: invRows } = await supabase
      .from('invitees')
      .select('*')
      .in('id', patch.inviteeIds);
    if (invRows && invRows.length > 0) {
      nextMembers = mergeInviteesIntoMembers(nextMembers, invRows.map(mapInviteeFromDb));
    }
  }

  const shouldWriteMembers =
    normalizedMembers !== undefined || (patch.inviteeIds && patch.inviteeIds.length > 0);
  const nextOpen = patch.isOpenGroup ?? currentGroup.isOpenGroup;
  const nextSeats = nextOpen
    ? Math.max(1, patch.reservedSeats ?? currentGroup.reservedSeats)
    : shouldWriteMembers && nextMembers.length > 0
      ? patch.reservedSeats !== undefined
        ? Math.max(patch.reservedSeats, nextMembers.length)
        : nextMembers.length
      : Math.max(patch.reservedSeats ?? currentGroup.reservedSeats, nextMembers.length);
  const dbPatch: Record<string, unknown> = {};
  if (patch.groupName !== undefined) dbPatch.group_name = patch.groupName;
  if (patch.customMessage !== undefined) dbPatch.custom_message = patch.customMessage;
  if (patch.reservedSeats !== undefined || shouldWriteMembers) {
    dbPatch.reserved_seats = nextSeats;
  }
  if (patch.isOpenGroup !== undefined) dbPatch.is_open_group = patch.isOpenGroup;
  if (patch.maxSeatsPerRsvp !== undefined) {
    dbPatch.max_seats_per_rsvp = patch.maxSeatsPerRsvp;
  }
  if (patch.showGroupAttendees !== undefined) {
    dbPatch.show_group_attendees = patch.showGroupAttendees;
  }
  if (patch.showGroupGiftActivity !== undefined) {
    dbPatch.show_group_gift_activity = patch.showGroupGiftActivity;
  }
  if (patch.superGroupId !== undefined) {
    dbPatch.super_group_id = patch.superGroupId;
  }
  if (shouldWriteMembers) {
    dbPatch.members = nextMembers;
  }

  let { data, error } = await supabase
    .from('invitation_groups')
    .update(dbPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error && isMissingColumnError(error)) {
    const fallbackPatch = { ...dbPatch };
    delete fallbackPatch.members;
    delete fallbackPatch.is_open_group;
    delete fallbackPatch.max_seats_per_rsvp;
    delete fallbackPatch.show_group_attendees;
    delete fallbackPatch.show_group_gift_activity;
    delete fallbackPatch.super_group_id;
    const retry = await supabase
      .from('invitation_groups')
      .update(fallbackPatch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw new Error(error.message);
  if (!data) throw new ApiError('Grupo no encontrado.', 404);
  const updatedGroup = mapGroupFromDb(data);

  if (shouldWriteMembers) {
    const syncedMembers = await syncGroupMembersToSupabaseInvitees(
      supabase,
      id,
      nextMembers,
      normalizedMembers !== undefined ? previousMembers : nextMembers,
      patch.deleteRemovedInviteeIds ?? [],
    );
    return { ...updatedGroup, members: syncedMembers };
  }
  return updatedGroup;
}

export async function deleteGroup(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.groups = state.groups.filter((g) => g.id !== id);
      state.invitees = state.invitees.map((inv) =>
        inv.groupId === id ? { ...inv, groupId: null } : inv,
      );
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('invitation_groups').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ============================================================================
// Súper Grupos (Súper Familias que agrupan varias familias nucleares)
// ============================================================================

export async function createSuperGroup(input: SuperGroupInput): Promise<SuperGroup> {
  const now = new Date().toISOString();
  const assignedIds = Array.from(new Set(input.groupIds ?? []));

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const slugLower = input.slug.toLowerCase();
      if (
        (state.superGroups ?? []).some((sg) => sg.slug.toLowerCase() === slugLower) ||
        state.groups.some((g) => g.slug.toLowerCase() === slugLower)
      ) {
        throw new ApiError(
          'Ya existe un grupo o súper grupo con ese identificador (slug).',
          409,
        );
      }

      const created: SuperGroup = {
        id: crypto.randomUUID(),
        slug: slugLower,
        name: input.name,
        customMessage: input.customMessage ?? '',
        shareAttendees: input.shareAttendees !== false,
        shareGiftActivity: input.shareGiftActivity !== false,
        createdAt: now,
      };
      state.superGroups = [created, ...(state.superGroups ?? [])];

      if (assignedIds.length > 0) {
        const idSet = new Set(assignedIds);
        state.groups = state.groups.map((g) =>
          idSet.has(g.id) ? { ...g, superGroupId: created.id } : g,
        );
      }

      await writeLocalState(state);
      return created;
    });
  }

  const supabase = getSupabaseAdmin();
  const slugLower = input.slug.toLowerCase();
  const { data: groupConflict } = await supabase
    .from('invitation_groups')
    .select('id')
    .ilike('slug', slugLower)
    .maybeSingle();
  if (groupConflict) {
    throw new ApiError('Ya existe una familia con ese identificador (slug).', 409);
  }

  const { data, error } = await supabase
    .from('super_groups')
    .insert({
      slug: slugLower,
      name: input.name,
      custom_message: input.customMessage ?? '',
      share_attendees: input.shareAttendees !== false,
      share_gift_activity: input.shareGiftActivity !== false,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ApiError('Ya existe un súper grupo con ese identificador (slug).', 409);
    }
    throw new Error(error.message);
  }

  const created = mapSuperGroupFromDb(data);
  if (assignedIds.length > 0) {
    await supabase
      .from('invitation_groups')
      .update({ super_group_id: created.id })
      .in('id', assignedIds);
  }
  return created;
}

export async function updateSuperGroup(
  id: string,
  patch: SuperGroupPatchInput,
): Promise<SuperGroup> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = (state.superGroups ?? []).findIndex((sg) => sg.id === id);
      if (idx === -1) throw new ApiError('Súper grupo no encontrado.', 404);
      const current = state.superGroups[idx];
      const updated: SuperGroup = {
        ...current,
        name: patch.name ?? current.name,
        customMessage:
          patch.customMessage !== undefined ? patch.customMessage : current.customMessage,
        shareAttendees:
          patch.shareAttendees !== undefined ? patch.shareAttendees : current.shareAttendees,
        shareGiftActivity:
          patch.shareGiftActivity !== undefined
            ? patch.shareGiftActivity
            : current.shareGiftActivity,
      };
      state.superGroups[idx] = updated;

      if (patch.groupIds !== undefined) {
        const nextSet = new Set(patch.groupIds);
        state.groups = state.groups.map((g) => {
          if (nextSet.has(g.id)) return { ...g, superGroupId: id };
          if (g.superGroupId === id) return { ...g, superGroupId: null };
          return g;
        });
      }

      await writeLocalState(state);
      return updated;
    });
  }

  const supabase = getSupabaseAdmin();
  const dbPatch: Record<string, unknown> = {};
  if (patch.name !== undefined) dbPatch.name = patch.name;
  if (patch.customMessage !== undefined) dbPatch.custom_message = patch.customMessage;
  if (patch.shareAttendees !== undefined) dbPatch.share_attendees = patch.shareAttendees;
  if (patch.shareGiftActivity !== undefined) {
    dbPatch.share_gift_activity = patch.shareGiftActivity;
  }

  let data: Record<string, unknown>;
  if (Object.keys(dbPatch).length > 0) {
    const res = await supabase
      .from('super_groups')
      .update(dbPatch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (res.error) throw new Error(res.error.message);
    if (!res.data) throw new ApiError('Súper grupo no encontrado.', 404);
    data = res.data;
  } else {
    const res = await supabase
      .from('super_groups')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (res.error) throw new Error(res.error.message);
    if (!res.data) throw new ApiError('Súper grupo no encontrado.', 404);
    data = res.data;
  }

  if (patch.groupIds !== undefined) {
    await supabase
      .from('invitation_groups')
      .update({ super_group_id: null })
      .eq('super_group_id', id);
    if (patch.groupIds.length > 0) {
      await supabase
        .from('invitation_groups')
        .update({ super_group_id: id })
        .in('id', patch.groupIds);
    }
  }

  return mapSuperGroupFromDb(data);
}

export async function deleteSuperGroup(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.superGroups = (state.superGroups ?? []).filter((sg) => sg.id !== id);
      state.groups = state.groups.map((g) =>
        g.superGroupId === id ? { ...g, superGroupId: null } : g,
      );
      state.groupPools = (state.groupPools ?? []).map((p) =>
        p.superGroupId === id ? { ...p, superGroupId: null } : p,
      );
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('super_groups').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
