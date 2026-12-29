'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Cloud,
  Edit3,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { ToyBlockIcon, ToyPacifierIcon, ToyRattleIcon } from './BabyToyIcons';
import { getThemeAsset } from '@/lib/theme-assets';
import {
  EDIT_STEPS,
  STEPS,
  type RsvpWizardProps,
} from './rsvp/constants';
import { RsvpWizardContext } from './rsvp/RsvpWizardContext';
import { StepAsistencia } from './rsvp/StepAsistencia';
import { StepConfirmacion } from './rsvp/StepConfirmacion';
import { StepDatos } from './rsvp/StepDatos';
import { StepDedicatoria } from './rsvp/StepDedicatoria';
import { StepRegalo } from './rsvp/StepRegalo';
import { useRsvpWizardState } from './rsvp/useRsvpWizardState';

export const RsvpWizard: React.FC<RsvpWizardProps> = (props) => {
  const ctx = useRsvpWizardState(props);
  const {
    group,
    themeVariant,
    shortBabyName,
    isTransitioning,
    step,
    guestName,
    guestPhone,
    setAttending,
    setAlreadyRegisteredByFamily,
    setSelectedMemberIds,
    setConfirmDistinctGuests,
    setShowLookupPanel,
    setLookupPhone,
    setLookupName,
    isEditingExisting,
    websiteTrap,
    setWebsiteTrap,
    draftRestored,
    errorMsg,
    setErrorMsg,
    groupConflict,
    setGroupConflict,
    submitting,
    submittedResult,
    isGroupFull,
    babyProgressPercent,
    exitEditMode,
    runRsvpLookup,
    clearDraftAndReset,
    goToStepWithClouds,
    handleNext,
    handlePrev,
    handleSubmit,
    onBackToIntro,
  } = ctx;

  if (submittedResult) {
    return (
      <RsvpWizardContext.Provider value={ctx}>
        <StepConfirmacion />
      </RsvpWizardContext.Provider>
    );
  }

  const displayedSteps = isEditingExisting ? EDIT_STEPS : STEPS;

  return (
    <RsvpWizardContext.Provider value={ctx}>
    <div className="w-full max-w-3xl mx-auto">
      {/* Encabezado viajero con el bebé sin fondo paseando entre las nubes */}
      <div className="watercolor-card p-4 sm:p-6 mb-5 relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <button
            type="button"
            disabled={isTransitioning}
            onClick={isEditingExisting ? exitEditMode : onBackToIntro}
            className="min-h-[40px] px-3 py-1.5 rounded-full text-xs font-bold text-[#4e677d] hover:text-[#23394d] hover:bg-sky-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isEditingExisting ? 'Salir de edición' : 'Ver presentación'}</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-[#3d7fb4]">
            {isEditingExisting && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                Editando tu inscripción
              </span>
            )}
            <img
              src={getThemeAsset('stork-frame-1.png', themeVariant)}
              alt=""
              aria-hidden="true"
              className="w-11 h-9 object-contain animate-cloud-slow"
            />
            <span>
              {isEditingExisting
                ? `Paso ${step === 4 ? 2 : 1} de 2`
                : `Paso ${step} de 4`}
            </span>
          </div>
        </div>

        {/* Sendero de nubes por donde pasea el bebé */}
        <div className="relative pt-16 pb-2 px-4 sm:px-8">
          <motion.div
            animate={{ left: `calc(${babyProgressPercent}% - 38px)` }}
            transition={{ type: 'spring', stiffness: 75, damping: 22 }}
            className="absolute top-0 w-[76px] h-[60px] pointer-events-none z-10"
            style={{
              left: `calc(${babyProgressPercent}% - 38px)`,
            }}
          >
            <img
              src={getThemeAsset('baby-cloud.png', themeVariant)}
              alt={`Bebé ${shortBabyName} paseando por las nubes`}
              className="w-full h-full object-contain animate-gentle-bob"
            />
          </motion.div>

          <div className="relative h-2 rounded-full bg-sky-100 overflow-hidden">
            <motion.div
              animate={{ width: `${babyProgressPercent}%` }}
              transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
              className="h-full rounded-full bg-gradient-to-r from-[#85bbe6] via-[#5a9fd4] to-[#e9c68a]"
            />
          </div>

          <div
            className={`grid gap-1 mt-3 ${
              isEditingExisting ? 'grid-cols-2' : 'grid-cols-4'
            }`}
          >
            {displayedSteps.map((item, idx) => {
              const isCurrent = item.id === step;
              const isDone = item.id < step;
              const displayNum = isEditingExisting ? idx + 1 : item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id < step && !isTransitioning) {
                      setErrorMsg(null);
                      goToStepWithClouds(item.id);
                    }
                  }}
                  disabled={item.id > step || isTransitioning}
                  className={`flex flex-col items-center text-center gap-1 py-1 rounded-xl transition-colors ${
                    item.id <= step ? 'cursor-pointer' : 'cursor-default opacity-60'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border transition-all ${
                      isCurrent
                        ? 'bg-[#5a9fd4] text-white border-[#5a9fd4] shadow-sm scale-105'
                        : isDone
                          ? 'bg-[#5e9e88] text-white border-[#5e9e88]'
                          : 'bg-white text-[#6c8499] border-sky-200'
                    }`}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5" /> : displayNum}
                  </span>
                  <span
                    className={`text-[11px] sm:text-xs font-bold ${
                      isCurrent ? 'text-[#23394d]' : 'text-[#4e677d]'
                    }`}
                  >
                    {item.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Formulario principal paso a paso */}
      <form onSubmit={handleSubmit} className="watercolor-card p-5 sm:p-8 relative">
        <input
          type="text"
          name="website"
          value={websiteTrap}
          onChange={(e) => setWebsiteTrap(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        {draftRestored && !isEditingExisting && (
          <div className="mb-4 p-3 rounded-2xl bg-sky-50/90 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs text-[#23394d]">
            <span className="font-semibold">
              Recuperamos tu progreso guardado automáticamente.
            </span>
            <button
              type="button"
              onClick={clearDraftAndReset}
              className="font-bold text-[#3d7fb4] hover:underline cursor-pointer"
            >
              Empezar en blanco
            </button>
          </div>
        )}
        <Cloud
          aria-hidden="true"
          className="hidden sm:block absolute top-5 right-6 w-8 h-8 text-sky-200/70 animate-cloud-slow"
        />


        {step === 1 && <StepDatos />}
        {step === 2 && <StepAsistencia />}
        {step === 3 && <StepRegalo />}
        {step === 4 && <StepDedicatoria />}

        {groupConflict && (
          <div
            role="alert"
            className="mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-3 text-left"
          >
            <div className="flex items-start gap-2.5 text-sm text-amber-950">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">
                  {group
                    ? 'Tu familia acaba de registrar cupos en este enlace'
                    : 'Ya encontramos una confirmación con este número'}
                </p>
                <p className="text-xs sm:text-sm text-amber-900">{groupConflict.message}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {groupConflict.code === 'DUPLICATE_PHONE' && (
                <button
                  type="button"
                  onClick={async () => {
                    setGroupConflict(null);
                    setErrorMsg(null);
                    setLookupPhone(guestPhone);
                    setLookupName(guestName);
                    setShowLookupPanel(true);
                    await runRsvpLookup(guestPhone, guestName);
                  }}
                  className="btn-cloud-primary !min-h-[42px] text-xs !px-4"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Abrir y editar mi inscripción existente</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setAttending(true);
                  setAlreadyRegisteredByFamily(true);
                  setSelectedMemberIds([]);
                  setGroupConflict(null);
                  setErrorMsg(null);
                }}
                className={
                  groupConflict.code === 'DUPLICATE_PHONE'
                    ? 'btn-cloud-secondary !min-h-[42px] text-xs !px-4'
                    : 'btn-cloud-primary !min-h-[42px] text-xs !px-4'
                }
              >
                <UserCheck className="w-4 h-4" />
                <span>Cambiar a &ldquo;Ya me anotó un familiar&rdquo; (0 cupos)</span>
              </button>

              {(groupConflict.code === 'GROUP_SEATS_EXCEEDED' ||
                groupConflict.code === 'MEMBERS_ALREADY_CONFIRMED') &&
                !isGroupFull && (
                  <button
                    type="button"
                    onClick={() => {
                      setGroupConflict(null);
                      setErrorMsg(null);
                      goToStepWithClouds(2);
                    }}
                    className="btn-cloud-secondary !min-h-[42px] text-xs !px-4"
                  >
                    <span>Ajustar cupos / integrantes</span>
                  </button>
                )}

              {(groupConflict.code === 'NAME_OVERLAP' ||
                groupConflict.code === 'DUPLICATE_PHONE') &&
                !isGroupFull && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDistinctGuests(true);
                      setGroupConflict(null);
                      setErrorMsg(null);
                    }}
                    className="btn-cloud-secondary !min-h-[42px] text-xs !px-4"
                  >
                    <span>Son personas distintas, confirmar igual</span>
                  </button>
                )}
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-sm font-semibold text-rose-800"
          >
            {errorMsg}
          </div>
        )}

        {/* Controles de navegación */}
        <div className="mt-6 pt-5 border-t border-sky-100 flex items-center justify-between gap-3">
          {step > (isEditingExisting ? 3 : 1) ? (
            <button
              type="button"
              disabled={isTransitioning}
              onClick={handlePrev}
              className="btn-cloud-secondary text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <ToyPacifierIcon className="w-4 h-4 shrink-0" />
              <span>Anterior</span>
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button
              type="button"
              disabled={isTransitioning}
              onClick={handleNext}
              className="btn-cloud-primary text-sm sm:text-base ml-auto"
            >
              <ToyBlockIcon tone="light" className="w-4 h-4 shrink-0" />
              <span>Siguiente nube</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting || isTransitioning}
              className="btn-cloud-primary text-sm sm:text-base ml-auto"
            >
              <ToyRattleIcon tone="light" className="w-4 h-4 shrink-0" />
              <span>
                {submitting
                  ? 'Guardando...'
                  : isEditingExisting
                    ? 'Guardar cambios en mis regalos'
                    : 'Confirmar mi asistencia'}
              </span>
              <Sparkles className="w-4 h-4" />
            </button>
          )}
        </div>
      </form>
    </div>
    </RsvpWizardContext.Provider>
  );
};
