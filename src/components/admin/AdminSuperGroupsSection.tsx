'use client';

import React from 'react';
import { Check, Copy, Download, Edit3, ExternalLink, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { getEffectiveGroupSeats, isSeatBearingAttendance } from '@/lib/family-dedup';
import { formatCop } from '@/lib/format';
import { useAdminDashboard } from './AdminDashboardContext';

export const AdminSuperGroupsSection: React.FC = () => {
  const {
    data,
    copiedSlug,
    groupName,
    groupSlug,
    editingSuperGroupId,
    sgName,
    setSgName,
    sgSlug,
    setSgSlug,
    sgMessage,
    setSgMessage,
    sgShareAttendees,
    setSgShareAttendees,
    sgShareGiftActivity,
    setSgShareGiftActivity,
    sgSelectedGroupIds,
    setSgSelectedGroupIds,
    savingSuperGroup,
    babyName,
    resetSuperGroupForm,
    startEditSuperGroup,
    handleSaveSuperGroup,
    handleDeleteSuperGroup,
    getGroupShareUrl,
    copyGroupLink,
  } = useAdminDashboard();

  if (!data) return null;

  return (
    <>
            {/* Sección de Súper Grupos (Súper Familias) */}
            <section className="watercolor-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                    {editingSuperGroupId
                      ? 'Editar Súper Grupo (Súper Familia)'
                      : 'Súper Grupos (Súper Familias)'}
                  </h2>
                  <p className="text-xs text-[#4e677d]">
                    Reúne varias familias nucleares bajo un enlace único con selector de familia, vaquitas compartidas y visibilidad opcional de asistentes.
                  </p>
                </div>
                {editingSuperGroupId && (
                  <button
                    type="button"
                    onClick={resetSuperGroupForm}
                    className="text-xs font-bold text-[#3d7fb4] cursor-pointer"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveSuperGroup} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombre del súper grupo *
                  </label>
                  <input
                    type="text"
                    required
                    value={sgName}
                    onChange={(e) => setSgName(e.target.value)}
                    placeholder="Ej: Familia Reyes Grande"
                    className="cloud-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Identificador URL {editingSuperGroupId ? '(fijo)' : '(opcional, ej: familia-reyes)'}
                  </label>
                  <input
                    type="text"
                    disabled={Boolean(editingSuperGroupId)}
                    value={sgSlug}
                    onChange={(e) => setSgSlug(e.target.value)}
                    placeholder="familia-reyes"
                    className="cloud-input disabled:opacity-60"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Mensaje de bienvenida del súper grupo
                  </label>
                  <input
                    type="text"
                    value={sgMessage}
                    onChange={(e) => setSgMessage(e.target.value)}
                    placeholder="Ej: ¡Qué alegría reunir a toda la familia para celebrar juntos!"
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/80">
                  <label className="flex items-start gap-2.5 text-xs text-[#23394d] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sgShareAttendees}
                      onChange={(e) => setSgShareAttendees(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#5a9fd4]"
                    />
                    <span>
                      <strong className="block">Compartir nombres confirmados entre familias</strong>
                      <span className="text-[11px] text-[#4e677d]">
                        Solo primeros nombres y cupos, nunca teléfonos ni datos privados.
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 text-xs text-[#23394d] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sgShareGiftActivity}
                      onChange={(e) => setSgShareGiftActivity(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#5e9e88]"
                    />
                    <span>
                      <strong className="block">Compartir vaquitas y actividad de regalos</strong>
                      <span className="text-[11px] text-[#4e677d]">
                        Todas las familias hermanas ven y pueden sumarse a las mismas vaquitas.
                      </span>
                    </span>
                  </label>
                </div>

                {data.groups.length > 0 && (
                  <div className="sm:col-span-2 p-3.5 rounded-2xl bg-white border border-sky-200/80 space-y-2">
                    <p className="text-xs font-bold text-[#23394d]">
                      Familias nucleares incluidas ({sgSelectedGroupIds.length} seleccionadas):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                      {data.groups.map((grp) => {
                        const checked = sgSelectedGroupIds.includes(grp.id);
                        const otherSg =
                          grp.superGroupId && grp.superGroupId !== editingSuperGroupId
                            ? (data.superGroups ?? []).find((s) => s.id === grp.superGroupId)
                            : null;
                        return (
                          <label
                            key={grp.id}
                            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'bg-sky-50 border-[#5a9fd4] text-[#23394d] font-bold'
                                : 'bg-white border-sky-100 text-[#4e677d] hover:border-sky-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSgSelectedGroupIds((prev) =>
                                  prev.includes(grp.id)
                                    ? prev.filter((id) => id !== grp.id)
                                    : [...prev, grp.id],
                                )
                              }
                              className="w-4 h-4 accent-[#5a9fd4] shrink-0"
                            />
                            <span className="min-w-0 truncate">
                              {grp.groupName}
                              {otherSg ? ` (${otherSg.name})` : ''}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={savingSuperGroup}
                    className="btn-cloud-primary text-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {savingSuperGroup
                        ? 'Guardando…'
                        : editingSuperGroupId
                          ? 'Guardar cambios del súper grupo'
                          : 'Crear súper grupo'}
                    </span>
                  </button>
                </div>
              </form>

              {(data.superGroups ?? []).length > 0 && (
                <div className="space-y-3 pt-2 border-t border-sky-100">
                  {(data.superGroups ?? []).map((sg) => {
                    const memberGroups = data.groups.filter((g) => g.superGroupId === sg.id);
                    const memberSlugs = new Set(memberGroups.map((g) => g.slug.toLowerCase()));
                    const memberRsvps = data.rsvps.filter(
                      (r) => r.groupSlug && memberSlugs.has(r.groupSlug.toLowerCase()),
                    );
                    const memberRsvpIds = new Set(memberRsvps.map((r) => r.id));
                    const totalReserved = memberGroups.reduce(
                      (s, g) => s + (g.isOpenGroup ? 0 : getEffectiveGroupSeats(g)),
                      0,
                    );
                    const totalConfirmedSeats = memberRsvps
                      .filter(isSeatBearingAttendance)
                      .reduce((s, r) => s + r.adultsCount + r.childrenCount, 0);
                    const sgContribs = data.contributions.filter(
                      (c) => c.rsvpId && memberRsvpIds.has(c.rsvpId),
                    );
                    const totalCommitted = sgContribs.reduce((s, c) => s + c.amount, 0);
                    const totalConfirmedAmount = sgContribs
                      .filter((c) => c.status === 'confirmed')
                      .reduce((s, c) => s + c.amount, 0);
                    const url = getGroupShareUrl(sg.slug);
                    const waText = `Hola ${sg.name} 🩵☁️\n${sg.customMessage || '¡Qué alegría reunir a toda la familia!'}\n\nEntra al enlace de nuestra familia, elige tu grupo y confirma asistencia para el Baby Shower de ${data.settings.babyName}:\n${url}`;

                    return (
                      <div
                        key={sg.id}
                        className="p-4 rounded-2xl bg-sky-50/55 border border-sky-200 space-y-3"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-storybook text-xl font-bold text-[#23394d]">
                                {sg.name}
                              </p>
                              <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[10px] font-bold text-[#3d7fb4] tabular-nums">
                                {memberGroups.length} familia{memberGroups.length === 1 ? '' : 's'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[10px] font-bold text-[#23394d] tabular-nums">
                                {totalConfirmedSeats}
                                {totalReserved > 0 ? ` / ${totalReserved}` : ''} cupos conf.
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800 tabular-nums">
                                Aportes: {formatCop(totalCommitted)} ({formatCop(totalConfirmedAmount)} conf.)
                              </span>
                            </div>
                            {sg.customMessage && (
                              <p className="text-xs text-[#4e677d]">{sg.customMessage}</p>
                            )}
                            <p className="text-[11px] font-semibold text-[#3d7fb4] break-all">
                              /invitacion/{sg.slug} · /supergrupo/{sg.slug}
                            </p>
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-[#3d7fb4] border border-sky-200">
                                {sg.shareAttendees ? 'Asistentes compartidos' : 'Asistentes privados'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-[#3b6657] border border-emerald-200">
                                {sg.shareGiftActivity ? 'Vaquitas compartidas' : 'Vaquitas separadas'}
                              </span>
                              {memberGroups.map((mg) => (
                                <span
                                  key={mg.id}
                                  className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fbf5ea] text-[#6f4b1d] border border-[#e9c68a]"
                                >
                                  {mg.groupName}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditSuperGroup(sg)}
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#5a9fd4]" />
                              <span>Editar</span>
                            </button>
                            <a
                              href={`/api/og/invitacion?grupo=${encodeURIComponent(sg.slug)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-[#d8a35d]" />
                              <span>OG 1200×630</span>
                            </a>
                            <a
                              href={`/api/invitacion/tarjeta?grupo=${encodeURIComponent(sg.slug)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                            >
                              <Download className="w-3.5 h-3.5 text-[#5a9fd4]" />
                              <span>Tarjeta QR</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => copyGroupLink(sg.slug)}
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                            >
                              {copiedSlug === sg.slug ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#5e9e88]" />
                                  <span>¡Copiado!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-[#5a9fd4]" />
                                  <span>Copiar link</span>
                                </>
                              )}
                            </button>
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-cloud-primary !min-h-[38px] text-xs !px-3.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Enviar WhatsApp</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteSuperGroup(sg.id)}
                              aria-label={`Eliminar súper grupo ${sg.name}`}
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3 text-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
    </>
  );
};
