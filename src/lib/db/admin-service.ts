import crypto from 'node:crypto';
import { getAdminPasswordConfig } from '../auth';
import type {
  AdminDashboardPayload,
  ContributionStatus,
  EventSettings,
  GiftRecord,
  PrivateContribution,
  PrivateRsvp,
} from '../types';
import type {
  AdminRsvpPatchInput,
  GiftInput,
  GiftPatchInput,
  SettingsPatchInput,
} from '../validators';
import { ApiError, getSupabaseAdmin, isMissingColumnError, isSupabaseConfigured } from './client';
import { readLocalState, withLocalLock, writeLocalState } from './local-store';
import {
  loadDatabaseState,
  mapContributionFromDb,
  mapGiftFromDb,
  mapRsvpFromDb,
  mapSettingsFromDb,
} from './mappers';

export async function getAdminDashboard(): Promise<AdminDashboardPayload> {
  const state = await loadDatabaseState();
  const { usingDefaultPassword } = getAdminPasswordConfig();
  let migration006Pending = false;
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from('event_settings')
        .select('*')
        .eq('id', 'default')
        .maybeSingle();
      if (data && !('theme_variant' in data)) {
        migration006Pending = true;
      }
    } catch {
      migration006Pending = false;
    }
  }
  return {
    ...state,
    storageMode: isSupabaseConfigured() ? 'supabase' : 'local-json',
    migration006Pending,
    usingDefaultPassword,
  };
}

export async function createGift(input: GiftInput): Promise<GiftRecord> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const created: GiftRecord = {
        id: crypto.randomUUID(),
        title: input.title,
        description: input.description,
        category: input.category,
        targetAmount: input.targetAmount,
        maxUnits: input.category === 'individual' ? Math.max(1, input.maxUnits ?? 1) : 1,
        imageUrl: input.imageUrl,
        referenceUrl: input.referenceUrl ?? null,
        sortOrder: input.sortOrder ?? state.gifts.length + 1,
        isActive: input.isActive ?? true,
        createdAt: new Date().toISOString(),
      };
      state.gifts.push(created);
      await writeLocalState(state);
      return created;
    });
  }

  const supabase = getSupabaseAdmin();
  const effectiveMaxUnits =
    input.category === 'individual' ? Math.max(1, input.maxUnits ?? 1) : 1;
  const insertRow: Record<string, unknown> = {
    title: input.title,
    description: input.description,
    category: input.category,
    target_amount: input.targetAmount,
    image_url: input.imageUrl,
    reference_url: input.referenceUrl ?? null,
    sort_order: input.sortOrder ?? 0,
    is_active: input.isActive ?? true,
  };
  if (effectiveMaxUnits > 1) {
    insertRow.max_units = effectiveMaxUnits;
  }
  const { data, error } = await supabase
    .from('gifts')
    .insert(insertRow)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return mapGiftFromDb(data);
}

export async function updateGift(id: string, patch: GiftPatchInput): Promise<GiftRecord> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.gifts.findIndex((g) => g.id === id);
      if (idx === -1) throw new ApiError('Regalo no encontrado.', 404);
      const current = state.gifts[idx];
      const updated: GiftRecord = {
        ...current,
        title: patch.title ?? current.title,
        description: patch.description ?? current.description,
        category: patch.category ?? current.category,
        targetAmount: patch.targetAmount ?? current.targetAmount,
        maxUnits:
          patch.maxUnits !== undefined
            ? Math.max(1, patch.maxUnits)
            : current.maxUnits ?? 1,
        imageUrl: patch.imageUrl ?? current.imageUrl,
        referenceUrl:
          patch.referenceUrl !== undefined ? patch.referenceUrl : current.referenceUrl,
        sortOrder: patch.sortOrder ?? current.sortOrder,
        isActive: patch.isActive ?? current.isActive,
      };
      state.gifts[idx] = updated;
      await writeLocalState(state);
      return updated;
    });
  }

  const supabase = getSupabaseAdmin();
  const dbPatch: Record<string, unknown> = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
  if (patch.description !== undefined) dbPatch.description = patch.description;
  if (patch.category !== undefined) dbPatch.category = patch.category;
  if (patch.targetAmount !== undefined) dbPatch.target_amount = patch.targetAmount;
  if (patch.maxUnits !== undefined) dbPatch.max_units = Math.max(1, patch.maxUnits);
  if (patch.imageUrl !== undefined) dbPatch.image_url = patch.imageUrl;
  if (patch.referenceUrl !== undefined) dbPatch.reference_url = patch.referenceUrl;
  if (patch.sortOrder !== undefined) dbPatch.sort_order = patch.sortOrder;
  if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;

  const { data, error } = await supabase
    .from('gifts')
    .update(dbPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new ApiError('Regalo no encontrado.', 404);
  return mapGiftFromDb(data);
}

export async function deleteGift(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const exists = state.gifts.some((g) => g.id === id);
      if (!exists) throw new ApiError('Regalo no encontrado.', 404);
      state.gifts = state.gifts.filter((g) => g.id !== id);
      state.contributions = state.contributions.filter((c) => c.giftId !== id);
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('gifts').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateContributionStatus(
  id: string,
  status: ContributionStatus,
): Promise<PrivateContribution> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.contributions.findIndex((c) => c.id === id);
      if (idx === -1) throw new ApiError('Aporte no encontrado.', 404);
      state.contributions[idx] = { ...state.contributions[idx], status };
      await writeLocalState(state);
      return state.contributions[idx];
    });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('gift_contributions')
    .update({ status })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new ApiError('Aporte no encontrado.', 404);
  return mapContributionFromDb(data);
}

export async function deleteContribution(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.contributions = state.contributions.filter((c) => c.id !== id);
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('gift_contributions').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateRsvpAdmin(
  id: string,
  patch: AdminRsvpPatchInput,
): Promise<PrivateRsvp> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.rsvps.findIndex((r) => r.id === id);
      if (idx === -1) throw new ApiError('Confirmación no encontrada.', 404);
      const current = state.rsvps[idx];

      let attending = patch.attending !== undefined ? patch.attending : current.attending;
      let alreadyRegisteredByFamily =
        patch.alreadyRegisteredByFamily !== undefined
          ? patch.alreadyRegisteredByFamily
          : Boolean(current.alreadyRegisteredByFamily);
      let adultsCount =
        patch.adultsCount !== undefined ? patch.adultsCount : current.adultsCount;
      let childrenCount =
        patch.childrenCount !== undefined ? patch.childrenCount : current.childrenCount;
      let companionsNotes =
        patch.companionsNotes !== undefined ? patch.companionsNotes : current.companionsNotes;
      let confirmedMemberIds =
        patch.confirmedMemberIds !== undefined
          ? patch.confirmedMemberIds
          : current.confirmedMemberIds ?? [];

      if (patch.alreadyRegisteredByFamily === true) {
        attending = true;
        adultsCount = 0;
        childrenCount = 0;
        confirmedMemberIds = [];
        if (patch.companionsNotes === undefined) {
          companionsNotes = 'Cupo ya contado por un familiar del grupo';
        }
      } else if (attending === false) {
        alreadyRegisteredByFamily = false;
        adultsCount = 0;
        childrenCount = 0;
        confirmedMemberIds = [];
      } else if (
        (patch.adultsCount !== undefined && patch.adultsCount > 0) ||
        (patch.childrenCount !== undefined && patch.childrenCount > 0)
      ) {
        if (patch.alreadyRegisteredByFamily === undefined) {
          alreadyRegisteredByFamily = false;
        }
      }

      const updated: PrivateRsvp = {
        ...current,
        attending,
        alreadyRegisteredByFamily,
        adultsCount,
        childrenCount,
        companionsNotes,
        groupSlug: patch.groupSlug !== undefined ? patch.groupSlug : current.groupSlug,
        confirmedMemberIds,
        showDedicationPublicly:
          patch.showDedicationPublicly !== undefined
            ? patch.showDedicationPublicly
            : current.showDedicationPublicly,
        dedicationMessage:
          patch.dedicationMessage !== undefined
            ? patch.dedicationMessage
            : current.dedicationMessage,
      };
      state.rsvps[idx] = updated;
      await writeLocalState(state);
      return updated;
    });
  }

  const supabase = getSupabaseAdmin();
  const dbPatch: Record<string, unknown> = {};
  if (patch.showDedicationPublicly !== undefined) {
    dbPatch.show_dedication_publicly = patch.showDedicationPublicly;
  }
  if (patch.dedicationMessage !== undefined) {
    dbPatch.dedication_message = patch.dedicationMessage;
  }
  if (patch.groupSlug !== undefined) {
    dbPatch.group_slug = patch.groupSlug;
  }

  if (patch.alreadyRegisteredByFamily === true) {
    dbPatch.attending = true;
    dbPatch.already_registered_by_family = true;
    dbPatch.adults_count = 0;
    dbPatch.children_count = 0;
    dbPatch.confirmed_member_ids = [];
    dbPatch.companions_notes =
      patch.companionsNotes !== undefined
        ? patch.companionsNotes
        : 'Cupo ya contado por un familiar del grupo';
  } else {
    if (patch.attending !== undefined) {
      dbPatch.attending = patch.attending;
      if (patch.attending === false) {
        dbPatch.already_registered_by_family = false;
        dbPatch.adults_count = 0;
        dbPatch.children_count = 0;
        dbPatch.confirmed_member_ids = [];
      }
    }
    if (patch.alreadyRegisteredByFamily !== undefined) {
      dbPatch.already_registered_by_family = patch.alreadyRegisteredByFamily;
    }
    if (patch.adultsCount !== undefined) {
      dbPatch.adults_count = patch.adultsCount;
    }
    if (patch.childrenCount !== undefined) {
      dbPatch.children_count = patch.childrenCount;
    }
    if (patch.companionsNotes !== undefined) {
      dbPatch.companions_notes = patch.companionsNotes;
    }
    if (patch.confirmedMemberIds !== undefined) {
      dbPatch.confirmed_member_ids = patch.confirmedMemberIds;
    }
  }

  let { data, error } = await supabase
    .from('rsvps')
    .update(dbPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error && isMissingColumnError(error)) {
    const fallbackPatch = { ...dbPatch };
    delete fallbackPatch.already_registered_by_family;
    delete fallbackPatch.confirmed_member_ids;
    const retry = await supabase
      .from('rsvps')
      .update(fallbackPatch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw new Error(error.message);
  if (!data) throw new ApiError('Confirmación no encontrada.', 404);
  return mapRsvpFromDb(data);
}

export async function updateRsvpModeration(
  id: string,
  patch: { showDedicationPublicly?: boolean; dedicationMessage?: string | null },
): Promise<PrivateRsvp> {
  return updateRsvpAdmin(id, patch);
}

export async function deleteRsvp(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.rsvps = state.rsvps.filter((r) => r.id !== id);
      state.contributions = state.contributions.filter((c) => c.rsvpId !== id);
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('rsvps').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateEventSettings(patch: SettingsPatchInput): Promise<EventSettings> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.settings = {
        ...state.settings,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await writeLocalState(state);
      return state.settings;
    });
  }

  const supabase = getSupabaseAdmin();
  const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.babyName !== undefined) dbPatch.baby_name = patch.babyName;
  if (patch.parentsNames !== undefined) dbPatch.parents_names = patch.parentsNames;
  if (patch.invitationPhrase !== undefined) dbPatch.invitation_phrase = patch.invitationPhrase;
  if (patch.eventDate !== undefined) dbPatch.event_date = patch.eventDate;
  if (patch.eventTimeLabel !== undefined) dbPatch.event_time_label = patch.eventTimeLabel;
  if (patch.locationName !== undefined) dbPatch.location_name = patch.locationName;
  if (patch.locationAddress !== undefined) dbPatch.location_address = patch.locationAddress;
  if (patch.mapsUrl !== undefined) dbPatch.maps_url = patch.mapsUrl;
  if (patch.nequiNumber !== undefined) dbPatch.nequi_number = patch.nequiNumber;
  if (patch.nequiQrUrl !== undefined) dbPatch.nequi_qr_url = patch.nequiQrUrl;
  if (patch.llaveBreB !== undefined) dbPatch.llave_bre_b = patch.llaveBreB;
  if (patch.whatsappContact !== undefined) dbPatch.whatsapp_contact = patch.whatsappContact;
  if (patch.communalShortfallNote !== undefined) {
    dbPatch.communal_shortfall_note = patch.communalShortfallNote;
  }
  if (patch.themeVariant !== undefined) dbPatch.theme_variant = patch.themeVariant;
  if (patch.balloonStyle !== undefined) dbPatch.balloon_style = patch.balloonStyle;
  if (patch.fontPreset !== undefined) dbPatch.font_preset = patch.fontPreset;
  if (patch.giftGratitudeNote !== undefined) {
    dbPatch.gift_gratitude_note = patch.giftGratitudeNote;
  }

  const touchesAppearance =
    patch.themeVariant !== undefined ||
    patch.balloonStyle !== undefined ||
    patch.fontPreset !== undefined ||
    patch.giftGratitudeNote !== undefined;

  let { data, error } = await supabase
    .from('event_settings')
    .update(dbPatch)
    .eq('id', 'default')
    .select('*')
    .single();

  if (error && isMissingColumnError(error)) {
    if (touchesAppearance) {
      throw new ApiError(
        'Falta aplicar la migración 006 en Supabase para guardar cambios de apariencia (tema, globos, tipografía o nota de gratitud). Ejecuta supabase/migrations/006_saas_themes_invitees_privacy_pools.sql y vuelve a intentar.',
        503,
        'MIGRATION_006_REQUIRED',
      );
    }
    const fallbackPatch = { ...dbPatch };
    delete fallbackPatch.theme_variant;
    delete fallbackPatch.balloon_style;
    delete fallbackPatch.font_preset;
    delete fallbackPatch.gift_gratitude_note;
    const retry = await supabase
      .from('event_settings')
      .update(fallbackPatch)
      .eq('id', 'default')
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw new Error(error.message);
  return mapSettingsFromDb(data);
}
