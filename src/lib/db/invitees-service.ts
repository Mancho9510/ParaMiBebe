import crypto from 'node:crypto';
import { normalizePhoneDigits } from '../family-dedup';
import type { FamilySide, InviteeRecord } from '../types';
import {
  normalizePhone,
  type InviteeBulkImportInput,
  type InviteeInput,
  type InviteePatchInput,
} from '../validators';
import {
  ApiError,
  getSupabaseAdmin,
  isMissingTableOrColumnError,
  isSupabaseConfigured,
} from './client';
import { syncInviteesWithSupabaseGroup } from './groups-service';
import { readLocalState, withLocalLock, writeLocalState } from './local-store';
import {
  loadDatabaseState,
  mapInviteeFromDb,
  removeInviteeFromGroupMembers,
  syncInviteesIntoGroupMembers,
} from './mappers';

export async function listInvitees(): Promise<InviteeRecord[]> {
  const state = await loadDatabaseState();
  return state.invitees;
}

export async function createInvitee(input: InviteeInput): Promise<InviteeRecord> {
  const now = new Date().toISOString();
  const phoneNorm = normalizePhoneDigits(input.phone);

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const created: InviteeRecord = {
        id: crypto.randomUUID(),
        fullName: input.fullName,
        phone: input.phone,
        phoneNormalized: phoneNorm,
        familySide: input.familySide ?? 'unspecified',
        groupId: input.groupId ?? null,
        assignedSeats: input.assignedSeats ?? null,
        inviteStatus: 'draft',
        lastSentAt: null,
        dismissedDuplicateOf: null,
        notes: input.notes ?? null,
        createdAt: now,
      };
      state.invitees.unshift(created);
      if (created.groupId) {
        const gIdx = state.groups.findIndex((g) => g.id === created.groupId);
        if (gIdx !== -1) {
          state.groups[gIdx] = syncInviteesIntoGroupMembers(state.groups[gIdx], [created]);
        }
      }
      await writeLocalState(state);
      return created;
    });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('invitees')
    .insert({
      full_name: input.fullName,
      phone: input.phone,
      phone_normalized: phoneNorm,
      family_side: input.familySide ?? 'unspecified',
      group_id: input.groupId ?? null,
      assigned_seats: input.assignedSeats ?? null,
      notes: input.notes ?? null,
    })
    .select('*')
    .single();
  if (error) {
    if (isMissingTableOrColumnError(error)) {
      throw new ApiError(
        'La tabla invitees aún no existe en Supabase. Ejecuta la migración 006 en el SQL Editor.',
        503,
      );
    }
    if (error.code === '23503') {
      throw new ApiError(
        'El grupo seleccionado ya no existe. Recarga el panel e intenta de nuevo.',
        400,
      );
    }
    console.error('[Supabase createInvitee error]', error);
    throw new ApiError(
      `No se pudo guardar el invitado en base de datos: ${error.message}`,
      500,
    );
  }
  const created = mapInviteeFromDb(data);
  if (created.groupId) {
    await syncInviteesWithSupabaseGroup(supabase, created.groupId, {
      upsertInvitees: [created],
    });
  }
  return created;
}

function parseBulkInviteeLines(
  input: InviteeBulkImportInput,
): Array<{ fullName: string; phone: string; familySide: FamilySide; notes: string | null }> {
  const countryDigits = input.defaultCountryCode.replace(/\D/g, '') || '57';
  const lines = input.rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: Array<{
    fullName: string;
    phone: string;
    familySide: FamilySide;
    notes: string | null;
  }> = [];

  for (const line of lines) {
    // Soporta "Nombre, Teléfono", "Nombre; Teléfono", "Nombre\tTeléfono" o "Nombre - Teléfono"
    const parts = line
      .split(/[,;\t|]+|\s+-\s+/)
      .map((p) => p.trim())
      .filter(Boolean);

    let nameCandidate = '';
    let phoneCandidate = '';
    let side: FamilySide = input.defaultFamilySide;
    let notes: string | null = null;

    if (parts.length >= 2) {
      const digitIndex = parts.findIndex((p) => p.replace(/\D/g, '').length >= 7);
      if (digitIndex !== -1) {
        phoneCandidate = parts[digitIndex];
        nameCandidate = parts.filter((_, idx) => idx !== digitIndex)[0] ?? '';
      } else {
        nameCandidate = parts[0];
        phoneCandidate = parts[1];
      }
      if (parts[2]) {
        const lowerTag = parts[2].toLowerCase();
        if (lowerTag === 'papa' || lowerTag === 'papá' || lowerTag === 'dad') {
          side = 'dad';
        } else if (lowerTag === 'mama' || lowerTag === 'mamá' || lowerTag === 'mom') {
          side = 'mom';
        } else if (lowerTag === 'ambos' || lowerTag === 'both') {
          side = 'both';
        } else {
          notes = parts[2];
        }
      }
    } else {
      const match = line.match(/^(.*?)(\+?\d[\d\s\-()]{6,18}\d)$/);
      if (match) {
        nameCandidate = match[1].trim();
        phoneCandidate = match[2].trim();
      }
    }

    const cleanName = nameCandidate.replace(/\s+/g, ' ').trim();
    let cleanPhone = phoneCandidate.replace(/[^\d+]/g, '');
    if (!cleanPhone.startsWith('+') && cleanPhone.length === 10 && !cleanPhone.startsWith(countryDigits)) {
      cleanPhone = `+${countryDigits}${cleanPhone}`;
    } else if (!cleanPhone.startsWith('+') && cleanPhone.length >= 7) {
      cleanPhone = `+${cleanPhone}`;
    }

    if (cleanName.length >= 2 && /^\+?\d{7,15}$/.test(cleanPhone)) {
      parsed.push({
        fullName: cleanName.slice(0, 100),
        phone: cleanPhone,
        familySide: side,
        notes,
      });
    }
  }

  return parsed;
}

export async function bulkCreateInvitees(input: InviteeBulkImportInput): Promise<{
  created: InviteeRecord[];
  skippedCount: number;
}> {
  const entries = parseBulkInviteeLines(input);
  if (entries.length === 0) {
    throw new ApiError(
      'No se encontraron líneas válidas. Usa el formato "Nombre Completo, 3001234567" una persona por línea.',
      400,
    );
  }

  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const created: InviteeRecord[] = entries.map((entry) => ({
        id: crypto.randomUUID(),
        fullName: entry.fullName,
        phone: entry.phone,
        phoneNormalized: normalizePhoneDigits(entry.phone),
        familySide: entry.familySide,
        groupId: input.defaultGroupId ?? null,
        assignedSeats: null,
        inviteStatus: 'draft',
        lastSentAt: null,
        dismissedDuplicateOf: null,
        notes: entry.notes,
        createdAt: now,
      }));
      state.invitees = [...created, ...state.invitees];
      if (input.defaultGroupId) {
        const gIdx = state.groups.findIndex((g) => g.id === input.defaultGroupId);
        if (gIdx !== -1) {
          state.groups[gIdx] = syncInviteesIntoGroupMembers(state.groups[gIdx], created);
        }
      }
      await writeLocalState(state);
      return {
        created,
        skippedCount: Math.max(
          0,
          input.rawText.split(/\r?\n/).filter((l) => l.trim()).length - entries.length,
        ),
      };
    });
  }

  const supabase = getSupabaseAdmin();
  const rows = entries.map((entry) => ({
    full_name: entry.fullName,
    phone: entry.phone,
    phone_normalized: normalizePhoneDigits(entry.phone),
    family_side: entry.familySide,
    group_id: input.defaultGroupId ?? null,
    notes: entry.notes,
  }));

  const { data, error } = await supabase.from('invitees').insert(rows).select('*');
  if (error) {
    if (isMissingTableOrColumnError(error)) {
      throw new ApiError(
        'La tabla invitees aún no existe en Supabase. Ejecuta la migración 006 en el SQL Editor.',
        503,
      );
    }
    if (error.code === '23503') {
      throw new ApiError(
        'El grupo seleccionado ya no existe. Recarga el panel e intenta de nuevo.',
        400,
      );
    }
    console.error('[Supabase bulkCreateInvitees error]', error);
    throw new ApiError(
      `No se pudo importar la lista en base de datos: ${error.message}`,
      500,
    );
  }

  const created = (data || []).map(mapInviteeFromDb);
  if (input.defaultGroupId && created.length > 0) {
    await syncInviteesWithSupabaseGroup(supabase, input.defaultGroupId, {
      upsertInvitees: created,
    });
  }

  return {
    created,
    skippedCount: Math.max(
      0,
      input.rawText.split(/\r?\n/).filter((l) => l.trim()).length - entries.length,
    ),
  };
}

export async function updateInvitee(
  id: string,
  patch: InviteePatchInput,
): Promise<InviteeRecord> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.invitees.findIndex((i) => i.id === id);
      if (idx === -1) throw new ApiError('Invitado no encontrado.', 404);
      const current = state.invitees[idx];
      const nextPhone = patch.phone ?? current.phone;
      const updated: InviteeRecord = {
        ...current,
        fullName: patch.fullName ?? current.fullName,
        phone: nextPhone,
        phoneNormalized: normalizePhoneDigits(nextPhone),
        familySide: patch.familySide ?? current.familySide,
        groupId: patch.groupId !== undefined ? patch.groupId : current.groupId,
        assignedSeats:
          patch.assignedSeats !== undefined ? patch.assignedSeats : current.assignedSeats,
        inviteStatus: patch.inviteStatus ?? current.inviteStatus,
        lastSentAt:
          patch.lastSentAt !== undefined
            ? patch.lastSentAt
            : patch.inviteStatus === 'sent'
              ? new Date().toISOString()
              : current.lastSentAt,
        dismissedDuplicateOf:
          patch.dismissedDuplicateOf !== undefined
            ? patch.dismissedDuplicateOf
            : current.dismissedDuplicateOf,
        notes: patch.notes !== undefined ? patch.notes : current.notes,
      };
      state.invitees[idx] = updated;

      if (current.groupId && current.groupId !== updated.groupId) {
        const oldIdx = state.groups.findIndex((g) => g.id === current.groupId);
        if (oldIdx !== -1) {
          const cleaned = removeInviteeFromGroupMembers(state.groups[oldIdx], updated.id);
          if (cleaned) state.groups[oldIdx] = cleaned;
        }
      }
      if (updated.groupId) {
        const newIdx = state.groups.findIndex((g) => g.id === updated.groupId);
        if (newIdx !== -1) {
          state.groups[newIdx] = syncInviteesIntoGroupMembers(state.groups[newIdx], [updated]);
        }
      }

      await writeLocalState(state);
      return updated;
    });
  }

  const supabase = getSupabaseAdmin();
  const { data: existingRow } = await supabase
    .from('invitees')
    .select('id,group_id')
    .eq('id', id)
    .maybeSingle();
  const previousGroupId = existingRow?.group_id ? String(existingRow.group_id) : null;

  const dbPatch: Record<string, unknown> = {};
  if (patch.fullName !== undefined) dbPatch.full_name = patch.fullName;
  if (patch.phone !== undefined) {
    dbPatch.phone = patch.phone;
    dbPatch.phone_normalized = normalizePhoneDigits(patch.phone);
  }
  if (patch.familySide !== undefined) dbPatch.family_side = patch.familySide;
  if (patch.groupId !== undefined) dbPatch.group_id = patch.groupId;
  if (patch.assignedSeats !== undefined) dbPatch.assigned_seats = patch.assignedSeats;
  if (patch.inviteStatus !== undefined) {
    dbPatch.invite_status = patch.inviteStatus;
    if (patch.inviteStatus === 'sent' && patch.lastSentAt === undefined) {
      dbPatch.last_sent_at = new Date().toISOString();
    }
  }
  if (patch.lastSentAt !== undefined) dbPatch.last_sent_at = patch.lastSentAt;
  if (patch.dismissedDuplicateOf !== undefined) {
    dbPatch.dismissed_duplicate_of = patch.dismissedDuplicateOf;
  }
  if (patch.notes !== undefined) dbPatch.notes = patch.notes;

  const { data, error } = await supabase
    .from('invitees')
    .update(dbPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new ApiError('Invitado no encontrado.', 404);
  const updated = mapInviteeFromDb(data);

  if (previousGroupId && previousGroupId !== updated.groupId) {
    await syncInviteesWithSupabaseGroup(supabase, previousGroupId, {
      removeInviteeId: updated.id,
    });
  }
  if (updated.groupId) {
    await syncInviteesWithSupabaseGroup(supabase, updated.groupId, {
      upsertInvitees: [updated],
    });
  }

  return updated;
}

export async function deleteInvitee(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const target = state.invitees.find((i) => i.id === id);
      state.invitees = state.invitees.filter((i) => i.id !== id);
      if (target?.groupId) {
        const gIdx = state.groups.findIndex((g) => g.id === target.groupId);
        if (gIdx !== -1) {
          const cleaned = removeInviteeFromGroupMembers(state.groups[gIdx], id);
          if (cleaned) state.groups[gIdx] = cleaned;
        }
      }
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { data: targetRow } = await supabase
    .from('invitees')
    .select('id,group_id')
    .eq('id', id)
    .maybeSingle();
  const prevGroupId = targetRow?.group_id ? String(targetRow.group_id) : null;

  const { error } = await supabase.from('invitees').delete().eq('id', id);
  if (error) throw new Error(error.message);

  if (prevGroupId) {
    await syncInviteesWithSupabaseGroup(supabase, prevGroupId, {
      removeInviteeId: id,
    });
  }
}
