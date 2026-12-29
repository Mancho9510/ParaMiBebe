'use client';

import React from 'react';
import { Check, Copy, Download, Edit3, ExternalLink, MessageCircle, Trash2 } from 'lucide-react';
import {
  getEffectiveGroupSeats,
  isSeatBearingAttendance,
  namesLikelyMatch,
  normalizePhoneDigits,
  parseCompanionNamesList,
} from '@/lib/family-dedup';
import { buildWhatsappUrl, formatCop } from '@/lib/format';
import { buildPersonalizedInvitationMessage } from '@/lib/message-dispatcher';
import { DELIVERY_LABELS } from './constants';
import { useAdminDashboard } from './AdminDashboardContext';

export const AdminGroupsListAndPoolsSection: React.FC = () => {
  const {
    data,
    copiedSlug,
    groupName,
    groupSlug,
    groupsSuperGroupFilter,
    setGroupsSuperGroupFilter,
    babyName,
    startEditGroup,
    handleDeleteGroup,
    handleTogglePoolPledgeStatus,
    handleDeleteGroupPool,
    getGroupShareUrl,
    copyGroupLink,
  } = useAdminDashboard();

  if (!data) return null;

  return (
    <>
            <section className="watercolor-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                    Enlaces listos para enviar por WhatsApp
                  </h2>
                  <p className="text-xs text-[#4e677d]">
                    Al pegar cualquier enlace en WhatsApp, se mostrará automáticamente la tarjeta de invitación en imagen.
                  </p>
                </div>
                <a
                  href="/api/og/invitacion"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-cloud-secondary !min-h-[40px] text-xs !px-3.5"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#5a9fd4]" />
                  <span>Ver imagen general</span>
                </a>
              </div>
              {(data.superGroups ?? []).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pb-1">
                  <span className="text-[11px] font-bold text-[#4e677d] mr-1">
                    Filtrar por Súper Grupo:
                  </span>
                  {[
                    { id: 'all', label: `Todos (${data.groups.length})` },
                    {
                      id: 'none',
                      label: `Sin súper grupo (${data.groups.filter((g) => !g.superGroupId).length})`,
                    },
                    ...(data.superGroups ?? []).map((sg) => ({
                      id: sg.id,
                      label: `${sg.name} (${data.groups.filter((g) => g.superGroupId === sg.id).length})`,
                    })),
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setGroupsSuperGroupFilter(opt.id)}
                      className={`min-h-[32px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                        groupsSuperGroupFilter === opt.id
                          ? 'bg-[#23394d] text-white border-[#23394d]'
                          : 'bg-white text-[#4e677d] border-sky-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {data.groups
                .filter((grp) => {
                  if (groupsSuperGroupFilter === 'all') return true;
                  if (groupsSuperGroupFilter === 'none') return !grp.superGroupId;
                  return grp.superGroupId === groupsSuperGroupFilter;
                })
                .map((grp) => {
                const parentSuperGroup = grp.superGroupId
                  ? (data.superGroups ?? []).find((sg) => sg.id === grp.superGroupId) ?? null
                  : null;
                const url = getGroupShareUrl(grp.slug);
                const waInviteText = `Hola ${grp.groupName} 🩵☁️\n${grp.customMessage}\n\nTe invitamos al Baby Shower de nuestro bebé ${data.settings.babyName}.\nConfirma tu asistencia aquí:\n${url}`;
                const groupSeatRsvps = data.rsvps.filter(
                  (r) =>
                    isSeatBearingAttendance(r) &&
                    r.groupSlug?.toLowerCase() === grp.slug.toLowerCase(),
                );
                const confirmedForGroup = groupSeatRsvps.reduce(
                  (sum, r) => sum + r.adultsCount + r.childrenCount,
                  0,
                );
                const effectiveSeats = getEffectiveGroupSeats(grp);
                const isOverCapacity = !grp.isOpenGroup && confirmedForGroup > effectiveSeats;

                return (
                  <div
                    key={grp.id}
                    className={`p-4 rounded-2xl bg-white border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isOverCapacity ? 'border-amber-300 bg-amber-50/20' : 'border-sky-100'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-[#23394d]">
                          {grp.groupName}{' '}
                          <span className="text-xs font-semibold text-[#6c8499]">
                            {grp.isOpenGroup
                              ? `(Grupo libre · ${confirmedForGroup} confirmados · máx. ${grp.maxSeatsPerRsvp ?? 2}/registro)`
                              : `(${confirmedForGroup} / ${effectiveSeats} cupos confirmados)`}
                          </span>
                        </p>
                        {parentSuperGroup && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fbf5ea] text-[#6f4b1d] border border-[#e9c68a]">
                            Súper Familia: {parentSuperGroup.name}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-[#3d7fb4] border border-sky-200">
                          {grp.showGroupAttendees ? 'Asistentes visibles' : 'Asistentes privados'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            grp.showGroupGiftActivity
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {grp.showGroupGiftActivity ? 'Vaquita grupal activa' : 'Regalos privados'}
                        </span>
                        {isOverCapacity && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            Sobrecupo detectado
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4e677d]">{grp.customMessage}</p>
                      <p className="text-[11px] font-semibold text-[#3d7fb4] break-all">
                        /invitacion/{grp.slug}
                      </p>

                      {grp.members && grp.members.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {grp.members.map((member) => {
                            const memberDigits = member.phone
                              ? normalizePhoneDigits(member.phone)
                              : '';
                            const matchedRsvp =
                              (memberDigits.length >= 7
                                ? groupSeatRsvps.find(
                                    (r) =>
                                      normalizePhoneDigits(r.guestPhone) === memberDigits,
                                  )
                                : undefined) ??
                              groupSeatRsvps.find((r) =>
                                (r.confirmedMemberIds ?? []).includes(member.id),
                              ) ??
                              groupSeatRsvps.find((r) => {
                                if ((r.confirmedMemberIds ?? []).length > 0) return false;
                                const people = [
                                  r.guestName,
                                  ...parseCompanionNamesList(r.companionsNotes),
                                ];
                                return people.some((p) =>
                                  namesLikelyMatch(p, member.name),
                                );
                              });
                            const byFirst =
                              matchedRsvp?.guestName.trim().split(/\s+/)[0] || null;
                            const memberHasPhone = memberDigits.length >= 7 && member.phone;
                            const memberWaHref = memberHasPhone
                              ? buildWhatsappUrl(
                                  member.phone!,
                                  buildPersonalizedInvitationMessage({
                                    inviteeName: member.name,
                                    group: grp,
                                    settings: data.settings,
                                    inviteUrl: url,
                                  }),
                                )
                              : null;

                            return (
                              <span
                                key={member.id}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  byFirst
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-sky-50/70 text-[#4e677d] border-sky-200'
                                }`}
                              >
                                <span>
                                  {byFirst
                                    ? `✓ ${member.name} (por ${byFirst})`
                                    : `○ ${member.name}`}
                                  {member.phone ? ` · ${member.phone}` : ''}
                                </span>
                                {memberWaHref && (
                                  <a
                                    href={memberWaHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={`Enviar WhatsApp personal a ${member.name}`}
                                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white"
                                  >
                                    <MessageCircle className="w-2.5 h-2.5" />
                                  </a>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditGroup(grp)}
                        className="btn-cloud-secondary !min-h-[40px] text-xs !px-3"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#5a9fd4]" />
                        <span>Editar</span>
                      </button>

                      <a
                        href={`/api/og/invitacion?grupo=${encodeURIComponent(grp.slug)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-cloud-secondary !min-h-[40px] text-xs !px-3"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#d8a35d]" />
                        <span>OG 1200×630</span>
                      </a>

                      <a
                        href={`/api/invitacion/tarjeta?grupo=${encodeURIComponent(grp.slug)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-cloud-secondary !min-h-[40px] text-xs !px-3"
                      >
                        <Download className="w-3.5 h-3.5 text-[#5a9fd4]" />
                        <span>Tarjeta QR</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => copyGroupLink(grp.slug)}
                        className="btn-cloud-secondary !min-h-[40px] text-xs !px-3"
                      >
                        {copiedSlug === grp.slug ? (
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
                        href={`https://wa.me/?text=${encodeURIComponent(waInviteText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-cloud-primary !min-h-[40px] text-xs !px-4"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Enviar WhatsApp</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleDeleteGroup(grp.id)}
                        aria-label={`Eliminar grupo ${grp.groupName}`}
                        className="btn-cloud-secondary !min-h-[40px] text-xs !px-3 text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Supervisión de Vaquitas Grupales */}
            <section className="watercolor-card p-5 space-y-3">
              <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                Vaquitas grupales creadas ({(data.groupPools ?? []).length})
              </h2>
              {(data.groupPools ?? []).length === 0 ? (
                <p className="text-xs text-[#6c8499]">
                  Cuando un grupo con Vaquita Grupal activa cree una colecta entre compañeros, aparecerá aquí para confirmar sus aportes.
                </p>
              ) : (
                <div className="space-y-3">
                  {(data.groupPools ?? []).map((pool) => {
                    const pledges = (data.groupPoolPledges ?? []).filter(
                      (pl) => pl.poolId === pool.id,
                    );
                    const total = pledges.reduce((s, pl) => s + pl.amount, 0);
                    return (
                      <div
                        key={pool.id}
                        className="p-4 rounded-2xl bg-white border border-sky-100 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#23394d]">
                              {pool.title}{' '}
                              <span className="text-xs font-semibold text-[#3d7fb4]">
                                ({pool.groupSlug})
                              </span>
                            </p>
                            <p className="text-xs text-[#4e677d] tabular-nums">
                              Creada por {pool.createdByName} · Reunido:{' '}
                              <strong>{formatCop(total)}</strong>
                              {pool.targetAmount ? ` / ${formatCop(pool.targetAmount)}` : ' (meta libre)'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteGroupPool(pool.id)}
                            className="btn-cloud-secondary !min-h-[36px] text-xs !px-3 text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar vaquita</span>
                          </button>
                        </div>
                        {pledges.length > 0 && (
                          <div className="space-y-1.5 pt-2 border-t border-sky-50">
                            {pledges.map((pl) => (
                              <div
                                key={pl.id}
                                className="p-2.5 rounded-xl bg-sky-50/60 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <span className="font-semibold text-[#23394d] tabular-nums">
                                  {pl.memberName} ({pl.memberPhone}) · {formatCop(pl.amount)} ·{' '}
                                  {DELIVERY_LABELS[pl.deliveryMethod] || pl.deliveryMethod}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleTogglePoolPledgeStatus(pool.id, pl.id, pl.status)
                                  }
                                  className={`min-h-[32px] px-3 rounded-full font-bold cursor-pointer ${
                                    pl.status === 'confirmed'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  {pl.status === 'confirmed' ? 'Confirmado' : 'Pendiente · Confirmar'}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
    </>
  );
};
