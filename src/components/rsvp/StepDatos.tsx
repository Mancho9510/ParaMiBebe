'use client';

import React from 'react';
import { Baby, Edit3, Lock, ShieldCheck, UserCheck, X } from 'lucide-react';
import { ToyBlockIcon, ToyRattleIcon } from '../BabyToyIcons';
import { EventDateBanner } from '../CalendarEventCard';
import { DuplicateAlertCard, FamilyGroupStatusCard } from './RsvpAlertsAndGroupStatus';
import { useRsvpWizard } from './RsvpWizardContext';

export const StepDatos: React.FC = () => {
  const {
    settings,
    setStep,
    guestName,
    setGuestName,
    guestPhone,
    setGuestPhone,
    setAttending,
    setAlreadyRegisteredByFamily,
    setConfirmDistinctGuests,
    checkingPhoneDuplicate,
    savedToken,
    recognizedRsvp,
    isEditingExisting,
    showLookupPanel,
    setShowLookupPanel,
    lookupPhone,
    setLookupPhone,
    lookupName,
    setLookupName,
    lookupLoading,
    lookupError,
    setLookupError,
    lookupNotice,
    setLookupNotice,
    enterEditMode,
    runRsvpLookup,
  } = useRsvpWizard();

  return (
    <>
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                  ¿Quién nos acompaña hoy?
                </h2>
                <p className="text-sm text-[#4e677d] mt-1">
                  {settings.eventDate
                    ? 'Déjanos tu nombre y tu WhatsApp para enviarte el recordatorio del Baby Shower.'
                    : 'Déjanos tu nombre y tu WhatsApp para enviarte el recordatorio cuando definamos la fecha y el lugar.'}
                </p>
              </div>
              {!showLookupPanel && (
                <button
                  type="button"
                  onClick={() => {
                    setLookupPhone(guestPhone);
                    setLookupName(guestName);
                    setLookupError(null);
                    setLookupNotice(null);
                    setShowLookupPanel(true);
                  }}
                  className="btn-cloud-secondary !min-h-[40px] text-xs !px-3.5 border-emerald-300 bg-emerald-50/85 text-emerald-900 shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#5e9e88]" />
                  <span>¿Ya te inscribiste?</span>
                </button>
              )}
            </div>

            <EventDateBanner settings={settings} />

            {recognizedRsvp && savedToken && !isEditingExisting && (
              <div className="p-4 rounded-2xl bg-emerald-50/95 border border-emerald-300 flex flex-wrap items-center justify-between gap-3 text-left">
                <div className="space-y-0.5 text-xs sm:text-sm text-emerald-950">
                  <p className="font-bold flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#5e9e88] shrink-0" />
                    <span>¡Hola {recognizedRsvp.guestName.split(' ')[0]}! Ya tenemos tu inscripción registrada</span>
                  </p>
                  <p className="text-xs text-emerald-900">
                    Puedes cambiar o agregar más regalos y editar tu dedicatoria sin duplicar tus cupos.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => enterEditMode(recognizedRsvp, savedToken)}
                  className="btn-cloud-primary !min-h-[42px] text-xs !px-4"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Ver / cambiar o agregar regalos</span>
                </button>
              </div>
            )}

            {showLookupPanel && (
              <div className="p-4 rounded-2xl bg-emerald-50/80 border-2 border-emerald-200 space-y-3 text-left">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#5e9e88]" />
                      <span>Mi Inscripción · Cambiar o agregar regalos</span>
                    </p>
                    <p className="text-xs text-emerald-900 mt-0.5">
                      Ingresa el WhatsApp y el nombre con el que te inscribiste para abrir tu registro de forma segura.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLookupPanel(false);
                      setLookupError(null);
                      setLookupNotice(null);
                    }}
                    className="w-8 h-8 rounded-full bg-white border border-emerald-200 flex items-center justify-center text-emerald-900 cursor-pointer shrink-0"
                    aria-label="Cerrar buscador de inscripción"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="tel"
                    inputMode="tel"
                    value={lookupPhone}
                    onChange={(e) => setLookupPhone(e.target.value)}
                    placeholder="Tu WhatsApp (ej: 3105551234)"
                    className="cloud-input !min-h-[44px] text-sm tabular-nums"
                  />
                  <input
                    type="text"
                    value={lookupName}
                    onChange={(e) => setLookupName(e.target.value)}
                    placeholder="Tu nombre completo"
                    className="cloud-input !min-h-[44px] text-sm"
                  />
                </div>

                {lookupError && (
                  <p className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    {lookupError}
                  </p>
                )}

                {lookupNotice && (
                  <div className="text-xs bg-white border border-sky-200 rounded-xl px-3 py-2.5 space-y-2 text-[#23394d]">
                    <p>{lookupNotice.message}</p>
                    {lookupNotice.type === 'confirmed_by_family' && (
                      <button
                        type="button"
                        onClick={() => {
                          setGuestPhone(lookupPhone);
                          setGuestName(lookupName);
                          setAttending(true);
                          setAlreadyRegisteredByFamily(true);
                          setShowLookupPanel(false);
                          setStep(3);
                        }}
                        className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                      >
                        Continuar como &ldquo;Ya me anotó un familiar&rdquo;
                      </button>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={lookupLoading}
                    onClick={() => runRsvpLookup(lookupPhone, lookupName)}
                    className="btn-cloud-primary !min-h-[42px] text-xs !px-4"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{lookupLoading ? 'Buscando…' : 'Abrir mi inscripción'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLookupPanel(false);
                      setLookupError(null);
                      setLookupNotice(null);
                    }}
                    className="btn-cloud-secondary !min-h-[42px] text-xs !px-3"
                  >
                    Soy invitado nuevo
                  </button>
                </div>
              </div>
            )}

            <FamilyGroupStatusCard />

            <div>
              <label
                htmlFor="guestName"
                className="block text-sm font-bold text-[#23394d] mb-1.5"
              >
                Tu nombre completo *
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                  <ToyBlockIcon className="w-5 h-5" />
                </span>
                <input
                  id="guestName"
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => {
                    setGuestName(e.target.value);
                    setConfirmDistinctGuests(false);
                  }}
                  placeholder="Ej: Laura Camila Benítez"
                  className="cloud-input cloud-input-toy"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="guestPhone"
                className="block text-sm font-bold text-[#23394d] mb-1.5"
              >
                Teléfono / WhatsApp *
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                  <ToyRattleIcon className="w-5 h-5" />
                </span>
                <input
                  id="guestPhone"
                  type="tel"
                  inputMode="tel"
                  required
                  value={guestPhone}
                  onChange={(e) => {
                    setGuestPhone(e.target.value);
                    setConfirmDistinctGuests(false);
                  }}
                  placeholder="Ej: 310 555 1234"
                  className="cloud-input cloud-input-toy tabular-nums"
                />
              </div>
              {checkingPhoneDuplicate && (
                <p className="text-[11px] text-[#6c8499] mt-1">
                  Verificando si este número ya tiene una confirmación registrada…
                </p>
              )}
            </div>

            <DuplicateAlertCard mode="step1" />

            <div className="p-3.5 rounded-2xl bg-[#f5faf7] border border-[#5e9e88]/25 flex items-start gap-2.5 text-xs text-[#3b6657]">
              <Lock className="w-4 h-4 text-[#5e9e88] shrink-0 mt-0.5" />
              <span>
                <strong>Privacidad garantizada:</strong> Tu teléfono y datos personales nunca se muestran en la página pública; solo {settings.parentsNames} pueden verlos en su panel privado.
              </span>
            </div>
          </div>
    </>
  );
};
