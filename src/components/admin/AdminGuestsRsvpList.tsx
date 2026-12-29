'use client';

import React from 'react';
import { AlertTriangle, Edit3, Trash2, UserCheck } from 'lucide-react';
import {
  isSeatBearingAttendance,
  matchRsvpToInvitee,
  namesLikelyMatch,
  normalizePhoneDigits,
} from '@/lib/family-dedup';
import { formatCop } from '@/lib/format';
import type { GiftCategory } from '@/lib/types';
import { CloudSelect } from '../CloudSelect';
import { DELIVERY_LABELS } from './constants';
import { useAdminDashboard } from './AdminDashboardContext';

export const AdminGuestsRsvpList: React.FC = () => {
  const {
    data,
    giftTitle,
    groupName,
    groupSlug,
    editingRsvpId,
    setEditingRsvpId,
    editRsvpAttending,
    setEditRsvpAttending,
    editRsvpAlreadyCounted,
    setEditRsvpAlreadyCounted,
    editRsvpAdults,
    setEditRsvpAdults,
    editRsvpChildren,
    setEditRsvpChildren,
    editRsvpGroupSlug,
    setEditRsvpGroupSlug,
    editRsvpCompanions,
    setEditRsvpCompanions,
    duplicateReport,
    visibleRsvps,
    handleDeleteRsvp,
    handleMarkAlreadyCounted,
    startEditRsvp,
    handleSaveRsvpEdit,
  } = useAdminDashboard();

  if (!data) return null;

  return (
    <>
            {duplicateReport.alerts.length > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200 space-y-2 text-xs text-amber-950">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Detector de posibles invitados duplicados o cruces</span>
                </p>
                <ul className="space-y-1.5 text-amber-900">
                  {duplicateReport.alerts.map((alert) => {
                    const badge =
                      alert.type === 'duplicate_phone'
                        ? {
                            label: 'Mismo teléfono',
                            cls: 'bg-rose-100 text-rose-800 border-rose-300',
                          }
                        : alert.type === 'cross_link'
                          ? {
                              label: 'Cruce entre enlaces',
                              cls: 'bg-amber-100 text-amber-950 border-amber-300',
                            }
                          : alert.type === 'over_capacity'
                            ? {
                                label: 'Sobrecupo',
                                cls: 'bg-rose-100 text-rose-800 border-rose-300',
                              }
                            : {
                                label: 'Nombre similar',
                                cls: 'bg-indigo-100 text-indigo-900 border-indigo-300',
                              };
                    return (
                      <li key={alert.id} className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        <span>{alert.message}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="text-[11px] text-amber-800">
                  Usa <strong>&ldquo;Ya contado (0 cupos)&rdquo;</strong> o <strong>&ldquo;Editar cupos&rdquo;</strong> en cualquier registro repetido para corregir los cupos sin borrar su regalo ni su mensaje en las nubes.
                </p>
              </div>
            )}

            {data.rsvps.length === 0 ? (
              <p className="text-sm text-[#4e677d] py-8 text-center">
                Aún no hay confirmaciones registradas. Cuando envíes el enlace, aparecerán aquí en tiempo real.
              </p>
            ) : visibleRsvps.length === 0 ? (
              <p className="text-sm text-[#4e677d] py-8 text-center">
                No hay registros con cruces pendientes.
              </p>
            ) : (
              <div className="space-y-3">
                {visibleRsvps.map((rsvp) => {
                  const warnings = duplicateReport.rsvpWarnings[rsvp.id] ?? [];
                  const seatBearing = isSeatBearingAttendance(rsvp);
                  const matchedGroupForRsvp = rsvp.groupSlug
                    ? data.groups.find(
                        (g) =>
                          g.slug.toLowerCase() === rsvp.groupSlug?.toLowerCase(),
                      )
                    : undefined;
                  const confirmedMemberNames = (rsvp.confirmedMemberIds ?? [])
                    .map(
                      (mid) =>
                        matchedGroupForRsvp?.members?.find((m) => m.id === mid)
                          ?.name,
                    )
                    .filter((n): n is string => Boolean(n));
                  const matchedInvitee = matchRsvpToInvitee(
                    rsvp,
                    data.invitees ?? [],
                    data.groups,
                  );
                  const isEditingThis = editingRsvpId === rsvp.id;

                  return (
                    <div
                      key={rsvp.id}
                      className={`p-4 rounded-2xl bg-white border space-y-3 ${
                        warnings.length > 0
                          ? 'border-amber-300 bg-amber-50/20'
                          : 'border-sky-100'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#23394d]">
                              {rsvp.guestName}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                rsvp.attending
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {rsvp.attending
                                ? !seatBearing
                                  ? 'Asiste (cupo contado por familiar)'
                                  : `Asiste (${rsvp.adultsCount}A + ${rsvp.childrenCount}N)`
                                : 'No asiste'}
                            </span>
                            {rsvp.groupSlug && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-[#3d7fb4]">
                                {matchedGroupForRsvp?.groupName ?? rsvp.groupSlug}
                              </span>
                            )}
                            {matchedInvitee ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                En lista:{' '}
                                {matchedInvitee.familySide === 'dad'
                                  ? 'Papá'
                                  : matchedInvitee.familySide === 'mom'
                                    ? 'Mamá'
                                    : matchedInvitee.familySide === 'both'
                                      ? 'Ambos'
                                      : 'Sin asignar'}
                              </span>
                            ) : (
                              !(matchedGroupForRsvp?.members ?? []).some(
                                (m) =>
                                  (rsvp.confirmedMemberIds ?? []).includes(m.id) ||
                                  (Boolean(m.phone) &&
                                    normalizePhoneDigits(m.phone!).length >= 7 &&
                                    normalizePhoneDigits(m.phone!) ===
                                      normalizePhoneDigits(rsvp.guestPhone)) ||
                                  namesLikelyMatch(m.name, rsvp.guestName),
                              ) && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-300">
                                  Nuevo por enlace
                                </span>
                              )
                            )}
                            {warnings.map((w) => (
                              <span
                                key={w}
                                className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300"
                              >
                                {w}
                              </span>
                            ))}
                          </div>
                          <p className="text-xs font-semibold text-[#4e677d] tabular-nums">
                            WhatsApp: {rsvp.guestPhone}
                            {rsvp.companionsNotes
                              ? ` · Acompañantes: ${rsvp.companionsNotes}`
                              : ''}
                          </p>
                          {confirmedMemberNames.length > 0 && (
                            <p className="text-xs text-[#3d7fb4] font-semibold">
                              Integrantes marcados: {confirmedMemberNames.join(', ')}
                            </p>
                          )}
                          {(() => {
                            const rsvpContribs = data.contributions.filter(
                              (c) => c.rsvpId === rsvp.id,
                            );
                            if (rsvpContribs.length === 0) return null;
                            const grouped = new Map<
                              string,
                              {
                                giftTitle: string;
                                category: GiftCategory;
                                count: number;
                                totalAmount: number;
                                deliveryMethod: string;
                              }
                            >();
                            for (const c of rsvpContribs) {
                              const giftObj = data.gifts.find((g) => g.id === c.giftId);
                              const category: GiftCategory = giftObj?.category ?? 'communal';
                              const key = `${c.giftId}:${c.deliveryMethod}`;
                              const existing = grouped.get(key);
                              if (existing) {
                                existing.count += 1;
                                existing.totalAmount += c.amount;
                              } else {
                                grouped.set(key, {
                                  giftTitle: giftObj?.title ?? 'Regalo',
                                  category,
                                  count: 1,
                                  totalAmount: c.amount,
                                  deliveryMethod: c.deliveryMethod,
                                });
                              }
                            }
                            return (
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {Array.from(grouped.entries()).map(([key, item]) => (
                                  <span
                                    key={key}
                                    className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 border border-sky-200 text-[#23394d] tabular-nums"
                                  >
                                    {item.category === 'individual'
                                      ? `${item.giftTitle}${item.count > 1 ? ` ×${item.count}` : ''} (${DELIVERY_LABELS[item.deliveryMethod] ?? item.deliveryMethod})`
                                      : `${item.giftTitle}: ${formatCop(item.totalAmount)} (${DELIVERY_LABELS[item.deliveryMethod] ?? item.deliveryMethod})`}
                                  </span>
                                ))}
                              </div>
                            );
                          })()}
                          {rsvp.customGiftNote && (
                            <p className="text-xs text-[#4e677d]">
                              Detalle: {rsvp.customGiftNote}
                            </p>
                          )}
                          {rsvp.dedicationMessage && (
                            <p className="text-xs italic text-[#23394d]">
                              &ldquo;{rsvp.dedicationMessage}&rdquo;
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
                          {seatBearing && (
                            <button
                              type="button"
                              onClick={() => handleMarkAlreadyCounted(rsvp.id)}
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3 text-emerald-800"
                              title="Cambiar a 0 cupos conservando regalo y dedicatoria"
                            >
                              <UserCheck className="w-3.5 h-3.5 text-[#5e9e88]" />
                              <span>Ya contado (0 cupos)</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              isEditingThis
                                ? setEditingRsvpId(null)
                                : startEditRsvp(rsvp)
                            }
                            className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#5a9fd4]" />
                            <span>{isEditingThis ? 'Cerrar' : 'Editar cupos'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRsvp(rsvp.id)}
                            className="btn-cloud-secondary !min-h-[38px] text-xs !px-3 text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </div>

                      {isEditingThis && (
                        <div className="pt-3 border-t border-sky-100 grid grid-cols-1 sm:grid-cols-4 gap-3 bg-sky-50/45 p-3 rounded-xl">
                          <div className="sm:col-span-2 flex flex-wrap items-center gap-3 text-xs">
                            <label className="inline-flex items-center gap-1.5 font-bold text-[#23394d]">
                              <input
                                type="checkbox"
                                checked={editRsvpAttending}
                                onChange={(e) => {
                                  setEditRsvpAttending(e.target.checked);
                                  if (!e.target.checked) setEditRsvpAlreadyCounted(false);
                                }}
                                className="w-4 h-4 accent-[#5a9fd4]"
                              />
                              <span>Asiste</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 font-bold text-[#3b6657]">
                              <input
                                type="checkbox"
                                checked={editRsvpAlreadyCounted}
                                onChange={(e) => {
                                  setEditRsvpAlreadyCounted(e.target.checked);
                                  if (e.target.checked) setEditRsvpAttending(true);
                                }}
                                className="w-4 h-4 accent-[#5e9e88]"
                              />
                              <span>Cupo ya contado por familiar (0 cupos)</span>
                            </label>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                              Adultos
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={15}
                              disabled={!editRsvpAttending || editRsvpAlreadyCounted}
                              value={editRsvpAlreadyCounted || !editRsvpAttending ? '0' : editRsvpAdults}
                              onChange={(e) => setEditRsvpAdults(e.target.value)}
                              className="cloud-input !min-h-[38px] text-xs tabular-nums"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                              Niños
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={15}
                              disabled={!editRsvpAttending || editRsvpAlreadyCounted}
                              value={editRsvpAlreadyCounted || !editRsvpAttending ? '0' : editRsvpChildren}
                              onChange={(e) => setEditRsvpChildren(e.target.value)}
                              className="cloud-input !min-h-[38px] text-xs tabular-nums"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                              Grupo (slug opcional)
                            </label>
                            <CloudSelect
                              size="sm"
                              value={editRsvpGroupSlug}
                              onChange={(val) => setEditRsvpGroupSlug(val)}
                              searchable={data.groups.length > 5}
                              searchPlaceholder="Buscar grupo…"
                              options={[
                                { value: '', label: 'Sin grupo (enlace general)' },
                                ...data.groups.map((g) => ({
                                  value: g.slug,
                                  label: g.groupName,
                                  description: `/invitacion/${g.slug}`,
                                })),
                              ]}
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                              Acompañantes / nota
                            </label>
                            <input
                              type="text"
                              value={editRsvpCompanions}
                              onChange={(e) => setEditRsvpCompanions(e.target.value)}
                              className="cloud-input !min-h-[38px] text-xs"
                            />
                          </div>

                          <div className="sm:col-span-4 flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingRsvpId(null)}
                              className="btn-cloud-secondary !min-h-[36px] text-xs !px-3"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveRsvpEdit(rsvp.id)}
                              className="btn-cloud-primary !min-h-[36px] text-xs !px-4"
                            >
                              Guardar cupos
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
    </>
  );
};
