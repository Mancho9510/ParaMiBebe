'use client';

import React from 'react';
import { AlertTriangle, Check, Edit3, UserCheck, Users } from 'lucide-react';
import { useRsvpWizard } from './RsvpWizardContext';

export const FamilyGroupStatusCard: React.FC = () => {
  const {
    group,
    attending,
    alreadyRegisteredByFamily,
    companionNames,
    hasNominalMembers,
    isOpenGroup,
    showGroupAttendees,
    maxSeatsAllowed,
    isGroupFull,
  } = useRsvpWizard();

  const renderFamilyGroupStatusCard = () => {
    if (!group) return null;

    if (group.isOpenGroup && !group.showGroupAttendees) {
      return (
        <div className="p-4 rounded-2xl bg-sky-50/85 border border-sky-200/80 space-y-1.5 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs sm:text-sm font-bold text-[#23394d] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#5a9fd4]" />
              <span>Invitación especial · {group.groupName}</span>
            </p>
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-sky-200 text-xs font-bold text-[#3d7fb4] tabular-nums">
              Máximo {maxSeatsAllowed} {maxSeatsAllowed === 1 ? 'persona' : 'personas'} por registro
            </span>
          </div>
          <p className="text-xs text-[#4e677d] leading-snug">
            Esta es una invitación personal. Tu asistencia y cualquier detalle que elijas se mantienen privados frente a otros invitados.
          </p>
        </div>
      );
    }

    return (
      <div className="p-4 rounded-2xl bg-sky-50/85 border border-sky-200/80 space-y-2.5 text-left">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs sm:text-sm font-bold text-[#23394d] flex flex-wrap items-center gap-1.5">
            <Users className="w-4 h-4 text-[#5a9fd4]" />
            <span>Grupo: {group.groupName}</span>
            {group.superGroup && (
              <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[10px] font-bold text-[#3d7fb4]">
                Súper Familia: {group.superGroup.name}
              </span>
            )}
          </p>
          {group.isOpenGroup ? (
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-sky-200 text-xs font-bold text-[#3d7fb4] tabular-nums">
              Grupo libre · máx. {maxSeatsAllowed} por registro
            </span>
          ) : (
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-sky-200 text-xs font-bold text-[#3d7fb4] tabular-nums">
              {group.confirmedSeatsCount} de {group.reservedSeats} cupos anotados
              {group.remainingSeats > 0
                ? ` · quedan ${group.remainingSeats}`
                : ' · ¡completo!'}
            </span>
          )}
        </div>

        {!group.showGroupAttendees ? (
          <p className="text-xs text-[#4e677d] leading-snug">
            Tienes <strong>{group.reservedSeats} cupos reservados</strong> en este grupo. La lista de otros asistentes es privada.
          </p>
        ) : (
          <>
            {hasNominalMembers && group.members.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#3d7fb4]">
                  Integrantes de la invitación ({group.members.filter((m) => Boolean(m.confirmedByFirstName)).length}/{group.members.length} confirmados):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {group.members.map((member) => {
                    const confirmedBy = member.confirmedByFirstName;
                    return (
                      <span
                        key={member.id}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          confirmedBy
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-white text-[#4e677d] border-sky-200'
                        }`}
                      >
                        {confirmedBy ? (
                          <>
                            <Check className="w-3 h-3 text-[#5e9e88]" />
                            <span>
                              {member.name} (por {confirmedBy})
                            </span>
                          </>
                        ) : (
                          <span>○ {member.name}</span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {group.confirmedEntries.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#3d7fb4]">
                  Personas de tu grupo ya registradas con este enlace:
                </p>
                <ul className="space-y-1 text-xs text-[#23394d]">
                  {group.confirmedEntries.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center gap-1.5 bg-white/80 px-3 py-1.5 rounded-xl border border-sky-100"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-[#5e9e88] shrink-0" />
                      {!entry.attending ? (
                        <span>
                          <strong>{entry.primaryFirstName}</strong> indicó que no podrá asistir
                        </span>
                      ) : entry.alreadyRegisteredByFamily || entry.seatsCount === 0 ? (
                        <span>
                          <strong>{entry.primaryFirstName}</strong> confirmó aparte (cupo ya contado)
                        </span>
                      ) : (
                        <span>
                          <strong>{entry.primaryFirstName}</strong> anotó{' '}
                          <strong>
                            {entry.seatsCount} cupo{entry.seatsCount === 1 ? '' : 's'}
                          </strong>
                          {entry.companionNames.length > 0 && (
                            <span className="text-[#4e677d]">
                              {' '}
                              (con {entry.companionNames.join(', ')})
                            </span>
                          )}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                {!group.isOpenGroup && (
                  <p className="text-[11px] text-[#4e677d] leading-snug pt-0.5">
                    {isGroupFull
                      ? 'Todos los cupos de este grupo ya están cubiertos. Puedes continuar con "Ya me anotó un familiar" para dejar tu mensaje en las nubes o tu regalo sin duplicar personas.'
                      : '¿Ya apareces en la lista? Igual puedes llenar tus datos: en el paso 2 elige "Ya me anotó un familiar" para dejar tu mensaje en las nubes o tu regalo sin duplicar tu cupo.'}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#4e677d] leading-snug">
                {group.isOpenGroup
                  ? `Puedes confirmar hasta ${maxSeatsAllowed} persona(s). Quienes confirmen en este enlace aparecerán aquí para coordinar entre ustedes.`
                  : `Tienen ${group.reservedSeats} cupos sugeridos. Si anotas a varios familiares aquí, los demás verán sus nombres al abrir este mismo enlace.`}
              </p>
            )}
          </>
        )}

        {group.superGroup &&
          group.superGroup.shareAttendees &&
          group.superGroup.siblingFamilies.length > 0 && (
            <details className="pt-2 border-t border-sky-200/70">
              <summary className="text-xs font-bold text-[#3d7fb4] cursor-pointer select-none">
                Otras familias de {group.superGroup.name} ({group.superGroup.siblingFamilies.length})
              </summary>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {group.superGroup.siblingFamilies.map((sib) => (
                  <div
                    key={sib.slug}
                    className="p-2.5 rounded-xl bg-white/85 border border-sky-100 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#23394d] truncate">
                        {sib.groupName}
                      </span>
                      <span className="text-[10px] font-bold text-[#3d7fb4] tabular-nums shrink-0">
                        {sib.isOpenGroup
                          ? `${sib.confirmedSeatsCount} conf.`
                          : `${sib.confirmedSeatsCount}/${sib.reservedSeats}`}
                      </span>
                    </div>
                    {sib.confirmedFirstNames.length > 0 ? (
                      <p className="text-[11px] text-[#3b6657]">
                        ✓ {sib.confirmedFirstNames.join(', ')}
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#6c8499]">Aún sin confirmar</p>
                    )}
                  </div>
                ))}
              </div>
            </details>
          )}
      </div>
    );
  };
  return renderFamilyGroupStatusCard();
};

export const DuplicateAlertCard: React.FC<{ mode: 'step1' | 'step2' }> = ({ mode }) => {
  const {
    group,
    guestName,
    guestPhone,
    attending,
    setAttending,
    alreadyRegisteredByFamily,
    setAlreadyRegisteredByFamily,
    setSelectedMemberIds,
    confirmDistinctGuests,
    setConfirmDistinctGuests,
    adultsCount,
    childrenCount,
    phoneDuplicate,
    setShowLookupPanel,
    setLookupPhone,
    setLookupName,
    phoneLookupResult,
    setErrorMsg,
    enterEditMode,
    hasNominalMembers,
    nameOverlaps,
  } = useRsvpWizard();

  const renderDuplicateAlert = (mode: 'step1' | 'step2') => {
    if (!attending || alreadyRegisteredByFamily) return null;

    // Prioridad 1: reconocimiento inteligente de invitado ya registrado via /api/public/rsvp/lookup
    if (
      mode === 'step1' &&
      phoneLookupResult?.found &&
      phoneLookupResult.matchType === 'own_rsvp'
    ) {
      if (
        !phoneLookupResult.requiresNameVerification &&
        phoneLookupResult.rsvp &&
        phoneLookupResult.guestToken
      ) {
        const existing = phoneLookupResult.rsvp;
        const giftsCount =
          existing.pendingContributions.length + existing.confirmedContributions.length;
        return (
          <div className="p-4 rounded-2xl bg-emerald-50/95 border border-emerald-300 space-y-3 text-left">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-emerald-950">
              <UserCheck className="w-5 h-5 text-[#5e9e88] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">
                  ¡Hola {existing.guestName.split(' ')[0]}! Ya encontramos tu inscripción registrada
                </p>
                <p className="text-xs text-emerald-900">
                  {existing.attending
                    ? existing.alreadyRegisteredByFamily
                      ? 'Asistencia confirmada (cupo anotado por familiar)'
                      : `Asistencia confirmada (${existing.adultsCount} adulto${existing.adultsCount === 1 ? '' : 's'}${existing.childrenCount > 0 ? `, ${existing.childrenCount} niño${existing.childrenCount === 1 ? '' : 's'}` : ''})`
                    : 'Registraste que no podrás asistir'}
                  {giftsCount > 0 ? ` · ${giftsCount} regalo${giftsCount === 1 ? '' : 's'} en tu registro` : ''}.
                </p>
                <p className="text-xs text-emerald-900">
                  No necesitas volver a inscribirte. Puedes cambiar o agregar más regalos y editar tu mensaje directamente:
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => enterEditMode(existing, phoneLookupResult.guestToken!)}
                className="btn-cloud-primary !min-h-[42px] text-xs sm:text-sm !px-4"
              >
                <Edit3 className="w-4 h-4" />
                <span>Ver / cambiar o agregar más regalos</span>
              </button>

              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/85 border border-emerald-200 text-xs font-semibold text-[#23394d] cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmDistinctGuests}
                  onChange={(e) => {
                    setConfirmDistinctGuests(e.target.checked);
                    if (e.target.checked) setErrorMsg(null);
                  }}
                  className="w-4 h-4 accent-[#5a9fd4]"
                />
                <span>Estoy registrando a otra persona sin celular propio</span>
              </label>
            </div>
          </div>
        );
      }

      return (
        <div className="p-4 rounded-2xl bg-amber-50/95 border border-amber-300 space-y-3 text-left">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">¡Este WhatsApp ya tiene una inscripción registrada!</p>
              <p className="text-xs text-amber-900">
                Por tu privacidad, escribe arriba el <strong>nombre completo</strong> con el que te registraste para abrir tu inscripción y cambiar o agregar regalos sin duplicarte.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLookupPhone(guestPhone);
                setLookupName(guestName);
                setShowLookupPanel(true);
              }}
              className="btn-cloud-secondary !min-h-[40px] text-xs !px-3.5 bg-white border-emerald-300 text-emerald-900"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#5e9e88]" />
              <span>Abrir mi inscripción</span>
            </button>

            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/85 border border-amber-200 text-xs font-semibold text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmDistinctGuests}
                onChange={(e) => {
                  setConfirmDistinctGuests(e.target.checked);
                  if (e.target.checked) setErrorMsg(null);
                }}
                className="w-4 h-4 accent-[#5a9fd4]"
              />
              <span>Estoy registrando a otra persona sin celular propio</span>
            </label>
          </div>
        </div>
      );
    }

    const nameMatches: string[] = [];
    if (group && !hasNominalMembers) {
      if (nameOverlaps.matchedSelf) {
        nameMatches.push(
          `${guestName.trim()} (ya aparece en el registro de ${nameOverlaps.matchedSelf.entryFirstName})`,
        );
      }
      if (mode === 'step2') {
        for (const comp of nameOverlaps.matchedCompanions) {
          nameMatches.push(
            `${comp.name} (ya aparece en el registro de ${comp.entryFirstName})`,
          );
        }
      }
    }

    const showPhoneMatch = Boolean(phoneDuplicate);
    if (nameMatches.length === 0 && !showPhoneMatch) return null;

    const phoneMessage = phoneDuplicate
      ? phoneDuplicate.scope === 'same_group' && phoneDuplicate.matchedByFirstName
        ? `El número de WhatsApp ingresado ya tiene una confirmación registrada en este grupo (por ${phoneDuplicate.matchedByFirstName}).`
        : 'El número de WhatsApp ingresado ya tiene una confirmación de asistencia registrada.'
      : null;

    return (
      <div className="p-4 rounded-2xl bg-amber-50/95 border border-amber-300 space-y-3 text-left">
        <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">
              {showPhoneMatch && nameMatches.length === 0
                ? '¡Este teléfono ya tiene una confirmación!'
                : '¡Posible cruce detectado!'}
            </p>
            {phoneMessage && (
              <p className="text-xs text-amber-900">{phoneMessage}</p>
            )}
            {nameMatches.length > 0 && (
              <p className="text-xs text-amber-900">
                Ya vemos anotado a: <strong>{nameMatches.join(' · ')}</strong>.
              </p>
            )}
            <p className="text-xs text-amber-900">
              ¿Ya estás incluido/a en esos cupos?
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAttending(true);
              setAlreadyRegisteredByFamily(true);
              setSelectedMemberIds([]);
              setConfirmDistinctGuests(false);
              setErrorMsg(null);
            }}
            className="btn-cloud-secondary !min-h-[40px] text-xs !px-3.5 bg-white border-emerald-300 text-emerald-800"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#5e9e88]" />
            <span>Sí, ya estoy incluido/a (0 cupos extra)</span>
          </button>

          {mode === 'step2' && (
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/80 border border-amber-200 text-xs font-semibold text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmDistinctGuests}
                onChange={(e) => {
                  setConfirmDistinctGuests(e.target.checked);
                  if (e.target.checked) setErrorMsg(null);
                }}
                className="w-4 h-4 accent-[#5a9fd4]"
              />
              <span>Confirmo que son personas distintas</span>
            </label>
          )}
        </div>
      </div>
    );
  };
  return renderDuplicateAlert(mode);
};
