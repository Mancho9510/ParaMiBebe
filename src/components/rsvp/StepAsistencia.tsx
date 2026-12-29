'use client';

import React from 'react';
import { Baby, Check, Info, Minus, Plus, UserCheck, Users } from 'lucide-react';
import { ToyMoonStarIcon, ToyRattleIcon, ToyStackingRingsIcon } from '../BabyToyIcons';
import { EventDateBanner } from '../CalendarEventCard';
import { DuplicateAlertCard, FamilyGroupStatusCard } from './RsvpAlertsAndGroupStatus';
import { useRsvpWizard } from './RsvpWizardContext';

export const StepAsistencia: React.FC = () => {
  const {
    settings,
    group,
    attending,
    setAttending,
    alreadyRegisteredByFamily,
    setAlreadyRegisteredByFamily,
    selectedMemberIds,
    setSelectedMemberIds,
    setConfirmDistinctGuests,
    adultsCount,
    setAdultsCount,
    childrenCount,
    setChildrenCount,
    companionNames,
    setCompanionNames,
    extraCompanionsNote,
    setExtraCompanionsNote,
    setErrorMsg,
    hasNominalMembers,
    isOpenGroup,
    maxSeatsAllowed,
    isGroupFull,
    hasPhoneDuplicate,
    companionsNeeded,
  } = useRsvpWizard();

  return (
    <>
          <div className="space-y-5">
            <div>
              <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                Tu asistencia al Baby Shower
              </h2>
              <p className="text-sm text-[#4e677d] mt-1">
                Cuéntanos si podrás acompañarnos presencialmente y quiénes irán contigo.
              </p>
            </div>

            <EventDateBanner settings={settings} />

            <FamilyGroupStatusCard />

            <div
              className={`grid grid-cols-1 gap-3 ${
                (group && !isOpenGroup && group.confirmedSeatsCount > 0) ||
                hasPhoneDuplicate ||
                alreadyRegisteredByFamily
                  ? 'sm:grid-cols-3'
                  : 'sm:grid-cols-2'
              }`}
            >
              <button
                type="button"
                disabled={isGroupFull}
                onClick={() => {
                  if (isGroupFull) return;
                  setAttending(true);
                  setAlreadyRegisteredByFamily(false);
                  setErrorMsg(null);
                }}
                className={`min-h-[68px] p-4 rounded-2xl border text-left transition-all ${
                  isGroupFull
                    ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                    : attending && !alreadyRegisteredByFamily
                      ? 'bg-sky-50 border-[#5a9fd4] ring-2 ring-[#5a9fd4]/25 cursor-pointer active:scale-[0.98]'
                      : 'bg-white border-sky-100 hover:border-sky-300 cursor-pointer active:scale-[0.98]'
                }`}
              >
                <p className="text-base font-bold text-[#23394d] flex items-center gap-2">
                  <ToyRattleIcon className="w-5 h-5 shrink-0" />
                  <span>{isGroupFull ? 'Cupos completos' : '¡Sí, allí estaremos!'}</span>
                </p>
                <p className="text-xs text-[#4e677d] mt-1">
                  {isGroupFull
                    ? `Los ${group?.reservedSeats ?? 0} cupos de tu grupo ya fueron anotados.`
                    : 'Anotar mi asistencia (y la de mis acompañantes si aplica).'}
                </p>
              </button>

              {((group && !isOpenGroup && group.confirmedSeatsCount > 0) ||
                hasPhoneDuplicate ||
                alreadyRegisteredByFamily) && (
                <button
                  type="button"
                  onClick={() => {
                    setAttending(true);
                    setAlreadyRegisteredByFamily(true);
                    setErrorMsg(null);
                  }}
                  className={`min-h-[68px] p-4 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                    alreadyRegisteredByFamily
                      ? 'bg-[#f5faf7] border-[#5e9e88] ring-2 ring-[#5e9e88]/25'
                      : 'bg-white border-sky-100 hover:border-sky-300'
                  }`}
                >
                  <p className="text-base font-bold text-[#23394d] flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-[#5e9e88] shrink-0" />
                    <span>Ya me anotó un familiar</span>
                  </p>
                  <p className="text-xs text-[#4e677d] mt-1">
                    No suma cupos extra; ideal para dejar tu mensaje o regalo propio.
                  </p>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setAttending(false);
                  setAlreadyRegisteredByFamily(false);
                  setErrorMsg(null);
                }}
                className={`min-h-[68px] p-4 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                  !attending
                    ? 'bg-[#fbf5ea] border-[#d8a35d] ring-2 ring-[#d8a35d]/25'
                    : 'bg-white border-sky-100 hover:border-sky-300'
                }`}
              >
                <p className="text-base font-bold text-[#23394d] flex items-center gap-2">
                  <ToyMoonStarIcon className="w-5 h-5 shrink-0" />
                  <span>No podré asistir</span>
                </p>
                <p className="text-xs text-[#4e677d] mt-1">
                  Pero igual quiero enviar un mensaje o un detalle.
                </p>
              </button>
            </div>

            {attending && !alreadyRegisteredByFamily && hasNominalMembers && group && (
              <div className="space-y-4 pt-2">
                <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 space-y-3">
                  <div>
                    <p className="text-sm font-bold text-[#23394d]">
                      Marca quiénes asisten de {group.groupName}
                    </p>
                    <p className="text-xs text-[#4e677d]">
                      Quienes ya confirmó otro familiar aparecen bloqueados para evitar registros duplicados.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {group.members.map((member) => {
                      const confirmedBy = member.confirmedByFirstName;
                      const isChecked = Boolean(confirmedBy) || selectedMemberIds.includes(member.id);
                      return (
                        <button
                          key={member.id}
                          type="button"
                          disabled={Boolean(confirmedBy)}
                          onClick={() => {
                            if (confirmedBy) return;
                            setSelectedMemberIds((prev) =>
                              prev.includes(member.id)
                                ? prev.filter((id) => id !== member.id)
                                : [...prev, member.id],
                            );
                            setErrorMsg(null);
                          }}
                          className={`min-h-[54px] px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all ${
                            confirmedBy
                              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 opacity-85 cursor-not-allowed'
                              : isChecked
                                ? 'bg-white border-[#5a9fd4] ring-2 ring-[#5a9fd4]/20 text-[#23394d] cursor-pointer active:scale-[0.98]'
                                : 'bg-white/85 border-sky-100 hover:border-sky-300 text-[#23394d] cursor-pointer active:scale-[0.98]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                                confirmedBy
                                  ? 'bg-[#5e9e88] border-[#5e9e88] text-white'
                                  : isChecked
                                    ? 'bg-[#5a9fd4] border-[#5a9fd4] text-white'
                                    : 'bg-white border-sky-300'
                              }`}
                            >
                              {isChecked && <Check className="w-3.5 h-3.5" />}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate">{member.name}</p>
                              <p className="text-[11px] text-[#4e677d]">
                                {confirmedBy
                                  ? `Ya confirmado por ${confirmedBy}`
                                  : member.role === 'child'
                                    ? 'Niño/a'
                                    : 'Adulto'}
                              </p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <DuplicateAlertCard mode="step2" />

                <div>
                  <label
                    htmlFor="extraCompanionsNote"
                    className="block text-sm font-bold text-[#23394d] mb-1.5"
                  >
                    Nota adicional sobre tu asistencia (opcional)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                      <ToyStackingRingsIcon className="w-5 h-5" />
                    </span>
                    <input
                      id="extraCompanionsNote"
                      type="text"
                      value={extraCompanionsNote}
                      onChange={(e) => setExtraCompanionsNote(e.target.value)}
                      placeholder="Ej: Llegamos tipo 4pm"
                      className="cloud-input cloud-input-toy"
                    />
                  </div>
                </div>
              </div>
            )}

            {attending && !alreadyRegisteredByFamily && !hasNominalMembers && (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl bg-white border border-sky-100 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#23394d] flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-[#5a9fd4]" />
                        <span>Adultos</span>
                      </p>
                      <p className="text-xs text-[#4e677d]">Incluyéndote a ti</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAdultsCount((c) => Math.max(1, c - 1))}
                        aria-label="Restar un adulto"
                        className="w-11 h-11 rounded-full border border-sky-200 bg-sky-50/70 flex items-center justify-center text-[#23394d] active:scale-95 cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-7 text-center text-lg font-bold tabular-nums text-[#23394d]">
                        {adultsCount}
                      </span>
                      <button
                        type="button"
                        disabled={
                          Boolean(group && adultsCount + childrenCount >= maxSeatsAllowed) ||
                          adultsCount >= 15
                        }
                        onClick={() =>
                          setAdultsCount((c) => {
                            const maxTotal = group ? maxSeatsAllowed : 15;
                            if (c + childrenCount >= maxTotal) return c;
                            return Math.min(15, c + 1);
                          })
                        }
                        aria-label="Sumar un adulto"
                        className="w-11 h-11 rounded-full border border-sky-200 bg-sky-50/70 flex items-center justify-center text-[#23394d] active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-sky-100 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#23394d] flex items-center gap-1.5">
                        <Baby className="w-4 h-4 text-[#d8a35d]" />
                        <span>Niños</span>
                      </p>
                      <p className="text-xs text-[#4e677d]">Pequeños acompañantes</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setChildrenCount((c) => Math.max(0, c - 1))}
                        aria-label="Restar un niño"
                        className="w-11 h-11 rounded-full border border-sky-200 bg-sky-50/70 flex items-center justify-center text-[#23394d] active:scale-95 cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-7 text-center text-lg font-bold tabular-nums text-[#23394d]">
                        {childrenCount}
                      </span>
                      <button
                        type="button"
                        disabled={
                          Boolean(group && adultsCount + childrenCount >= maxSeatsAllowed) ||
                          childrenCount >= 15
                        }
                        onClick={() =>
                          setChildrenCount((c) => {
                            const maxTotal = group ? maxSeatsAllowed : 15;
                            if (adultsCount + c >= maxTotal) return c;
                            return Math.min(15, c + 1);
                          })
                        }
                        aria-label="Sumar un niño"
                        className="w-11 h-11 rounded-full border border-sky-200 bg-sky-50/70 flex items-center justify-center text-[#23394d] active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {group && adultsCount + childrenCount >= maxSeatsAllowed && (
                  <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-[#23394d] flex items-start gap-2">
                    <Info className="w-4 h-4 text-[#5a9fd4] shrink-0 mt-0.5" />
                    <span>
                      {isOpenGroup ? (
                        <>
                          Este enlace permite confirmar máximo{' '}
                          <strong>
                            {maxSeatsAllowed} {maxSeatsAllowed === 1 ? 'persona' : 'personas'}
                          </strong>{' '}
                          por registro.
                        </>
                      ) : (
                        <>
                          Alcanzaste el máximo de{' '}
                          <strong>
                            {maxSeatsAllowed} cupo{maxSeatsAllowed === 1 ? '' : 's'} restante{maxSeatsAllowed === 1 ? '' : 's'}
                          </strong>{' '}
                          disponible{maxSeatsAllowed === 1 ? '' : 's'} para {group.groupName}.
                        </>
                      )}
                    </span>
                  </div>
                )}

                {companionsNeeded > 0 && (
                  <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-200/75 space-y-3">
                    <div>
                      <p className="text-sm font-bold text-[#23394d]">
                        Nombres de las {companionsNeeded} persona{companionsNeeded === 1 ? '' : 's'} que anotaste contigo
                      </p>
                      <p className="text-xs text-[#4e677d]">
                        Así los demás de tu familia sabrán exactamente quiénes ya quedaron anotados en este enlace.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {companionNames.map((name, idx) => {
                        const isAdult = idx < adultsCount - 1;
                        return (
                          <div key={idx} className="relative">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                              <ToyStackingRingsIcon className="w-4 h-4" />
                            </span>
                            <input
                              type="text"
                              value={name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCompanionNames((prev) =>
                                  prev.map((item, i) => (i === idx ? val : item)),
                                );
                                setConfirmDistinctGuests(false);
                              }}
                              placeholder={
                                isAdult
                                  ? `Nombre acompañante adulto ${idx + 1}`
                                  : `Nombre niño/a ${idx - (adultsCount - 1) + 1}`
                              }
                              className="cloud-input cloud-input-toy !min-h-[44px] text-sm"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <DuplicateAlertCard mode="step2" />

                <div>
                  <label
                    htmlFor="extraCompanionsNote"
                    className="block text-sm font-bold text-[#23394d] mb-1.5"
                  >
                    Nota adicional sobre tu asistencia (opcional)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                      <ToyStackingRingsIcon className="w-5 h-5" />
                    </span>
                    <input
                      id="extraCompanionsNote"
                      type="text"
                      value={extraCompanionsNote}
                      onChange={(e) => setExtraCompanionsNote(e.target.value)}
                      placeholder="Ej: Llegamos tipo 4pm"
                      className="cloud-input cloud-input-toy"
                    />
                  </div>
                </div>
              </div>
            )}

            {alreadyRegisteredByFamily && (
              <div className="p-4 rounded-2xl bg-[#f5faf7] border border-[#5e9e88]/30 text-xs sm:text-sm text-[#3b6657]">
                ¡Perfecto! Tu cupo no se duplicará. En los siguientes pasos puedes elegir un regalo aparte si lo deseas y dejar tu propio mensaje en una nubecita del muro.
              </div>
            )}
          </div>
    </>
  );
};
