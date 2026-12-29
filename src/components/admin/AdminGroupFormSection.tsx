'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import type { FamilySide, GroupMemberRole } from '@/lib/types';
import { CloudSelect } from '../CloudSelect';
import { getInviteeInitials, GroupInviteePicker } from '../GroupInviteePicker';
import { useAdminDashboard } from './AdminDashboardContext';

export const AdminGroupFormSection: React.FC = () => {
  const {
    data,
    editingGroupId,
    groupName,
    setGroupName,
    groupSlug,
    setGroupSlug,
    groupMessage,
    setGroupMessage,
    groupSeats,
    setGroupSeats,
    groupIsOpen,
    setGroupIsOpen,
    groupMaxPerRsvp,
    setGroupMaxPerRsvp,
    groupShowAttendees,
    setGroupShowAttendees,
    groupShowGiftActivity,
    setGroupShowGiftActivity,
    groupSuperGroupId,
    setGroupSuperGroupId,
    groupMembers,
    setGroupMembers,
    newMemberName,
    setNewMemberName,
    newMemberPhone,
    setNewMemberPhone,
    newMemberSide,
    setNewMemberSide,
    newMemberRole,
    setNewMemberRole,
    pendingRemoveMember,
    setPendingRemoveMember,
    babyName,
    resetGroupForm,
    handleAddGroupMember,
    handleAddInviteeToGroupMembers,
    handleAddManyInviteesToGroupMembers,
    applyMemberRemoval,
    handleRemoveGroupMember,
    handleSaveGroup,
  } = useAdminDashboard();

  if (!data) return null;

  return (
    <>
            <section className="watercolor-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                  {editingGroupId
                    ? 'Editar grupo familiar e integrantes'
                    : 'Crear enlace personalizado por grupo o familia'}
                </h2>
                {editingGroupId && (
                  <button
                    type="button"
                    onClick={resetGroupForm}
                    className="text-xs font-bold text-[#3d7fb4] cursor-pointer"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveGroup} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombre del grupo / familia *
                  </label>
                  <input
                    type="text"
                    required
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Ej: Familia Gómez Benítez"
                    className="cloud-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Identificador URL {editingGroupId ? '(fijo)' : '(opcional, ej: familia-gomez)'}
                  </label>
                  <input
                    type="text"
                    disabled={Boolean(editingGroupId)}
                    value={groupSlug}
                    onChange={(e) => setGroupSlug(e.target.value)}
                    placeholder="familia-gomez"
                    className="cloud-input disabled:opacity-60"
                  />
                </div>
                {(data.superGroups ?? []).length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#23394d] mb-1">
                      Pertenece a Súper Grupo (opcional)
                    </label>
                    <CloudSelect
                      value={groupSuperGroupId}
                      onChange={setGroupSuperGroupId}
                      ariaLabel="Pertenece a Súper Grupo"
                      options={[
                        { value: '', label: 'Ninguno (familia independiente)' },
                        ...(data.superGroups ?? []).map((sg) => ({
                          value: sg.id,
                          label: sg.name,
                        })),
                      ]}
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Tipo de grupo / cupos
                  </label>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-[#23394d] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={groupIsOpen}
                        onChange={(e) => setGroupIsOpen(e.target.checked)}
                        className="w-4 h-4 accent-[#5a9fd4]"
                      />
                      <span>Grupo libre (sin cupos globales)</span>
                    </label>
                  </div>
                </div>

                {groupIsOpen ? (
                  <div>
                    <label className="block text-xs font-bold text-[#23394d] mb-1">
                      Máximo de personas por registro (ej: 2)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={groupMaxPerRsvp}
                      onChange={(e) => setGroupMaxPerRsvp(e.target.value)}
                      className="cloud-input tabular-nums"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-[#23394d] mb-1">
                      Cupos sugeridos (máximo estricto del grupo)
                    </label>
                    <input
                      type="number"
                      min={Math.max(1, groupMembers.length)}
                      max={20}
                      value={groupSeats}
                      onChange={(e) => setGroupSeats(e.target.value)}
                      className="cloud-input tabular-nums"
                    />
                  </div>
                )}

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80">
                  <label className="flex items-start gap-2.5 text-xs text-[#23394d] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={groupShowAttendees}
                      onChange={(e) => setGroupShowAttendees(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#5a9fd4]"
                    />
                    <span>
                      <strong className="block">Mostrar asistentes de este grupo</strong>
                      <span className="text-[11px] text-[#4e677d]">
                        Desactívalo para amigos independientes que no se conocen entre sí.
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 text-xs text-[#23394d] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={groupShowGiftActivity}
                      onChange={(e) => setGroupShowGiftActivity(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#5e9e88]"
                    />
                    <span>
                      <strong className="block">Mostrar aportes y activar Vaquita Grupal</strong>
                      <span className="text-[11px] text-[#4e677d]">
                        Actívalo para grupos que se conocen (ej. Hockey Ravens) y quieren coordinar un regalo entre varios.
                      </span>
                    </span>
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Mensaje de cariño personalizado *
                  </label>
                  <input
                    type="text"
                    required
                    value={groupMessage}
                    onChange={(e) => setGroupMessage(e.target.value)}
                    placeholder={`Ej: Qué alegría invitarlos a celebrar la llegada de ${data.settings.babyName}...`}
                    className="cloud-input"
                  />
                </div>

                {/* Integrantes con nombre + teléfono sincronizados bidireccionalmente con Lista y Envíos */}
                <div className="sm:col-span-2 p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 space-y-3">
                  <div>
                    <p className="text-xs font-bold text-[#23394d]">
                      Integrantes del grupo (sincronizados con Lista y Envíos)
                    </p>
                    <p className="text-[11px] text-[#4e677d]">
                      {groupIsOpen
                        ? 'En grupo libre, estos nombres/teléfonos NO se muestran públicamente al abrir el enlace, pero se crean automáticamente en "Lista y Envíos" para enviarles WhatsApp y ver si ya confirmaron.'
                        : 'Si agregas cada persona con su WhatsApp, aparecerán en el enlace familiar como checkboxes sin duplicarse y se sincronizarán automáticamente con "Lista y Envíos" y "Confirmaciones".'}
                    </p>
                  </div>

                  <GroupInviteePicker
                    invitees={data.invitees ?? []}
                    groups={data.groups}
                    currentGroupId={editingGroupId}
                    selectedMembers={groupMembers}
                    onAddInvitee={handleAddInviteeToGroupMembers}
                    onAddManyInvitees={handleAddManyInviteesToGroupMembers}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddGroupMember();
                        }
                      }}
                      placeholder="Nombre completo (ej: Sofía Gómez)"
                      className="cloud-input !min-h-[42px] text-xs sm:col-span-4"
                    />
                    <input
                      type="tel"
                      value={newMemberPhone}
                      onChange={(e) => setNewMemberPhone(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddGroupMember();
                        }
                      }}
                      placeholder="WhatsApp opcional (ej: 3001234567)"
                      className="cloud-input !min-h-[42px] text-xs tabular-nums sm:col-span-3"
                    />
                    <CloudSelect
                      size="sm"
                      value={newMemberSide}
                      onChange={(val) => setNewMemberSide(val as FamilySide)}
                      ariaLabel="Lado del integrante"
                      className="sm:col-span-2"
                      options={[
                        { value: 'dad', label: 'Papá' },
                        { value: 'mom', label: 'Mamá' },
                        { value: 'both', label: 'Ambos' },
                        { value: 'unspecified', label: 'Sin lado' },
                      ]}
                    />
                    <CloudSelect
                      size="sm"
                      value={newMemberRole}
                      onChange={(val) => setNewMemberRole(val as GroupMemberRole)}
                      ariaLabel="Rol del integrante"
                      className="sm:col-span-1"
                      options={[
                        { value: 'adult', label: 'Adulto' },
                        { value: 'child', label: 'Niño' },
                      ]}
                    />
                    <button
                      type="button"
                      onClick={handleAddGroupMember}
                      className="btn-cloud-secondary !min-h-[42px] text-xs !px-3 sm:col-span-2"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#5a9fd4]" />
                      <span>Agregar</span>
                    </button>
                  </div>

                  {groupMembers.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {groupMembers.map((member, idx) => {
                        const avatarTone =
                          member.familySide === 'mom'
                            ? 'bg-rose-100 text-[#a53f6a] border-rose-200'
                            : member.familySide === 'both'
                              ? 'bg-indigo-100 text-indigo-700 border-indigo-200'
                              : member.familySide === 'unspecified'
                                ? 'bg-amber-50 text-[#8a5d22] border-amber-200'
                                : 'bg-sky-100 text-[#2e6b9c] border-sky-200';
                        return (
                          <div
                            key={member.id || `${member.name}-${idx}`}
                            className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white border border-sky-200 text-xs text-[#23394d] shadow-xs transition-colors hover:border-sky-300"
                          >
                            <span
                              className={`w-6 h-6 rounded-full border text-[10px] font-bold flex items-center justify-center shrink-0 ${avatarTone}`}
                              aria-hidden="true"
                            >
                              {getInviteeInitials(member.name)}
                            </span>
                            <span className="font-bold">{member.name}</span>
                            {member.phone && (
                              <span className="text-[11px] text-[#4e677d] tabular-nums">
                                · {member.phone}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setGroupMembers((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          role: item.role === 'adult' ? 'child' : 'adult',
                                        }
                                      : item,
                                  ),
                                )
                              }
                              className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-[#3d7fb4] cursor-pointer hover:bg-sky-100"
                              title="Cambiar entre Adulto y Niño/a"
                            >
                              {member.role === 'child' ? 'Niño/a' : 'Adulto'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveGroupMember(idx)}
                              aria-label={`Quitar a ${member.name}`}
                              className="text-rose-600 hover:text-rose-800 font-bold cursor-pointer leading-none"
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {pendingRemoveMember && (
                    <div
                      role="alertdialog"
                      aria-label="Opciones para quitar integrante"
                      className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2 text-xs text-amber-950"
                    >
                      <p className="font-bold">
                        ¿Cómo deseas quitar a &ldquo;{pendingRemoveMember.name}&rdquo;?
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => applyMemberRemoval(pendingRemoveMember.index, false)}
                          className="px-3 py-1.5 rounded-full bg-white border border-amber-300 text-[#23394d] font-bold hover:bg-sky-50 cursor-pointer"
                        >
                          Solo quitar del grupo (queda en lista general)
                        </button>
                        <button
                          type="button"
                          onClick={() => applyMemberRemoval(pendingRemoveMember.index, true)}
                          className="px-3 py-1.5 rounded-full bg-rose-600 text-white font-bold hover:bg-rose-700 cursor-pointer"
                        >
                          Eliminar totalmente de la lista
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingRemoveMember(null)}
                          className="px-2.5 py-1.5 text-[#4e677d] font-semibold hover:text-[#23394d] cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <button type="submit" className="btn-cloud-primary text-sm">
                    <Plus className="w-4 h-4" />
                    <span>
                      {editingGroupId ? 'Guardar cambios del grupo' : 'Crear invitación grupal'}
                    </span>
                  </button>
                </div>
              </form>
            </section>
    </>
  );
};
