'use client';

import React from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { CloudWishesMural } from '../CloudWishesMural';
import { useAdminDashboard } from './AdminDashboardContext';

export const AdminMuralTab: React.FC<{ allowPdfDownload?: boolean }> = ({ allowPdfDownload = true }) => {
  const {
    data,
    groupSlug,
    babyName,
    parentsNames,
    themeVariant,
    rsvpsWithMessages,
    adminWishes,
    handleToggleDedicationVisibility,
    activeTheme,
  } = useAdminDashboard();

  if (!data) return null;

  return (
    <>
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-sky-50/90 border border-sky-200/80 text-xs sm:text-sm text-[#23394d] flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-[#5a9fd4]" />
                  <span>Descarga exclusiva para Germán y Diana</span>
                </p>
                <p className="text-[#4e677d] mt-0.5">
                  Los invitados pueden ver y mover las nubes en la página, pero solo ustedes desde este Panel de Papás pueden descargar el PDF listo para imprimir.
                </p>
              </div>
            </div>

            <CloudWishesMural
              wishes={adminWishes}
              babyName={data.settings.babyName}
              parentsNames={data.settings.parentsNames}
              themeVariant={activeTheme}
              allowPdfDownload={allowPdfDownload}
              embedded={true}
            />

            <section className="watercolor-card p-5 space-y-3">
              <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                Detalle privado de dedicatorias ({rsvpsWithMessages.length})
              </h2>
              {rsvpsWithMessages.length === 0 ? (
                <p className="text-sm text-[#4e677d] py-4">
                  Todavía no hay mensajes escritos para Gabriel Eduardo.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {rsvpsWithMessages.map((rsvp) => {
                    const isVisible = rsvp.showDedicationPublicly !== false;
                    return (
                      <div
                        key={rsvp.id}
                        className={`p-3.5 rounded-2xl border space-y-2 ${
                          isVisible
                            ? 'bg-white border-sky-100'
                            : 'bg-slate-50/90 border-slate-200 opacity-85'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#23394d]">
                              {rsvp.guestName}
                              {rsvp.publicDisplayAlias
                                ? ` (en nube: "${rsvp.publicDisplayAlias}")`
                                : ''}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                isVisible
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {isVisible ? 'Visible en mural' : 'Oculto del mural'}
                            </span>
                          </div>
                          <span className="text-[#6c8499] tabular-nums">
                            WhatsApp: {rsvp.guestPhone}
                            {rsvp.groupSlug ? ` · ${rsvp.groupSlug}` : ''}
                          </span>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <p className="text-sm italic text-[#23394d]">
                            &ldquo;{rsvp.dedicationMessage}&rdquo;
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleDedicationVisibility(rsvp.id, isVisible)
                            }
                            className="btn-cloud-secondary !min-h-[36px] text-xs !px-3 shrink-0 self-end sm:self-center"
                          >
                            {isVisible ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5 text-amber-700" />
                                <span>Ocultar del mural</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5 text-[#5e9e88]" />
                                <span>Mostrar en mural</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
    </>
  );
};
