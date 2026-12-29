'use client';

import React from 'react';
import { ClipboardCopy, Download, ExternalLink, FlaskConical, MessageCircle, Send } from 'lucide-react';
import { CloudSelect } from '../../CloudSelect';
import { SIDE_LABELS } from './constants';
import { useAdminInvitees } from './AdminInviteesContext';

export const InviteesTestDispatchBox: React.FC = () => {
  const {
    invitees,
    fullName,
    phone,
    familySide,
    testPhone,
    setTestPhone,
    setTestSampleId,
    sendingId,
    batchRunning,
    stats,
    sampleInvitee,
    buildDirectWhatsappHref,
    handlePatchInvitee,
    handleDispatchSingle,
    handleOpenNextPendingInBatch,
    testGroup,
    testCardPreviewUrl,
  } = useAdminInvitees();

  return (
    <>
      {/* Modo Prueba antes del envío masivo */}
      <div className="watercolor-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-storybook text-2xl font-bold text-[#23394d] flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-[#d8a35d]" />
              <span>Modo Prueba (Valida la imagen antes de enviar)</span>
            </h3>
            <p className="text-xs text-[#4e677d]">
              Verifica aquí que la tarjeta vertical (1080×1350) se vea completa, sin puntos suspensivos, con QR y con el nombre personalizado.
            </p>
          </div>
          {stats.draft + stats.tested > 0 && (
            <button
              type="button"
              disabled={batchRunning}
              onClick={handleOpenNextPendingInBatch}
              className="btn-cloud-primary !min-h-[42px] text-xs sm:text-sm"
            >
              <Send className="w-4 h-4" />
              <span>
                {batchRunning
                  ? 'Preparando...'
                  : `Enviar siguiente pendiente (${stats.draft + stats.tested})`}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
          <div className="lg:col-span-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-[#23394d] mb-1">
                  Tu número de WhatsApp para prueba
                </label>
                <input
                  type="tel"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="573503443140"
                  className="cloud-input text-xs !min-h-[42px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#23394d] mb-1">
                  Invitado de muestra
                </label>
                <CloudSelect
                  size="sm"
                  value={sampleInvitee?.id || ''}
                  onChange={(val) => setTestSampleId(val)}
                  searchable
                  searchPlaceholder="Buscar invitado…"
                  placeholder="Agrega un invitado primero"
                  disabled={invitees.length === 0}
                  options={invitees.map((inv) => ({
                    value: inv.id,
                    label: inv.fullName,
                    description: inv.phone,
                    badge: SIDE_LABELS[inv.familySide],
                    badgeTone:
                      inv.familySide === 'dad'
                        ? 'sky'
                        : inv.familySide === 'mom'
                          ? 'rose'
                          : inv.familySide === 'both'
                            ? 'indigo'
                            : 'amber',
                  }))}
                />
              </div>
            </div>

            {sampleInvitee && (
              <div className="p-3.5 rounded-2xl bg-sky-50/75 border border-sky-200 space-y-2.5">
                <p className="text-xs font-bold text-[#23394d]">
                  Prueba para: <span className="text-[#3d7fb4]">{sampleInvitee.fullName}</span>
                </p>
                <p className="text-[11px] text-[#4e677d]">
                  Al pulsar el botón, copiamos la tarjeta PNG al portapapeles y abrimos tu WhatsApp de prueba con el texto personalizado. En WhatsApp solo pega (<kbd className="px-1 bg-white rounded border">Ctrl+V</kbd>) y envía.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!testPhone.trim() || sendingId === sampleInvitee.id}
                    onClick={() =>
                      handleDispatchSingle(sampleInvitee, {
                        overridePhone: testPhone.trim(),
                        markStatus: 'tested',
                      })
                    }
                    className="btn-cloud-primary !min-h-[40px] text-xs"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    <span>
                      {sendingId === sampleInvitee.id
                        ? 'Copiando...'
                        : 'Probar: Copiar tarjeta + Abrir mi WhatsApp'}
                    </span>
                  </button>
                  {testPhone.trim() && (
                    <a
                      href={buildDirectWhatsappHref(sampleInvitee, testGroup, testPhone.trim())}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        void handlePatchInvitee(sampleInvitee.id, { inviteStatus: 'tested' });
                      }}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Abrir WhatsApp</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {testCardPreviewUrl && (
                    <a
                      href={`${testCardPreviewUrl}&download=1`}
                      className="btn-cloud-secondary !min-h-[40px] text-xs"
                    >
                      <Download className="w-3.5 h-3.5 text-[#5a9fd4]" />
                      <span>Descargar tarjeta de prueba</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-2 flex flex-col items-center">
            {testCardPreviewUrl ? (
              <div className="w-full max-w-[230px] rounded-2xl overflow-hidden border border-sky-200 shadow-md bg-white">
                <img
                  src={testCardPreviewUrl}
                  alt="Vista previa tarjeta personalizada 1080x1350"
                  className="w-full h-auto block"
                />
              </div>
            ) : (
              <div className="w-full h-48 rounded-2xl border border-dashed border-sky-200 flex items-center justify-center text-xs text-[#6c8499] text-center p-4">
                Vista previa de tarjeta 1080×1350
              </div>
            )}
          </div>
        </div>
      </div>

    </>
  );
};
