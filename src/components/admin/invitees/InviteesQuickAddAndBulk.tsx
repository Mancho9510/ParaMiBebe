'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, Plus, Upload, UserPlus } from 'lucide-react';
import type { FamilySide } from '@/lib/types';
import { CloudSelect } from '../../CloudSelect';
import { SIDE_LABELS } from './constants';
import { useAdminInvitees } from './AdminInviteesContext';

export const InviteesQuickAddAndBulk: React.FC = () => {
  const {
    groups,
    fullName,
    setFullName,
    phone,
    setPhone,
    familySide,
    setFamilySide,
    groupId,
    setGroupId,
    notes,
    setNotes,
    savingOne,
    formError,
    setFormError,
    formSuccess,
    setFormSuccess,
    pendingDuplicateConfirm,
    setPendingDuplicateConfirm,
    showBulkBox,
    setShowBulkBox,
    bulkText,
    setBulkText,
    bulkSide,
    setBulkSide,
    bulkGroupId,
    setBulkGroupId,
    skipDuplicatePhones,
    setSkipDuplicatePhones,
    savingBulk,
    bulkError,
    setBulkError,
    groupMap,
    existingPhoneMatch,
    bulkDuplicateStats,
    submitSingleInvitee,
    handleAddSingle,
    handleBulkImport,
  } = useAdminInvitees();

  return (
    <>
      {/* Carga rápida inline + Pegado masivo */}
      <div className="watercolor-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-storybook text-2xl font-bold text-[#23394d] flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#5a9fd4]" />
              <span>Agregar invitado rápido</span>
            </h2>
            <p className="text-xs text-[#4e677d]">
              Añade contactos uno por uno o pega tu lista completa de Excel / WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowBulkBox((v) => !v)}
            className="btn-cloud-secondary !min-h-[40px] text-xs"
          >
            <Upload className="w-3.5 h-3.5 text-[#5a9fd4]" />
            <span>{showBulkBox ? 'Ocultar pegado masivo' : 'Pegar lista masiva'}</span>
          </button>
        </div>

        <form onSubmit={handleAddSingle} noValidate className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (formError) setFormError(null);
              if (formSuccess) setFormSuccess(null);
            }}
            placeholder="Nombre completo *"
            className="cloud-input text-sm sm:col-span-2"
          />
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (formError) setFormError(null);
              if (formSuccess) setFormSuccess(null);
              if (pendingDuplicateConfirm) setPendingDuplicateConfirm(null);
            }}
            placeholder="Ej: 300 123 4567 o +573001234567 *"
            className="cloud-input text-sm tabular-nums"
          />
          <CloudSelect
            value={familySide}
            onChange={(val) => setFamilySide(val as FamilySide)}
            ariaLabel="Lado familiar"
            options={[
              { value: 'dad', label: 'Lado: Papá', badge: 'Papá', badgeTone: 'sky' },
              { value: 'mom', label: 'Lado: Mamá', badge: 'Mamá', badgeTone: 'rose' },
              { value: 'both', label: 'Lado: Ambos', badge: 'Ambos', badgeTone: 'indigo' },
              { value: 'unspecified', label: 'Lado: Sin asignar', badgeTone: 'amber' },
            ]}
          />
          <CloudSelect
            value={groupId}
            onChange={(val) => setGroupId(val)}
            ariaLabel="Grupo asignado"
            searchable={groups.length > 5}
            searchPlaceholder="Buscar grupo…"
            options={[
              { value: '', label: 'Enlace general (/)' },
              ...groups.map((g) => ({
                value: g.id,
                label: g.groupName,
                badge: g.isOpenGroup ? 'Libre' : 'Familiar',
                badgeTone: (g.isOpenGroup ? 'emerald' : 'sky') as 'emerald' | 'sky',
              })),
            ]}
          />

          <div className="sm:col-span-4">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nota opcional (ej: Compañero Hockey Ravens)"
              className="cloud-input text-xs !min-h-[42px]"
            />
          </div>
          <button
            type="submit"
            disabled={savingOne}
            className="btn-cloud-primary !min-h-[42px] text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{savingOne ? 'Agregando...' : 'Agregar'}</span>
          </button>
        </form>

        {existingPhoneMatch && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-amber-50/95 border border-amber-300 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <div className="space-y-0.5">
              <p className="font-bold flex flex-wrap items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-bold">
                  Teléfono repetido
                </span>
                <span>
                  Este número ya pertenece a <strong>{existingPhoneMatch.fullName}</strong> ({existingPhoneMatch.phone})
                </span>
              </p>
              <p className="text-[11px] text-amber-900">
                Lado: {SIDE_LABELS[existingPhoneMatch.familySide]}
                {existingPhoneMatch.groupId && groupMap.get(existingPhoneMatch.groupId)
                  ? ` · Grupo: ${groupMap.get(existingPhoneMatch.groupId)!.groupName}`
                  : ' · Sin grupo (Enlace general)'}
                {pendingDuplicateConfirm
                  ? ' — ¿Seguro deseas guardar otro contacto con el mismo número?'
                  : ''}
              </p>
            </div>
            {pendingDuplicateConfirm && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPendingDuplicateConfirm(null)}
                  className="btn-cloud-secondary !min-h-[34px] text-[11px] !px-3"
                >
                  Cancelar (ya existe)
                </button>
                <button
                  type="button"
                  disabled={savingOne}
                  onClick={() => submitSingleInvitee(true)}
                  className="min-h-[34px] px-3 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                >
                  Guardar de todas formas
                </button>
              </div>
            )}
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {formSuccess && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#5e9e88] shrink-0" />
            <span>{formSuccess}</span>
          </div>
        )}

        {showBulkBox && (
          <form
            onSubmit={handleBulkImport}
            className="p-4 rounded-2xl bg-sky-50/75 border border-sky-200 space-y-3"
          >
            <p className="text-xs font-bold text-[#23394d]">
              Pega una persona por línea en formato: <code className="bg-white px-1.5 py-0.5 rounded">Nombre Completo, 3001234567</code>
            </p>
            <textarea
              rows={5}
              required
              value={bulkText}
              onChange={(e) => {
                setBulkText(e.target.value);
                if (bulkError) setBulkError(null);
              }}
              placeholder={'Carlos Gómez, 3001112233\nAna María Torres, +573104445566\nEquipo Ravens - Andrés, 3157778899'}
              className="cloud-input text-xs font-mono"
            />
            {bulkError && (
              <div
                role="alert"
                className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{bulkError}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-[#23394d] cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicatePhones}
                  onChange={(e) => setSkipDuplicatePhones(e.target.checked)}
                  className="w-4 h-4 accent-[#5a9fd4]"
                />
                <span>Omitir teléfonos repetidos automáticamente (recomendado)</span>
              </label>
              {bulkDuplicateStats.totalSkipped > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[11px] font-bold text-amber-950">
                  {bulkDuplicateStats.existingCount > 0 &&
                    `${bulkDuplicateStats.existingCount} ya en tu lista`}
                  {bulkDuplicateStats.existingCount > 0 &&
                    bulkDuplicateStats.inBatchDupCount > 0 &&
                    ' · '}
                  {bulkDuplicateStats.inBatchDupCount > 0 &&
                    `${bulkDuplicateStats.inBatchDupCount} repetido(s) en el pegado`}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <CloudSelect
                size="sm"
                value={bulkSide}
                onChange={(val) => setBulkSide(val as FamilySide)}
                ariaLabel="Etiquetar lote por lado"
                options={[
                  { value: 'dad', label: 'Etiquetar lote: Papá', badge: 'Papá', badgeTone: 'sky' },
                  { value: 'mom', label: 'Etiquetar lote: Mamá', badge: 'Mamá', badgeTone: 'rose' },
                  { value: 'both', label: 'Etiquetar lote: Ambos', badge: 'Ambos', badgeTone: 'indigo' },
                  { value: 'unspecified', label: 'Sin etiqueta de lado' },
                ]}
              />
              <CloudSelect
                size="sm"
                value={bulkGroupId}
                onChange={(val) => setBulkGroupId(val)}
                ariaLabel="Grupo por defecto del lote"
                searchable={groups.length > 5}
                searchPlaceholder="Buscar grupo…"
                options={[
                  { value: '', label: 'Asignar grupo: Enlace general' },
                  ...groups.map((g) => ({
                    value: g.id,
                    label: g.groupName,
                    badge: g.isOpenGroup ? 'Libre' : 'Familiar',
                    badgeTone: (g.isOpenGroup ? 'emerald' : 'sky') as 'emerald' | 'sky',
                  })),
                ]}
              />
              <button
                type="submit"
                disabled={savingBulk}
                className="btn-cloud-primary !min-h-[42px] text-xs"
              >
                {savingBulk ? 'Importando...' : 'Importar lista'}
              </button>
            </div>
          </form>
        )}
      </div>

    </>
  );
};
