import crypto from 'node:crypto';
import type {
  GroupPoolPledgeRecord,
  GroupPoolRecord,
  PublicGroupPool,
  SuperGroup,
} from '../types';
import type { AdminGroupPoolPatchInput, GroupPoolActionInput } from '../validators';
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
  mapGroupPoolFromDb,
  mapGroupPoolPledgeFromDb,
  mapSuperGroupFromDb,
} from './mappers';

function toPublicGroupPool(
  pool: GroupPoolRecord,
  pledges: GroupPoolPledgeRecord[],
  scopeLabel: string | null = null,
): PublicGroupPool {
  const poolPledges = pledges
    .filter((pl) => pl.poolId === pool.id)
    .map((pl) => ({
      id: pl.id,
      firstName: pl.memberName.trim().split(/\s+/)[0] || 'Compañero',
      amount: Math.max(0, Number(pl.amount) || 0),
      status: pl.status,
      createdAt: pl.createdAt,
    }));
  const totalAmount = poolPledges.reduce((sum, pl) => sum + pl.amount, 0);
  return {
    id: pool.id,
    superGroupId: pool.superGroupId ?? null,
    scopeLabel,
    groupSlug: pool.groupSlug,
    giftId: pool.giftId,
    title: pool.title,
    targetAmount: pool.targetAmount,
    note: pool.note,
    createdByFirstName: pool.createdByName.trim().split(/\s+/)[0] || 'Organizador',
    totalAmount,
    pledges: poolPledges,
    createdAt: pool.createdAt,
  };
}

export async function executeGroupPoolAction(
  input: GroupPoolActionInput,
): Promise<PublicGroupPool> {
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const group = state.groups.find(
        (g) => g.slug.toLowerCase() === input.groupSlug.toLowerCase(),
      );
      if (!group) {
        throw new ApiError('El grupo indicado no existe.', 404);
      }
      const superGroup = group.superGroupId
        ? (state.superGroups ?? []).find((sg) => sg.id === group.superGroupId) ?? null
        : null;
      const canUsePools = Boolean(
        group.showGroupGiftActivity || superGroup?.shareGiftActivity,
      );
      if (!canUsePools) {
        throw new ApiError(
          'Este grupo no tiene habilitada la coordinación grupal de regalos.',
          403,
        );
      }

      if (input.action === 'create') {
        const shareSuper = Boolean(
          superGroup?.shareGiftActivity && input.shareWithSuperGroup !== false,
        );
        const pool: GroupPoolRecord = {
          id: crypto.randomUUID(),
          superGroupId: shareSuper && superGroup ? superGroup.id : null,
          groupSlug: group.slug,
          giftId: input.giftId ?? null,
          title: input.title,
          targetAmount: input.targetAmount ?? null,
          note: input.note ?? null,
          isActive: true,
          createdByName: input.createdByName,
          createdAt: now,
        };
        state.groupPools.unshift(pool);

        if ((input.initialAmount ?? 0) >= 1000 && input.initialPhone) {
          state.groupPoolPledges.push({
            id: crypto.randomUUID(),
            poolId: pool.id,
            rsvpId: null,
            memberName: input.createdByName,
            memberPhone: input.initialPhone,
            amount: input.initialAmount,
            deliveryMethod: input.deliveryMethod ?? 'nequi_llave',
            status: 'pending',
            createdAt: now,
          });
        }

        await writeLocalState(state);
        return toPublicGroupPool(
          pool,
          state.groupPoolPledges,
          shareSuper && superGroup ? superGroup.name : null,
        );
      }

      const siblingSlugs = new Set(
        superGroup && superGroup.shareGiftActivity
          ? state.groups
              .filter((g) => g.superGroupId === superGroup.id)
              .map((g) => g.slug.toLowerCase())
          : [group.slug.toLowerCase()],
      );

      const pool = state.groupPools.find(
        (p) =>
          p.id === input.poolId &&
          p.isActive &&
          (p.groupSlug.toLowerCase() === group.slug.toLowerCase() ||
            (Boolean(superGroup?.shareGiftActivity) &&
              (p.superGroupId === superGroup?.id ||
                siblingSlugs.has(p.groupSlug.toLowerCase())))),
      );
      if (!pool) {
        throw new ApiError('La vaquita grupal seleccionada no está disponible.', 404);
      }

      state.groupPoolPledges.push({
        id: crypto.randomUUID(),
        poolId: pool.id,
        rsvpId: null,
        memberName: input.memberName,
        memberPhone: input.memberPhone,
        amount: input.amount,
        deliveryMethod: input.deliveryMethod ?? 'nequi_llave',
        status: 'pending',
        createdAt: now,
      });

      await writeLocalState(state);
      return toPublicGroupPool(
        pool,
        state.groupPoolPledges,
        superGroup && superGroup.shareGiftActivity ? superGroup.name : null,
      );
    });
  }

  const supabase = getSupabaseAdmin();
  const { data: groupRow, error: groupErr } = await supabase
    .from('invitation_groups')
    .select('*')
    .ilike('slug', input.groupSlug)
    .maybeSingle();

  if (groupErr) throw new Error(groupErr.message);
  if (!groupRow) throw new ApiError('El grupo indicado no existe.', 404);
  const group = mapGroupFromDb(groupRow);

  let superGroup: SuperGroup | null = null;
  if (group.superGroupId) {
    const { data: sgRow, error: sgErr } = await supabase
      .from('super_groups')
      .select('*')
      .eq('id', group.superGroupId)
      .maybeSingle();
    if (sgErr && !isMissingTableOrColumnError(sgErr)) throw new Error(sgErr.message);
    if (sgRow) superGroup = mapSuperGroupFromDb(sgRow);
  }

  const canUsePools = Boolean(
    group.showGroupGiftActivity || superGroup?.shareGiftActivity,
  );
  if (!canUsePools) {
    throw new ApiError(
      'Este grupo no tiene habilitada la coordinación grupal de regalos.',
      403,
    );
  }

  if (input.action === 'create') {
    const shareSuper = Boolean(
      superGroup?.shareGiftActivity && input.shareWithSuperGroup !== false,
    );
    const { data: poolRow, error: poolErr } = await supabase
      .from('group_pools')
      .insert({
        group_slug: group.slug,
        super_group_id: shareSuper && superGroup ? superGroup.id : null,
        gift_id: input.giftId ?? null,
        title: input.title,
        target_amount: input.targetAmount ?? null,
        note: input.note ?? null,
        is_active: true,
        created_by_name: input.createdByName,
      })
      .select('*')
      .single();
    if (poolErr) throw new Error(poolErr.message);
    const pool = mapGroupPoolFromDb(poolRow);

    const pledges: GroupPoolPledgeRecord[] = [];
    if ((input.initialAmount ?? 0) >= 1000 && input.initialPhone) {
      const { data: pledgeRow, error: pledgeErr } = await supabase
        .from('group_pool_pledges')
        .insert({
          pool_id: pool.id,
          member_name: input.createdByName,
          member_phone: input.initialPhone,
          amount: input.initialAmount,
          delivery_method: input.deliveryMethod ?? 'nequi_llave',
          status: 'pending',
        })
        .select('*')
        .single();
      if (pledgeErr) throw new Error(pledgeErr.message);
      pledges.push(mapGroupPoolPledgeFromDb(pledgeRow));
    }

    return toPublicGroupPool(
      pool,
      pledges,
      shareSuper && superGroup ? superGroup.name : null,
    );
  }

  const { data: poolRow, error: poolFetchErr } = await supabase
    .from('group_pools')
    .select('*')
    .eq('id', input.poolId)
    .eq('is_active', true)
    .maybeSingle();

  if (poolFetchErr) throw new Error(poolFetchErr.message);
  if (!poolRow) throw new ApiError('La vaquita grupal seleccionada no está disponible.', 404);
  const pool = mapGroupPoolFromDb(poolRow);

  let poolAllowed = pool.groupSlug.toLowerCase() === group.slug.toLowerCase();
  if (!poolAllowed && superGroup?.shareGiftActivity) {
    if (pool.superGroupId === superGroup.id) {
      poolAllowed = true;
    } else {
      const { data: sibRows } = await supabase
        .from('invitation_groups')
        .select('slug')
        .eq('super_group_id', superGroup.id);
      const siblingSlugs = new Set(
        (sibRows || []).map((row) => String(row.slug).toLowerCase()),
      );
      poolAllowed = siblingSlugs.has(pool.groupSlug.toLowerCase());
    }
  }
  if (!poolAllowed) {
    throw new ApiError('La vaquita grupal seleccionada no está disponible.', 404);
  }

  const { error: insertErr } = await supabase.from('group_pool_pledges').insert({
    pool_id: pool.id,
    member_name: input.memberName,
    member_phone: input.memberPhone,
    amount: input.amount,
    delivery_method: input.deliveryMethod ?? 'nequi_llave',
    status: 'pending',
  });
  if (insertErr) throw new Error(insertErr.message);

  const { data: pledgeRows, error: listErr } = await supabase
    .from('group_pool_pledges')
    .select('*')
    .eq('pool_id', pool.id)
    .order('created_at', { ascending: true });
  if (listErr) throw new Error(listErr.message);

  return toPublicGroupPool(
    pool,
    (pledgeRows || []).map(mapGroupPoolPledgeFromDb),
    superGroup && superGroup.shareGiftActivity ? superGroup.name : null,
  );
}

export async function updateGroupPoolAdmin(
  id: string,
  patch: AdminGroupPoolPatchInput,
): Promise<{ pool: GroupPoolRecord; pledges: GroupPoolPledgeRecord[] }> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      const idx = state.groupPools.findIndex((p) => p.id === id);
      if (idx === -1) throw new ApiError('Vaquita grupal no encontrada.', 404);

      if (patch.isActive !== undefined) {
        state.groupPools[idx] = { ...state.groupPools[idx], isActive: patch.isActive };
      }
      if (patch.pledgeId && patch.pledgeStatus) {
        const pIdx = state.groupPoolPledges.findIndex(
          (pl) => pl.id === patch.pledgeId && pl.poolId === id,
        );
        if (pIdx !== -1) {
          state.groupPoolPledges[pIdx] = {
            ...state.groupPoolPledges[pIdx],
            status: patch.pledgeStatus,
          };
        }
      }
      if (patch.deletePledgeId) {
        state.groupPoolPledges = state.groupPoolPledges.filter(
          (pl) => !(pl.id === patch.deletePledgeId && pl.poolId === id),
        );
      }

      await writeLocalState(state);
      return {
        pool: state.groupPools[idx],
        pledges: state.groupPoolPledges.filter((pl) => pl.poolId === id),
      };
    });
  }

  const supabase = getSupabaseAdmin();
  if (patch.isActive !== undefined) {
    const { error } = await supabase
      .from('group_pools')
      .update({ is_active: patch.isActive })
      .eq('id', id);
    if (error) throw new Error(error.message);
  }
  if (patch.pledgeId && patch.pledgeStatus) {
    const { error } = await supabase
      .from('group_pool_pledges')
      .update({ status: patch.pledgeStatus })
      .eq('id', patch.pledgeId)
      .eq('pool_id', id);
    if (error) throw new Error(error.message);
  }
  if (patch.deletePledgeId) {
    const { error } = await supabase
      .from('group_pool_pledges')
      .delete()
      .eq('id', patch.deletePledgeId)
      .eq('pool_id', id);
    if (error) throw new Error(error.message);
  }

  const [poolRes, pledgesRes] = await Promise.all([
    supabase.from('group_pools').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('group_pool_pledges')
      .select('*')
      .eq('pool_id', id)
      .order('created_at', { ascending: true }),
  ]);
  if (poolRes.error) throw new Error(poolRes.error.message);
  if (!poolRes.data) throw new ApiError('Vaquita grupal no encontrada.', 404);
  if (pledgesRes.error) throw new Error(pledgesRes.error.message);

  return {
    pool: mapGroupPoolFromDb(poolRes.data),
    pledges: (pledgesRes.data || []).map(mapGroupPoolPledgeFromDb),
  };
}

export async function deleteGroupPoolAdmin(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    return withLocalLock(async () => {
      const state = await readLocalState();
      state.groupPools = state.groupPools.filter((p) => p.id !== id);
      state.groupPoolPledges = state.groupPoolPledges.filter((pl) => pl.poolId !== id);
      await writeLocalState(state);
    });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('group_pools').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
