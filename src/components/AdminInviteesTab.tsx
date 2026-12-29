'use client';

import React from 'react';
import { CheckCircle2, ExternalLink, MessageCircle, X } from 'lucide-react';
import { AdminInviteesContext } from './admin/invitees/AdminInviteesContext';
import type { AdminInviteesTabProps } from './admin/invitees/constants';
import { InviteesFilterBarAndBatch } from './admin/invitees/InviteesFilterBarAndBatch';
import { InviteesListRows } from './admin/invitees/InviteesListRows';
import { InviteesQuickAddAndBulk } from './admin/invitees/InviteesQuickAddAndBulk';
import { InviteesSummaryAndDuplicates } from './admin/invitees/InviteesSummaryAndDuplicates';
import { InviteesTestDispatchBox } from './admin/invitees/InviteesTestDispatchBox';
import { useAdminInviteesState } from './admin/invitees/useAdminInviteesState';

export const AdminInviteesTab: React.FC<AdminInviteesTabProps> = (props) => {
  const ctx = useAdminInviteesState(props);
  const { pendingWhatsapp, setPendingWhatsapp, handlePatchInvitee, onNotice } = ctx;

  return (
    <AdminInviteesContext.Provider value={ctx}>
      <div className="space-y-6">
      {pendingWhatsapp && (
        <div
          role="region"
          aria-label="Abrir WhatsApp con tarjeta lista"
          className="sticky top-3 z-40 watercolor-card p-4 sm:p-5 border-2 border-emerald-400 bg-emerald-50/95 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <p className="font-storybook text-lg sm:text-xl font-bold text-emerald-950 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>
                {pendingWhatsapp.copiedToClipboard
                  ? `Tarjeta de ${pendingWhatsapp.inviteeName} copiada al portapapeles`
                  : pendingWhatsapp.downloadedFallback
                    ? `Tarjeta de ${pendingWhatsapp.inviteeName} descargada como PNG`
                    : `Mensaje listo para ${pendingWhatsapp.inviteeName}`}
              </span>
            </p>
            <p className="text-xs text-emerald-900">
              Tu navegador bloqueó abrir la pestaña automáticamente tras copiar la imagen. Pulsa el botón verde para abrir su chat (solo pega con{' '}
              <kbd className="px-1 bg-white rounded border border-emerald-200">Ctrl+V</kbd> y envía).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={pendingWhatsapp.waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                const current = pendingWhatsapp;
                setPendingWhatsapp(null);
                void handlePatchInvitee(current.inviteeId, {
                  inviteStatus: current.markStatus,
                });
                onNotice(`WhatsApp abierto para ${current.inviteeName}. Pega con Ctrl+V la tarjeta.`);
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Abrir WhatsApp de {pendingWhatsapp.inviteeName.split(' ')[0]} ahora</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setPendingWhatsapp(null)}
              className="btn-cloud-secondary !min-h-[38px] text-xs !px-2.5"
              title="Cerrar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

        <InviteesSummaryAndDuplicates />
        <InviteesQuickAddAndBulk />
        <InviteesTestDispatchBox />

        {/* Lista Unificada ("Todos") + Filtros opcionales + Acciones por fila */}
        <div className="watercolor-card p-5 sm:p-6 space-y-4">
          <InviteesFilterBarAndBatch />
          <InviteesListRows />
        </div>
      </div>
    </AdminInviteesContext.Provider>
  );
};
