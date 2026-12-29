'use client';

import React from 'react';
import { Cloud } from 'lucide-react';
import { formatCop } from '@/lib/format';
import { ToyMoonStarIcon, ToyPacifierIcon } from '../BabyToyIcons';
import { DELIVERY_LABELS_SHORT } from './constants';
import { useRsvpWizard } from './RsvpWizardContext';

export const StepDedicatoria: React.FC = () => {
  const {
    group,
    shortBabyName,
    guestName,
    attending,
    alreadyRegisteredByFamily,
    adultsCount,
    childrenCount,
    includeEnvelope,
    customGiftNote,
    dedicationMessage,
    setDedicationMessage,
    publicDisplayAlias,
    setPublicDisplayAlias,
    isEditingExisting,
    editingRsvp,
    basketSummary,
    hasNominalMembers,
    selectedMembersList,
    compiledCompanionsNotes,
    goToStepWithClouds,
  } = useRsvpWizard();

  return (
    <>
          <div className="space-y-5">
            <div>
              <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                Un mensaje de amor para {shortBabyName}
              </h2>
              <p className="text-sm text-[#4e677d] mt-1">
                Escribe una bendición o unas palabras bonitas: tu mensaje aparecerá flotando en una nubecita del Mural de Deseos (y luego los papás podrán imprimirlo como recuerdo).
              </p>
            </div>

            <div>
              <label
                htmlFor="dedicationMessage"
                className="block text-sm font-bold text-[#23394d] mb-1.5"
              >
                Tu mensaje o bendición (opcional)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-3.5">
                  <ToyMoonStarIcon className="w-5 h-5" />
                </span>
                <textarea
                  id="dedicationMessage"
                  rows={4}
                  value={dedicationMessage}
                  onChange={(e) => setDedicationMessage(e.target.value)}
                  placeholder={`Ej: Bienvenido/a ${shortBabyName}, que Dios ilumine siempre cada uno de tus pasos...`}
                  className="cloud-input cloud-input-toy !min-h-[120px] resize-y"
                />
              </div>
            </div>

            {dedicationMessage.trim().length > 0 && (
              <div className="p-4 rounded-2xl bg-sky-50/75 border border-sky-200/80 space-y-3">
                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#23394d]">
                  <Cloud className="w-4 h-4 text-[#5a9fd4] shrink-0 mt-0.5" />
                  <span>
                    <strong>Tu mensaje brillará en el Muro de Deseos en las Nubes.</strong>{' '}
                    Tu teléfono nunca se muestra; si quieres, personaliza cómo quieres firmar tu nubecita:
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="publicDisplayAlias"
                    className="block text-xs font-bold text-[#23394d] mb-1"
                  >
                    Firma en tu nubecita (opcional)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                      <ToyPacifierIcon className="w-5 h-5" />
                    </span>
                    <input
                      id="publicDisplayAlias"
                      type="text"
                      value={publicDisplayAlias}
                      onChange={(e) => setPublicDisplayAlias(e.target.value)}
                      placeholder={`Ej: ${guestName.split(' ')[0] || 'Tía Laura'}`}
                      className="cloud-input cloud-input-toy"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-white border border-sky-100 text-xs sm:text-sm text-[#4e677d] space-y-1">
              <p className="font-bold text-[#23394d]">Resumen de tu confirmación:</p>
              <p>• Nombre: {guestName}</p>
              <p>
                • Asistencia:{' '}
                {alreadyRegisteredByFamily
                  ? 'Sí asistiré (cupo ya registrado por familiar)'
                  : attending
                    ? `Sí asistiré (${adultsCount} adulto${adultsCount === 1 ? '' : 's'}${
                        childrenCount > 0 ? `, ${childrenCount} niño(s)` : ''
                      })`
                    : 'No podré asistir'}
              </p>
              {hasNominalMembers && attending && !alreadyRegisteredByFamily && selectedMembersList.length > 0 && (
                <p>
                  • Integrantes seleccionados:{' '}
                  {selectedMembersList.map((m) => m.name).join(', ')}
                </p>
              )}
              {!hasNominalMembers && compiledCompanionsNotes && !alreadyRegisteredByFamily && (
                <p>• Acompañantes: {compiledCompanionsNotes}</p>
              )}
              <div className="space-y-1">
                <p>• Regalos:</p>
                {isEditingExisting &&
                  editingRsvp &&
                  editingRsvp.confirmedContributions.length > 0 && (
                    <ul className="pl-4 list-disc space-y-0.5 text-emerald-800">
                      {editingRsvp.confirmedContributions.map((c) => (
                        <li key={c.id}>
                          <strong>{c.giftTitle}</strong>
                          {c.category === 'communal' ? `: ${formatCop(c.amount)}` : ''}{' '}
                          (Confirmado por los papás — protegido)
                        </li>
                      ))}
                    </ul>
                  )}
                {basketSummary.totalCount === 0 ? (
                  <p className="pl-3">
                    {isEditingExisting &&
                    editingRsvp &&
                    editingRsvp.confirmedContributions.length > 0
                      ? 'Sin regalos pendientes adicionales'
                      : 'Solo confirmación de asistencia'}
                  </p>
                ) : (
                  <ul className="pl-4 list-disc space-y-0.5">
                    {basketSummary.communalItems.map((item) => (
                      <li key={item.gift.id}>
                        {formatCop(item.primaryAmount)} para <strong>{item.gift.title}</strong> ({DELIVERY_LABELS_SHORT[item.deliveryMethod]})
                        {item.overflowAllocations.map((a) => ` + ${formatCop(a.amount)} para ${a.giftTitle}`).join('')}
                        {item.overflowToEnvelope > 0 ? ` + ${formatCop(item.overflowToEnvelope)} a Lluvia de Sobres` : ''}
                      </li>
                    ))}
                    {basketSummary.individualItems.map((item) => (
                      <li key={item.gift.id}>
                        <strong>{item.gift.title}</strong>
                        {item.quantity > 1 ? ` ×${item.quantity}` : ''} (En persona)
                      </li>
                    ))}
                    {includeEnvelope && <li>Lluvia de Sobres</li>}
                    {basketSummary.hasCustomNote && (
                      <li>Otro detalle: {customGiftNote.trim()}</li>
                    )}
                  </ul>
                )}
              </div>
            </div>
          </div>
    </>
  );
};
