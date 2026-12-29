'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { MATCH_BASIS_BADGE } from './constants';
import { useAdminInvitees } from './AdminInviteesContext';

export const InviteesSummaryAndDuplicates: React.FC = () => {
  const {
    invitees,
    fullName,
    duplicates,
    stats,
    handlePatchInvitee,
    handleDeleteInvitee,
  } = useAdminInvitees();

  return (
    <>
      {/* Resumen de envíos */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="watercolor-card p-4">
          <p className="text-xs font-semibold text-[#6c8499]">Lista total (Papá + Mamá)</p>
          <p className="font-storybook text-3xl font-bold text-[#23394d] tabular-nums mt-0.5">
            {stats.total}
          </p>
        </div>
        <div className="watercolor-card p-4">
          <p className="text-xs font-semibold text-[#6c8499]">Pendientes por enviar</p>
          <p className="font-storybook text-3xl font-bold text-[#3d7fb4] tabular-nums mt-0.5">
            {stats.draft}
          </p>
        </div>
        <div className="watercolor-card p-4">
          <p className="text-xs font-semibold text-[#6c8499]">Probados</p>
          <p className="font-storybook text-3xl font-bold text-[#b87f35] tabular-nums mt-0.5">
            {stats.tested}
          </p>
        </div>
        <div className="watercolor-card p-4">
          <p className="text-xs font-semibold text-[#6c8499]">Enviados</p>
          <p className="font-storybook text-3xl font-bold text-[#5e9e88] tabular-nums mt-0.5">
            {stats.sent}
          </p>
        </div>
      </div>

      {/* Alertas de duplicados entre lista de Papá, lista de Mamá y RSVPs */}
      {duplicates.length > 0 && (
        <div className="watercolor-card p-5 border-amber-300 bg-amber-50/75 space-y-3">
          <div className="flex items-center gap-2 text-amber-950">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <h3 className="font-storybook text-xl font-bold">
                Posibles invitados repetidos ({duplicates.length})
              </h3>
              <p className="text-xs text-amber-900">
                Priorizamos coincidencias por <strong>número de teléfono normalizado</strong> (evitando falsos positivos como &ldquo;Jhon&rdquo; vs &ldquo;Jhonatan&rdquo; o dos personas llamadas &ldquo;Juan&rdquo; con distinto celular).
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {duplicates.map((dup) => {
              const invA = invitees.find((i) => i.id === dup.inviteeIdA) ?? null;
              const invB = dup.inviteeIdB
                ? invitees.find((i) => i.id === dup.inviteeIdB) ?? null
                : null;
              const basisMeta = MATCH_BASIS_BADGE[dup.matchBasis];
              const targetIdToDismiss = dup.inviteeIdB || dup.rsvpId;
              return (
                <div
                  key={dup.id}
                  className="p-3 rounded-2xl bg-white/95 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-[#23394d]"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full border text-[10px] font-bold ${basisMeta.badgeClass}`}
                    >
                      {basisMeta.label}
                    </span>
                    <span className="font-semibold">{dup.message}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {invA && invB && (
                      <button
                        type="button"
                        onClick={() => handleDeleteInvitee(invA.id, invA.fullName)}
                        className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold hover:bg-rose-100 cursor-pointer"
                      >
                        Eliminar a {invA.fullName.split(' ')[0]}
                      </button>
                    )}
                    {invB && (
                      <button
                        type="button"
                        onClick={() => handleDeleteInvitee(invB.id, invB.fullName)}
                        className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold hover:bg-rose-100 cursor-pointer"
                      >
                        Eliminar a {invB.fullName.split(' ')[0]}
                      </button>
                    )}
                    {targetIdToDismiss && (
                      <button
                        type="button"
                        onClick={() =>
                          handlePatchInvitee(dup.inviteeIdA, {
                            dismissedDuplicateOf: targetIdToDismiss,
                          })
                        }
                        className="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#3d7fb4] font-bold hover:bg-sky-100 cursor-pointer"
                      >
                        Son personas distintas
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

    </>
  );
};
