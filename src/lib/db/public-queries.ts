import { findServerPhoneDuplicate, type ServerPhoneDuplicateResult } from '../family-dedup';
import { sanitizeBootstrapForPublic } from '../sanitize';
import type { DatabaseState, PublicBootstrapPayload } from '../types';
import type { RsvpDuplicateCheckInput } from '../validators';
import { getSupabaseAdmin, isSupabaseConfigured } from './client';
import { readLocalState } from './local-store';
import { loadDatabaseState, mapGroupFromDb, mapRsvpFromDb } from './mappers';
import { createInitialSeedState } from './seed';

export async function getBootstrapData(groupSlug?: string | null): Promise<PublicBootstrapPayload> {
  let state: DatabaseState;
  try {
    state = await loadDatabaseState();
  } catch (error) {
    console.error('[Bootstrap Supabase Error]', error);
    state = createInitialSeedState();
  }
  const normalizedSlug = groupSlug?.trim().toLowerCase() || '';
  const matchedGroup = normalizedSlug
    ? state.groups.find((g) => g.slug.toLowerCase() === normalizedSlug) ?? null
    : null;
  const matchedSuperGroup =
    normalizedSlug && !matchedGroup
      ? (state.superGroups ?? []).find((sg) => sg.slug.toLowerCase() === normalizedSlug) ?? null
      : null;

  return sanitizeBootstrapForPublic(state, matchedGroup, matchedSuperGroup);
}

export async function checkRsvpPhoneDuplicate(
  input: RsvpDuplicateCheckInput,
): Promise<ServerPhoneDuplicateResult> {
  const normalizedSlug = input.groupSlug?.trim().toLowerCase() || '';

  if (!isSupabaseConfigured()) {
    const state = await readLocalState();
    const matchedGroup = normalizedSlug
      ? state.groups.find((g) => g.slug.toLowerCase() === normalizedSlug)
      : undefined;
    return findServerPhoneDuplicate({
      guestPhone: input.guestPhone,
      group: matchedGroup,
      allRsvps: state.rsvps,
      allGroups: state.groups,
    });
  }

  const supabase = getSupabaseAdmin();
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

  return findServerPhoneDuplicate({
    guestPhone: input.guestPhone,
    group: matchedGroup,
    allRsvps,
    allGroups,
  });
}

export async function checkDatabaseHealth(): Promise<{
  supabaseConfigured: boolean;
  dbOk: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return { supabaseConfigured: false, dbOk: true };
  }
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('event_settings').select('id').limit(1);
    return { supabaseConfigured: true, dbOk: !error };
  } catch {
    return { supabaseConfigured: true, dbOk: false };
  }
}
