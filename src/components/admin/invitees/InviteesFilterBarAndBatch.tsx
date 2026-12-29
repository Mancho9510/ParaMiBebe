'use client';

import React from 'react';
import { AlertTriangle, FolderPlus, Plus, Search, Users } from 'lucide-react';
import { CloudSelect } from '../../CloudSelect';
import { useAdminInvitees } from './AdminInviteesContext';

export const InviteesFilterBarAndBatch: React.FC = () => {
  const {
    groups,
    superGroups,
    sideFilter,
    setSideFilter,
    statusFilter,
    setStatusFilter,
    rsvpFilter,
    setRsvpFilter,
    superGroupFilter,
    setSuperGroupFilter,
    showOnlyDuplicates,
    setShowOnlyDuplicates,
    searchQuery,
    setSearchQuery,
    selectedIds,
    setSelectedIds,
    showGroupBuilder,
    setShowGroupBuilder,
    builderGroupName,
    setBuilderGroupName,
    builderIsOpen,
    setBuilderIsOpen,
    builderShowAttendees,
    setBuilderShowAttendees,
    builderShowPools,
    setBuilderShowPools,
    builderMessage,
    setBuilderMessage,
    creatingBuilderGroup,
    moveTargetGroupId,
    setMoveTargetGroupId,
    movingSelected,
    duplicates,
    duplicateBasisByInviteeId,
    filteredInvitees,
    handleSelectAllVisible,
    handleCreateGroupFromSelected,
    handleMoveSelectedToGroup,
  } = useAdminInvitees();

  return (
    <>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-storybook text-2xl font-bold text-[#23394d] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#5a9fd4]" />
            <span>Lista unificada de invitados ({filteredInvitees.length})</span>
          </h3>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#6c8499] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar nombre, teléfono..."
              className="cloud-input !min-h-[40px] !pl-9 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Todos (Papá y Mamá)' },
              { id: 'dad', label: 'Solo Papá' },
              { id: 'mom', label: 'Solo Mamá' },
              { id: 'both', label: 'Ambos' },
              { id: 'unspecified', label: 'Sin asignar' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSideFilter(f.id)}
              className={`min-h-[34px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                sideFilter === f.id
                  ? 'bg-[#23394d] text-white border-[#23394d]'
                  : 'bg-white text-[#4e677d] border-sky-200'
              }`}
            >
              {f.label}
            </button>
          ))}

          <span className="mx-1 text-sky-200">|</span>

          {(
            [
              { id: 'all', label: 'Todos estados' },
              { id: 'draft', label: 'Pendientes envío' },
              { id: 'tested', label: 'Probados' },
              { id: 'sent', label: 'Enviados' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStatusFilter(s.id)}
              className={`min-h-[34px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                statusFilter === s.id
                  ? 'bg-[#5a9fd4] text-white border-[#5a9fd4]'
                  : 'bg-white text-[#4e677d] border-sky-200'
              }`}
            >
              {s.label}
            </button>
          ))}

          <span className="mx-1 text-sky-200">|</span>

          {(
            [
              { id: 'all', label: 'Confirmación: Todas' },
              { id: 'sent_pending', label: 'Enviados sin confirmar' },
              { id: 'confirmed', label: 'Ya confirmaron' },
              { id: 'pending', label: 'Sin confirmar' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRsvpFilter(r.id)}
              className={`min-h-[34px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                rsvpFilter === r.id
                  ? r.id === 'sent_pending'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-[#5e9e88] text-white border-[#5e9e88]'
                  : 'bg-white text-[#4e677d] border-sky-200'
              }`}
            >
              {r.label}
            </button>
          ))}

          {superGroups.length > 0 && (
            <>
              <span className="mx-1 text-sky-200">|</span>
              <div className="min-w-[190px]">
                <CloudSelect
                  size="sm"
                  value={superGroupFilter}
                  onChange={setSuperGroupFilter}
                  ariaLabel="Filtrar por Súper Grupo"
                  options={[
                    { value: 'all', label: 'Súper Grupo: Todos' },
                    { value: 'none', label: 'Sin súper grupo' },
                    ...superGroups.map((sg) => ({ value: sg.id, label: sg.name })),
                  ]}
                />
              </div>
            </>
          )}

          {duplicates.length > 0 && (
            <>
              <span className="mx-1 text-sky-200">|</span>
              <button
                type="button"
                onClick={() => setShowOnlyDuplicates((v) => !v)}
                className={`min-h-[34px] px-3 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showOnlyDuplicates
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                }`}
              >
                <AlertTriangle className="w-3 h-3" />
                <span>Solo duplicados ({duplicateBasisByInviteeId.size})</span>
              </button>
            </>
          )}

          {filteredInvitees.length > 0 && (
            <button
              type="button"
              onClick={handleSelectAllVisible}
              className="ml-auto min-h-[34px] px-3 rounded-full text-xs font-bold border border-sky-200 bg-sky-50/70 text-[#3d7fb4] hover:bg-sky-100 cursor-pointer"
            >
              {filteredInvitees.every((i) => selectedIds.includes(i.id))
                ? 'Deseleccionar visibles'
                : 'Seleccionar visibles para grupo'}
            </button>
          )}
        </div>

        {selectedIds.length > 0 && (
          <div className="p-4 rounded-2xl bg-sky-50/90 border border-sky-300 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#23394d]">
                {selectedIds.length} invitado(s) seleccionado(s)
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowGroupBuilder((v) => !v)}
                  className="btn-cloud-primary !min-h-[38px] text-xs !px-3.5"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>
                    {showGroupBuilder
                      ? 'Cerrar creador de grupo'
                      : `Armar grupo nuevo con (${selectedIds.length})`}
                  </span>
                </button>

                <div className="flex items-center gap-1.5">
                  <CloudSelect
                    size="xs"
                    value={moveTargetGroupId}
                    onChange={(val) => setMoveTargetGroupId(val)}
                    ariaLabel="Mover seleccionados a grupo"
                    className="min-w-[190px]"
                    searchable={groups.length > 5}
                    searchPlaceholder="Buscar grupo…"
                    options={[
                      { value: '', label: 'Sin grupo (Enlace general)' },
                      ...groups.map((g) => ({
                        value: g.id,
                        label: g.groupName,
                        badge: g.isOpenGroup ? 'Libre' : 'Familiar',
                        badgeTone: (g.isOpenGroup ? 'emerald' : 'sky') as 'emerald' | 'sky',
                      })),
                    ]}
                  />
                  <button
                    type="button"
                    disabled={movingSelected}
                    onClick={handleMoveSelectedToGroup}
                    className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                  >
                    {movingSelected ? 'Moviendo...' : 'Mover a grupo'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedIds([]);
                    setShowGroupBuilder(false);
                  }}
                  className="text-xs font-bold text-[#4e677d] hover:text-rose-700 px-2 cursor-pointer"
                >
                  Limpiar
                </button>
              </div>
            </div>

            {showGroupBuilder && (
              <form
                onSubmit={handleCreateGroupFromSelected}
                className="p-3.5 rounded-xl bg-white border border-sky-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                <div>
                  <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                    Nombre del nuevo grupo *
                  </label>
                  <input
                    type="text"
                    required
                    value={builderGroupName}
                    onChange={(e) => setBuilderGroupName(e.target.value)}
                    placeholder="Ej: Familia Gómez o Equipo Ravens"
                    className="cloud-input !min-h-[38px] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                    Mensaje personalizado (opcional)
                  </label>
                  <input
                    type="text"
                    value={builderMessage}
                    onChange={(e) => setBuilderMessage(e.target.value)}
                    placeholder={`Por defecto: Con mucha ilusión invitamos a...`}
                    className="cloud-input !min-h-[38px] text-xs"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-4 text-xs text-[#23394d] pt-1">
                  <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={builderIsOpen}
                      onChange={(e) => setBuilderIsOpen(e.target.checked)}
                      className="w-4 h-4 accent-[#5a9fd4]"
                    />
                    <span>Grupo libre (máx. 2/registro)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={builderShowAttendees}
                      onChange={(e) => setBuilderShowAttendees(e.target.checked)}
                      className="w-4 h-4 accent-[#5a9fd4]"
                    />
                    <span>Mostrar asistentes entre sí</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={builderShowPools}
                      onChange={(e) => setBuilderShowPools(e.target.checked)}
                      className="w-4 h-4 accent-[#5e9e88]"
                    />
                    <span>Activar Vaquita Grupal</span>
                  </label>
                  <button
                    type="submit"
                    disabled={creatingBuilderGroup}
                    className="ml-auto btn-cloud-primary !min-h-[38px] text-xs !px-4"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {creatingBuilderGroup
                        ? 'Creando...'
                        : `Crear grupo (${selectedIds.length} personas)`}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

    </>
  );
};
