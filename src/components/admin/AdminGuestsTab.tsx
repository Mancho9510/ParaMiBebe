'use client';

import React from 'react';
import { AlertTriangle, Download, MessageCircle, Send, UserPlus } from 'lucide-react';
import { buildWhatsappUrl } from '@/lib/format';
import {
  buildPersonalizedInvitationMessage,
  buildReminderWhatsappMessage,
} from '@/lib/message-dispatcher';
import { AdminGuestsRsvpList } from './AdminGuestsRsvpList';
import { useAdminDashboard } from './AdminDashboardContext';

export const AdminGuestsTab: React.FC = () => {
  const {
    data,
    setActiveTab,
    groupName,
    groupSlug,
    guestsSuperGroupFilter,
    setGuestsSuperGroupFilter,
    guestsSubView,
    setGuestsSubView,
    rosterFilter,
    setRosterFilter,
    showOnlyDuplicates,
    setShowOnlyDuplicates,
    duplicateReport,
    matchesGuestsSuperGroup,
    visibleRsvps,
    attendanceReport,
    filteredRoster,
    filteredConfirmedPeopleRows,
    handleExportCsv,
    handleExportPeopleCsv,
    browserOrigin,
  } = useAdminDashboard();

  if (!data) return null;

  return (
    <>
          <section className="watercolor-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-full bg-sky-50 border border-sky-200 p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setGuestsSubView('rsvps')}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      guestsSubView === 'rsvps'
                        ? 'bg-[#23394d] text-white'
                        : 'text-[#4e677d] hover:text-[#23394d]'
                    }`}
                  >
                    Confirmaciones recibidas ({data.rsvps.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuestsSubView('roster')}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      guestsSubView === 'roster'
                        ? 'bg-[#23394d] text-white'
                        : 'text-[#4e677d] hover:text-[#23394d]'
                    }`}
                  >
                    Listado de personas ({attendanceReport.rosterRows.length})
                  </button>
                </div>

                {duplicateReport.alerts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (guestsSubView !== 'rsvps') {
                        setGuestsSubView('rsvps');
                        setShowOnlyDuplicates(true);
                      } else {
                        setShowOnlyDuplicates((v) => !v);
                      }
                    }}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer ${
                      guestsSubView === 'rsvps' && showOnlyDuplicates
                        ? 'bg-amber-100 border-amber-400 text-amber-950'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      {guestsSubView === 'rsvps' && showOnlyDuplicates
                        ? 'Mostrando posibles cruces · Ver todos'
                        : `${duplicateReport.alerts.length} alerta${
                            duplicateReport.alerts.length === 1 ? '' : 's'
                          } de cruce · Filtrar`}
                    </span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportPeopleCsv}
                  className="btn-cloud-primary !min-h-[40px] text-xs !px-3.5"
                >
                  <Download className="w-4 h-4" />
                  <span>CSV Personas ({attendanceReport.confirmedPeopleRows.length})</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="btn-cloud-secondary !min-h-[40px] text-xs"
                >
                  <Download className="w-4 h-4 text-[#5a9fd4]" />
                  <span>CSV Registros</span>
                </button>
              </div>
            </div>

            {/* Resumen Papá vs Mamá */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(
                [
                  { id: 'dad' as const, label: 'Lado Papá', accent: 'border-sky-200 bg-sky-50/60' },
                  { id: 'mom' as const, label: 'Lado Mamá', accent: 'border-rose-200 bg-rose-50/50' },
                  { id: 'both' as const, label: 'Ambos lados', accent: 'border-indigo-200 bg-indigo-50/50' },
                  { id: 'unspecified' as const, label: 'Sin asignar / Enlace', accent: 'border-slate-200 bg-slate-50/70' },
                ]
              ).map((side) => {
                const counts = attendanceReport.sideSummary[side.id];
                return (
                  <div key={side.id} className={`p-3 rounded-2xl border ${side.accent}`}>
                    <p className="text-[11px] font-bold text-[#4e677d]">{side.label}</p>
                    <p className="text-lg font-bold text-[#23394d] tabular-nums mt-0.5">
                      {counts.confirmedPeopleCount} confirmadas
                    </p>
                    <p className="text-[11px] text-[#4e677d] tabular-nums">
                      {counts.invitedCount} en lista · {counts.pendingCount} pendientes
                      {side.id === 'unspecified' && attendanceReport.sideSummary.newViaLinkConfirmed > 0
                        ? ` · ${attendanceReport.sideSummary.newViaLinkConfirmed} por enlace`
                        : ''}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Filtro por Súper Grupo (Súper Familia) */}
            {(data.superGroups ?? []).length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-bold text-[#4e677d] mr-1">
                  Súper Grupo:
                </span>
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'none', label: 'Sin súper grupo' },
                  ...(data.superGroups ?? []).map((sg) => ({ id: sg.id, label: sg.name })),
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGuestsSuperGroupFilter(opt.id)}
                    className={`min-h-[32px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                      guestsSuperGroupFilter === opt.id
                        ? 'bg-[#23394d] text-white border-[#23394d]'
                        : 'bg-white text-[#4e677d] border-sky-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                {guestsSuperGroupFilter !== 'all' && (
                  <span className="text-[11px] font-semibold text-[#3d7fb4] ml-1 tabular-nums">
                    ({visibleRsvps.length} registros · {filteredConfirmedPeopleRows.length} personas confirmadas)
                  </span>
                )}
              </div>
            )}

            {guestsSubView === 'roster' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `Todos (${guestsSuperGroupFilter === 'all' ? attendanceReport.rosterRows.length : filteredRoster.length})` },
                        {
                          id: 'people',
                          label: `Confirmados persona a persona (${filteredConfirmedPeopleRows.length})`,
                        },
                        {
                          id: 'sent_pending',
                          label: `Enviados sin confirmar (${
                            attendanceReport.rosterRows.filter(
                              (i) =>
                                i.inviteStatus === 'sent' &&
                                i.rsvpStatus === 'pending' &&
                                i.hasPhone &&
                                matchesGuestsSuperGroup(i.group?.slug ?? i.rsvp?.groupSlug ?? null, i.group?.id ?? null),
                            ).length
                          })`,
                        },
                        {
                          id: 'pending',
                          label: `Sin confirmar (${
                            attendanceReport.rosterRows.filter(
                              (i) =>
                                i.rsvpStatus === 'pending' &&
                                matchesGuestsSuperGroup(i.group?.slug ?? i.rsvp?.groupSlug ?? null, i.group?.id ?? null),
                            ).length
                          })`,
                        },
                        {
                          id: 'declined',
                          label: `No asisten (${
                            attendanceReport.rosterRows.filter(
                              (i) =>
                                i.rsvpStatus === 'declined' &&
                                matchesGuestsSuperGroup(i.group?.slug ?? i.rsvp?.groupSlug ?? null, i.group?.id ?? null),
                            ).length
                          })`,
                        },
                        {
                          id: 'new_via_link',
                          label: `Nuevos por enlace (${
                            attendanceReport.rosterRows.filter(
                              (i) =>
                                i.isNewViaLink &&
                                matchesGuestsSuperGroup(i.group?.slug ?? i.rsvp?.groupSlug ?? null, i.group?.id ?? null),
                            ).length
                          })`,
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setRosterFilter(f.id)}
                        className={`min-h-[34px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                          rosterFilter === f.id
                            ? f.id === 'sent_pending'
                              ? 'bg-amber-600 text-white border-amber-600'
                              : f.id === 'people'
                                ? 'bg-[#5e9e88] text-white border-[#5e9e88]'
                                : 'bg-[#5a9fd4] text-white border-[#5a9fd4]'
                            : 'bg-white text-[#4e677d] border-sky-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('invitees')}
                    className="btn-cloud-secondary !min-h-[36px] text-xs !px-3"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#5a9fd4]" />
                    <span>Gestionar en Lista y Envíos</span>
                  </button>
                </div>

                {rosterFilter === 'people' ? (
                  filteredConfirmedPeopleRows.length === 0 ? (
                    <p className="text-sm text-[#4e677d] py-8 text-center">
                      Aún no hay asistentes confirmados para desglosar en este filtro.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {filteredConfirmedPeopleRows.map((person) => {
                        const rowWarnings =
                          duplicateReport.rsvpWarnings[person.rsvpId] ?? [];
                        return (
                          <div
                            key={person.key}
                            className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 ${
                              rowWarnings.length > 0
                                ? 'bg-amber-50/35 border-amber-300'
                                : 'bg-white border-sky-100'
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-bold text-sm text-[#23394d]">
                                {person.name}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800">
                                {person.role === 'child' ? 'Niño/a' : 'Adulto'}
                              </span>
                              {person.isCompanion && (
                                <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-semibold text-[#3d7fb4]">
                                  Acompañante de {person.registeredByName.split(' ')[0]}
                                </span>
                              )}
                              {person.groupName && (
                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-bold text-indigo-800">
                                  {person.groupName}
                                </span>
                              )}
                              {person.familySide !== 'unspecified' && (
                                <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-[#3d7fb4]">
                                  {person.familySide === 'dad'
                                    ? 'Papá'
                                    : person.familySide === 'mom'
                                      ? 'Mamá'
                                      : 'Ambos'}
                                </span>
                              )}
                              {person.isNewViaLink && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-[10px] font-bold text-amber-900">
                                  Nuevo por enlace
                                </span>
                              )}
                              {rowWarnings.length > 0 && (
                                <span
                                  title={rowWarnings.join(' · ')}
                                  className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-bold text-amber-950"
                                >
                                  Posible duplicado
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-[#4e677d] tabular-nums">
                              {person.phone}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : filteredRoster.length === 0 ? (
                  <p className="text-sm text-[#4e677d] py-8 text-center">
                    No hay invitados en este filtro todavía. Agrega contactos en &ldquo;Lista y Envíos&rdquo; o integra personas dentro de &ldquo;Grupos y Vaquitas&rdquo;.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {filteredRoster.map((item) => {
                      const inviteUrl = item.group
                        ? `${browserOrigin || ''}/invitacion/${encodeURIComponent(item.group.slug)}`
                        : browserOrigin || '';
                      const directWa =
                        item.hasPhone && item.phone && inviteUrl
                          ? buildWhatsappUrl(
                              item.phone,
                              buildPersonalizedInvitationMessage({
                                inviteeName: item.name,
                                group: item.group,
                                settings: data.settings,
                                inviteUrl,
                              }),
                            )
                          : null;
                      const reminderWa =
                        item.hasPhone &&
                        item.phone &&
                        inviteUrl &&
                        item.inviteStatus === 'sent' &&
                        item.rsvpStatus === 'pending'
                          ? buildWhatsappUrl(
                              item.phone,
                              buildReminderWhatsappMessage({
                                inviteeName: item.name,
                                group: item.group,
                                settings: data.settings,
                                inviteUrl,
                              }),
                            )
                          : null;

                      const itemWarnings = item.rsvp
                        ? duplicateReport.rsvpWarnings[item.rsvp.id] ?? []
                        : [];

                      return (
                        <div
                          key={item.key}
                          className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                            itemWarnings.length > 0
                              ? 'bg-amber-50/35 border-amber-300'
                              : 'bg-white border-sky-100'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-[#23394d]">
                                {item.name}
                              </span>
                              {item.hasPhone && item.phone ? (
                                <span className="text-xs text-[#4e677d] tabular-nums">
                                  {item.phone}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-600">
                                  Sin WhatsApp
                                </span>
                              )}
                              {item.familySide !== 'unspecified' && (
                                <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-[#3d7fb4]">
                                  {item.familySide === 'dad'
                                    ? 'Papá'
                                    : item.familySide === 'mom'
                                      ? 'Mamá'
                                      : 'Ambos'}
                                </span>
                              )}
                              {item.group && (
                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-bold text-indigo-800">
                                  Grupo: {item.group.groupName}
                                </span>
                              )}
                              {item.isNewViaLink && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-[10px] font-bold text-amber-900">
                                  Nuevo por enlace
                                </span>
                              )}
                              {item.inviteStatus && (
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-700">
                                  Envío:{' '}
                                  {item.inviteStatus === 'sent'
                                    ? 'Enviado'
                                    : item.inviteStatus === 'tested'
                                      ? 'Probado'
                                      : 'Pendiente'}
                                </span>
                              )}
                              {item.rsvpStatus === 'confirmed' && item.rsvp && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-[10px] font-bold text-emerald-800">
                                  ✓ Confirmó ({item.rsvp.adultsCount}A+{item.rsvp.childrenCount}N)
                                </span>
                              )}
                              {item.rsvpStatus === 'confirmed_by_family' && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                                  ✓ Confirmado por {item.confirmedByFirstName || 'familiar'}
                                </span>
                              )}
                              {item.rsvpStatus === 'declined' && (
                                <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[10px] font-bold text-rose-700">
                                  ✕ No asiste
                                </span>
                              )}
                              {item.rsvpStatus === 'pending' && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-800">
                                  ○ Pendiente por confirmar
                                </span>
                              )}
                              {itemWarnings.length > 0 && (
                                <span
                                  title={itemWarnings.join(' · ')}
                                  className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-bold text-amber-950"
                                >
                                  Posible duplicado
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {reminderWa && (
                              <a
                                href={reminderWa}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition-colors"
                              >
                                <Send className="w-3 h-3 text-amber-700" />
                                <span>Recordatorio WA</span>
                              </a>
                            )}
                            {directWa && (
                              <a
                                href={directWa}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                            {item.source === 'invitee' && (
                              <button
                                type="button"
                                onClick={() => setActiveTab('invitees')}
                                className="btn-cloud-secondary !min-h-[34px] text-xs !px-3"
                              >
                                Ir a envíos
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <AdminGuestsRsvpList />
            )}
          </section>
    </>
  );
};
