'use client';

import React from 'react';
import { Check, CheckCircle2, ClipboardCopy, Download, Eye, MessageCircle, Send, Trash2 } from 'lucide-react';
import { buildCardDownloadUrl } from '@/lib/message-dispatcher';
import type { FamilySide } from '@/lib/types';
import { CloudSelect } from '../../CloudSelect';
import { getInviteeInitials } from '../../GroupInviteePicker';
import { SIDE_LABELS, SIDE_AVATAR_CLASSES, MATCH_BASIS_BADGE, STATUS_LABELS } from './constants';
import { useAdminInvitees } from './AdminInviteesContext';

export const InviteesListRows: React.FC = () => {
  const {
    groups,
    settings,
    origin,
    selectedIds,
    fullName,
    phone,
    familySide,
    groupId,
    notes,
    sendingId,
    groupMap,
    rsvpMatchMap,
    duplicateBasisByInviteeId,
    filteredInvitees,
    buildDirectWhatsappHref,
    buildReminderWhatsappHref,
    groupMembersWithoutPhone,
    handlePatchInvitee,
    handleDeleteInvitee,
    handleDispatchSingle,
    toggleSelectInvitee,
  } = useAdminInvitees();

  return (
    <>
        {filteredInvitees.length === 0 ? (
          <p className="text-sm text-[#6c8499] py-4 text-center">
            No hay invitados en esta vista todavía. Agrega personas arriba para armar tu cola de envíos.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredInvitees.map((inv) => {
              const invGroup = inv.groupId ? groupMap.get(inv.groupId) ?? null : null;
              const statusMeta = STATUS_LABELS[inv.inviteStatus];
              const rsvpMatch = rsvpMatchMap.get(inv.id);
              const isSelected = selectedIds.includes(inv.id);
              const cardUrl = origin
                ? buildCardDownloadUrl({
                    origin,
                    groupSlug: invGroup?.slug ?? null,
                    guestName: inv.fullName,
                    version: settings.updatedAt,
                  })
                : '';

              const dupBasis = duplicateBasisByInviteeId.get(inv.id);

              return (
                <div
                  key={inv.id}
                  className={`p-3.5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'bg-sky-50/75 border-sky-300'
                      : dupBasis
                        ? 'bg-amber-50/35 border-amber-300'
                        : 'bg-white/95 border-sky-100 hover:border-sky-200'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectInvitee(inv.id)}
                        aria-label={`Seleccionar a ${inv.fullName}`}
                        className="w-4 h-4 accent-[#5a9fd4] cursor-pointer shrink-0"
                      />
                      <span
                        className={`w-8 h-8 rounded-full border text-[11px] font-bold flex items-center justify-center shrink-0 ${SIDE_AVATAR_CLASSES[inv.familySide]}`}
                        aria-hidden="true"
                      >
                        {getInviteeInitials(inv.fullName)}
                      </span>
                      <span className="font-bold text-sm text-[#23394d]">
                        {inv.fullName}
                      </span>
                      <span className="text-xs text-[#4e677d] tabular-nums">
                        {inv.phone}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-[#3d7fb4]">
                        {SIDE_LABELS[inv.familySide]}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      {dupBasis && (
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${MATCH_BASIS_BADGE[dupBasis].badgeClass}`}
                        >
                          {MATCH_BASIS_BADGE[dupBasis].label}
                        </span>
                      )}
                      {rsvpMatch?.status === 'confirmed' && rsvpMatch.rsvp && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-[10px] font-bold text-emerald-800">
                          ✓ Confirmó ({rsvpMatch.rsvp.adultsCount}A+{rsvpMatch.rsvp.childrenCount}N)
                        </span>
                      )}
                      {rsvpMatch?.status === 'confirmed_by_family' && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                          ✓ Confirmado por {rsvpMatch.confirmedByFirstName || 'familiar'}
                        </span>
                      )}
                      {rsvpMatch?.status === 'declined' && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[10px] font-bold text-rose-700">
                          ✕ No asiste
                        </span>
                      )}
                      {(!rsvpMatch || rsvpMatch.status === 'pending') && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-[10px] font-semibold text-slate-600">
                          ○ Sin confirmar
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#4e677d]">
                      <CloudSelect
                        size="xs"
                        value={inv.groupId ?? ''}
                        onChange={(val) =>
                          handlePatchInvitee(inv.id, {
                            groupId: val || null,
                          })
                        }
                        ariaLabel={`Grupo de ${inv.fullName}`}
                        className="min-w-[180px]"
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

                      <CloudSelect
                        size="xs"
                        value={inv.familySide}
                        onChange={(val) =>
                          handlePatchInvitee(inv.id, {
                            familySide: val as FamilySide,
                          })
                        }
                        ariaLabel={`Lado familiar de ${inv.fullName}`}
                        className="min-w-[125px]"
                        options={[
                          { value: 'dad', label: 'Papá' },
                          { value: 'mom', label: 'Mamá' },
                          { value: 'both', label: 'Ambos' },
                          { value: 'unspecified', label: 'Sin asignar' },
                        ]}
                      />

                      {inv.notes && <span className="italic">· {inv.notes}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={sendingId === inv.id}
                      onClick={() => handleDispatchSingle(inv, { markStatus: 'sent' })}
                      className="btn-cloud-primary !min-h-[38px] text-xs !px-3.5"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      <span>
                        {sendingId === inv.id
                          ? 'Copiando...'
                          : 'Copiar tarjeta + WhatsApp'}
                      </span>
                    </button>

                    <a
                      href={buildDirectWhatsappHref(inv, invGroup)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        void handlePatchInvitee(inv.id, { inviteStatus: 'sent' });
                      }}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
                      title="Abrir chat directo de WhatsApp con mensaje personalizado"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Abrir WhatsApp</span>
                    </a>

                    {inv.inviteStatus === 'sent' && rsvpMatch?.status === 'pending' && (
                      <a
                        href={buildReminderWhatsappHref(inv, invGroup)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition-colors"
                        title="Enviar recordatorio cálido 1 a 1 por WhatsApp"
                      >
                        <Send className="w-3 h-3 text-amber-700" />
                        <span>Recordatorio WA</span>
                      </a>
                    )}

                    {cardUrl && (
                      <>
                        <a
                          href={cardUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-cloud-secondary !min-h-[38px] text-xs !px-2.5"
                          title="Ver tarjeta 1080x1350"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#5a9fd4]" />
                        </a>
                        <a
                          href={`${cardUrl}&download=1`}
                          className="btn-cloud-secondary !min-h-[38px] text-xs !px-2.5"
                          title="Descargar PNG"
                        >
                          <Download className="w-3.5 h-3.5 text-[#5a9fd4]" />
                        </a>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        handlePatchInvitee(inv.id, {
                          inviteStatus: inv.inviteStatus === 'sent' ? 'draft' : 'sent',
                        })
                      }
                      className="btn-cloud-secondary !min-h-[38px] text-xs !px-2.5"
                      title={
                        inv.inviteStatus === 'sent'
                          ? 'Marcar como pendiente'
                          : 'Marcar como enviado'
                      }
                    >
                      {inv.inviteStatus === 'sent' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#5e9e88]" />
                      ) : (
                        <Check className="w-3.5 h-3.5 text-[#6c8499]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteInvitee(inv.id, inv.fullName)}
                      className="btn-cloud-secondary !min-h-[38px] text-xs !px-2.5 text-rose-600 border-rose-200 hover:bg-rose-50"
                      title="Eliminar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {groupMembersWithoutPhone.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/80 text-xs text-[#4e677d] space-y-1.5">
            <p className="font-bold text-[#23394d]">
              Integrantes sin WhatsApp ({groupMembersWithoutPhone.length}) — cubiertos por su familiar en el grupo:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {groupMembersWithoutPhone.map((item) => (
                <span
                  key={item.id}
                  className="px-2.5 py-0.5 rounded-full bg-white border border-sky-200 text-[11px] font-semibold text-[#4e677d]"
                >
                  {item.name} · {item.groupName} (Sin WhatsApp)
                </span>
              ))}
            </div>
          </div>
        )}
    </>
  );
};
