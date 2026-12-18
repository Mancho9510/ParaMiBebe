'use client';

import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Plus, Search, UserPlus, Users, X } from 'lucide-react';
import { normalizePersonName, normalizePhoneDigits } from '@/lib/family-dedup';
import type { FamilySide, InvitationGroup, InviteeRecord } from '@/lib/types';

interface GroupInviteePickerProps {
  invitees: InviteeRecord[];
  groups: InvitationGroup[];
  currentGroupId: string | null;
  selectedMembers: Array<{ inviteeId?: string | null; phone?: string | null }>;
  onAddInvitee: (invitee: InviteeRecord) => void;
  onAddManyInvitees?: (invitees: InviteeRecord[]) => void;
}

const SIDE_META: Record<
  FamilySide,
  { label: string; avatarClass: string; chipClass: string }
> = {
  dad: {
    label: 'Papá',
    avatarClass: 'bg-sky-100 text-[#2e6b9c] border-sky-200',
    chipClass: 'bg-sky-50 text-[#3d7fb4] border-sky-200',
  },
  mom: {
    label: 'Mamá',
    avatarClass: 'bg-rose-100 text-[#a53f6a] border-rose-200',
    chipClass: 'bg-rose-50 text-[#b54876] border-rose-200',
  },
  both: {
    label: 'Ambos',
    avatarClass: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    chipClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  unspecified: {
    label: 'Sin lado',
    avatarClass: 'bg-amber-50 text-[#8a5d22] border-amber-200',
    chipClass: 'bg-amber-50/80 text-[#8a5d22] border-amber-200',
  },
};

export function getInviteeInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const GroupInviteePicker: React.FC<GroupInviteePickerProps> = ({
  invitees,
  groups,
  currentGroupId,
  selectedMembers,
  onAddInvitee,
  onAddManyInvitees,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sideFilter, setSideFilter] = useState<'all' | FamilySide>('all');
  const [showAlreadyGrouped, setShowAlreadyGrouped] = useState(false);

  const groupNameMap = useMemo(
    () => new Map(groups.map((g) => [g.id, g.groupName])),
    [groups],
  );

  // Contactos que aún no están agregados en el formulario del grupo actual
  const notInCurrentForm = useMemo(() => {
    const selectedIds = new Set(
      selectedMembers.map((m) => m.inviteeId).filter((id): id is string => Boolean(id)),
    );
    const selectedPhones = new Set(
      selectedMembers
        .map((m) => (m.phone ? normalizePhoneDigits(m.phone) : ''))
        .filter((d) => d.length >= 7),
    );

    return invitees.filter((inv) => {
      if (selectedIds.has(inv.id)) return false;
      const d = normalizePhoneDigits(inv.phoneNormalized || inv.phone);
      if (d.length >= 7 && selectedPhones.has(d)) return false;
      return true;
    });
  }, [invitees, selectedMembers]);

  const hiddenInOtherGroupsCount = useMemo(
    () =>
      notInCurrentForm.filter(
        (inv) => Boolean(inv.groupId) && inv.groupId !== currentGroupId,
      ).length,
    [notInCurrentForm, currentGroupId],
  );

  const visibilityPool = useMemo(() => {
    if (showAlreadyGrouped) return notInCurrentForm;
    return notInCurrentForm.filter(
      (inv) => !inv.groupId || inv.groupId === currentGroupId,
    );
  }, [notInCurrentForm, showAlreadyGrouped, currentGroupId]);

  const sideCounts = useMemo(() => {
    const counts: Record<'all' | FamilySide, number> = {
      all: visibilityPool.length,
      dad: 0,
      mom: 0,
      both: 0,
      unspecified: 0,
    };
    for (const inv of visibilityPool) {
      counts[inv.familySide] += 1;
    }
    return counts;
  }, [visibilityPool]);

  const filtered = useMemo(() => {
    const qNorm = normalizePersonName(searchQuery);
    const qDigits = normalizePhoneDigits(searchQuery);

    return visibilityPool.filter((inv) => {
      if (sideFilter !== 'all' && inv.familySide !== sideFilter) return false;
      if (!qNorm && !qDigits) return true;
      const nameMatch = qNorm ? normalizePersonName(inv.fullName).includes(qNorm) : false;
      const phoneMatch = qDigits
        ? normalizePhoneDigits(inv.phoneNormalized || inv.phone).includes(qDigits)
        : false;
      return nameMatch || phoneMatch;
    });
  }, [visibilityPool, sideFilter, searchQuery]);

  if (invitees.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-paper)] p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-full bg-sky-100/90 border border-sky-200 flex items-center justify-center shrink-0">
            <Users className="w-3.5 h-3.5 text-[#3d7fb4]" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--ink-night)] leading-tight">
              Traer de tu lista de invitados
            </p>
            <p className="text-[11px] text-[var(--ink-muted)] leading-tight">
              Haz clic en cada persona para sumarla al instante sin perder tus filtros.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hiddenInOtherGroupsCount > 0 && (
            <button
              type="button"
              onClick={() => setShowAlreadyGrouped((v) => !v)}
              className={`min-h-[30px] px-2.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                showAlreadyGrouped
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                  : 'bg-[var(--input-bg)] border-[var(--input-border)] text-[var(--ink-soft)] hover:border-[var(--sky-primary)]'
              }`}
            >
              {showAlreadyGrouped ? (
                <EyeOff className="w-3 h-3" />
              ) : (
                <Eye className="w-3 h-3" />
              )}
              <span>
                {showAlreadyGrouped
                  ? `Ocultar con grupo (${hiddenInOtherGroupsCount})`
                  : `Mostrar quienes ya tienen grupo (${hiddenInOtherGroupsCount})`}
              </span>
            </button>
          )}

          {onAddManyInvitees && filtered.length >= 2 && filtered.length <= 15 && (
            <button
              type="button"
              onClick={() => onAddManyInvitees(filtered)}
              className="min-h-[30px] px-2.5 rounded-full bg-[var(--sky-primary)] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:brightness-105 transition"
            >
              <UserPlus className="w-3 h-3" />
              <span>Agregar visibles ({filtered.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Buscador + Filtros por lado */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre o WhatsApp…"
            className="cloud-input !min-h-[38px] !py-1.5 !pl-8 !pr-8 text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-night)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'all' as const, label: 'Todos', activeClass: 'bg-[#23394d] text-white border-[#23394d]' },
              { id: 'dad' as const, label: 'Papá', activeClass: 'bg-[#5a9fd4] text-white border-[#5a9fd4]' },
              { id: 'mom' as const, label: 'Mamá', activeClass: 'bg-[#d96b98] text-white border-[#d96b98]' },
              { id: 'both' as const, label: 'Ambos', activeClass: 'bg-indigo-600 text-white border-indigo-600' },
            ] as const
          ).map((f) => {
            const active = sideFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setSideFilter(f.id)}
                className={`min-h-[32px] px-2.5 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                  active
                    ? f.activeClass
                    : 'bg-[var(--input-bg)] text-[var(--ink-soft)] border-[var(--input-border)] hover:border-[var(--sky-primary)]'
                }`}
              >
                {f.label} <span className="opacity-80 tabular-nums">({sideCounts[f.id]})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tarjetas acuarela para agregar con 1 clic */}
      {filtered.length === 0 ? (
        <div className="py-5 px-4 rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--sky-mist)]/55 text-center space-y-2">
          <p className="text-xs font-semibold text-[var(--ink-soft)]">
            {searchQuery || sideFilter !== 'all'
              ? 'No encontramos invitados disponibles con ese filtro.'
              : notInCurrentForm.length === 0
                ? 'Todos los contactos de tu lista ya están agregados a este grupo.'
                : 'No quedan invitados sin grupo por agregar.'}
          </p>
          {!showAlreadyGrouped && hiddenInOtherGroupsCount > 0 && (
            <button
              type="button"
              onClick={() => setShowAlreadyGrouped(true)}
              className="btn-cloud-secondary !min-h-[34px] text-[11px] !px-3"
            >
              <Eye className="w-3 h-3 text-[var(--sky-primary)]" />
              <span>Mostrar los {hiddenInOtherGroupsCount} que ya tienen grupo</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[290px] overflow-y-auto cloud-scroll pr-1">
          {filtered.map((inv) => {
            const side = SIDE_META[inv.familySide];
            const otherGroupName =
              inv.groupId && inv.groupId !== currentGroupId
                ? groupNameMap.get(inv.groupId) ?? 'Otro grupo'
                : null;

            return (
              <button
                key={inv.id}
                type="button"
                onClick={() => onAddInvitee(inv)}
                className="group w-full p-2.5 rounded-2xl border border-[var(--card-border)] bg-[var(--input-bg)] hover:border-[var(--sky-primary)] hover:bg-[var(--sky-mist)]/75 text-left flex items-center justify-between gap-2.5 cursor-pointer transition-all active:scale-[0.98]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-full border text-[11px] font-bold flex items-center justify-center shrink-0 ${side.avatarClass}`}
                  >
                    {getInviteeInitials(inv.fullName)}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-bold text-[var(--ink-night)] truncate">
                      {inv.fullName}
                    </p>
                    <p className="text-[11px] font-medium text-[var(--ink-muted)] tabular-nums truncate">
                      {inv.phone}
                    </p>
                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                      <span
                        className={`px-1.5 py-0.5 rounded-full border text-[9px] font-bold leading-none ${side.chipClass}`}
                      >
                        {side.label}
                      </span>
                      {otherGroupName && (
                        <span className="px-1.5 py-0.5 rounded-full border bg-indigo-50 border-indigo-200 text-indigo-700 text-[9px] font-bold leading-none truncate max-w-[130px]">
                          En: {otherGroupName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--sky-mist)] border border-[var(--card-border)] text-[11px] font-bold text-[var(--sky-primary-deep)] group-hover:bg-[var(--sky-primary)] group-hover:text-white group-hover:border-[var(--sky-primary)] transition-colors">
                  <Plus className="w-3 h-3" />
                  <span>Agregar</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
