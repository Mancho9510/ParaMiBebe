'use client';

import React from 'react';
import { Check, CheckCircle2, ShieldCheck, ShoppingBag, UserCheck, X } from 'lucide-react';
import { formatCop } from '@/lib/format';
import { ToyBlockIcon, ToyBottleIcon, ToyRockingHorseIcon, ToyStackingRingsIcon } from '../BabyToyIcons';
import { EventDateBanner } from '../CalendarEventCard';
import { GroupPoolSection } from '../GroupPoolSection';
import { SandPaintedGiftCard } from '../SandPaintedGiftCard';
import { MAX_BASKET_ITEMS, DELIVERY_LABELS_SHORT, type GiftTab } from './constants';
import { StepRegaloIndividualYOtros } from './StepRegaloIndividualYOtros';
import { useRsvpWizard } from './RsvpWizardContext';

export const StepRegalo: React.FC = () => {
  const {
    settings,
    group,
    onRefreshData,
    themeVariant,
    shortBabyName,
    guestName,
    guestPhone,
    attending,
    alreadyRegisteredByFamily,
    adultsCount,
    childrenCount,
    activeGiftTab,
    setActiveGiftTab,
    communalCart,
    includeEnvelope,
    setIncludeEnvelope,
    customGiftNote,
    setCustomGiftNote,
    onlyAttendingNoGift,
    setOnlyAttendingNoGift,
    isEditingExisting,
    editingRsvp,
    setErrorMsg,
    communalFilter,
    setCommunalFilter,
    communalGifts,
    filteredCommunalGifts,
    basketSummary,
    addCommunalGift,
    removeCommunalGift,
    updateCommunalGiftEntry,
    setIndividualGiftQty,
  } = useRsvpWizard();

  return (
    <>
          <div className="space-y-5">
            <div>
              <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                {isEditingExisting
                  ? 'Cambia o agrega tus regalos'
                  : 'Mesa de Regalos (100% opcional)'}
              </h2>
              <p className="text-sm text-[#4e677d] mt-1 leading-relaxed">
                {isEditingExisting
                  ? 'Puedes modificar o quitar tus regalos pendientes y sumar nuevos detalles. Tus regalos ya confirmados por los papás permanecen intactos.'
                  : settings.giftGratitudeNote ||
                    `Tu presencia y tu cariño son el regalo más grande para ${shortBabyName}. Si deseas sumar un granito de arena —sea cual sea el monto o detalle— lo recibimos con el corazón agradecido; cada gesto es una enorme bendición para nuestra familia.`}
              </p>
            </div>

            {isEditingExisting && editingRsvp && (
              <div className="space-y-3">
                <EventDateBanner settings={settings} />

                <div className="p-4 rounded-2xl bg-sky-50/85 border border-sky-200/80 text-left space-y-1 text-xs sm:text-sm text-[#23394d]">
                  <p className="font-bold flex flex-wrap items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#5a9fd4] shrink-0" />
                    <span>{editingRsvp.guestName}</span>
                    {editingRsvp.groupName && (
                      <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[10px] font-bold text-[#3d7fb4]">
                        {editingRsvp.groupName}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-[#4e677d]">
                    Asistencia registrada:{' '}
                    <strong>
                      {editingRsvp.alreadyRegisteredByFamily
                        ? 'Sí asistiré (cupo ya anotado por familiar)'
                        : editingRsvp.attending
                          ? `Sí asistiré (${editingRsvp.adultsCount} adulto${editingRsvp.adultsCount === 1 ? '' : 's'}${editingRsvp.childrenCount > 0 ? `, ${editingRsvp.childrenCount} niño${editingRsvp.childrenCount === 1 ? '' : 's'}` : ''})`
                          : 'No podré asistir'}
                    </strong>
                    . Si necesitas cambiar tus cupos o asistencia, avísale a los papás por WhatsApp.
                  </p>
                </div>

                {editingRsvp.confirmedContributions.length > 0 && (
                  <div className="p-4 rounded-2xl bg-emerald-50/90 border border-emerald-300 text-left space-y-2">
                    <p className="text-xs sm:text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#5e9e88] shrink-0" />
                      <span>
                        Aportes ya confirmados por los papás ({editingRsvp.confirmedContributions.length}) — protegidos
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {editingRsvp.confirmedContributions.map((c) => (
                        <span
                          key={c.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-xs font-bold text-emerald-900"
                        >
                          <Check className="w-3 h-3 text-[#5e9e88]" />
                          <span>
                            {c.giftTitle}
                            {c.category === 'communal' ? `: ${formatCop(c.amount)}` : ''}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {group?.showGroupGiftActivity && (
              <GroupPoolSection
                group={group}
                settings={settings}
                availableCommunalGifts={communalGifts.filter((g) => g.remainingAmount > 0)}
                defaultMemberName={guestName}
                defaultMemberPhone={guestPhone}
                onRefreshData={onRefreshData}
              />
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                {
                  id: 'communal' as GiftTab,
                  label: 'Regalo Comunitario',
                  sub: 'Granito de arena',
                  countLabel:
                    basketSummary.communalItems.length > 0
                      ? `${basketSummary.communalItems.length}`
                      : null,
                  Icon: ToyStackingRingsIcon,
                },
                {
                  id: 'individual' as GiftTab,
                  label: 'Regalo Individual',
                  sub: 'Lista sugerida',
                  countLabel:
                    basketSummary.individualUnitsCount > 0
                      ? `${basketSummary.individualUnitsCount}`
                      : null,
                  Icon: ToyBlockIcon,
                },
                {
                  id: 'envelope' as GiftTab,
                  label: 'Lluvia de Sobres',
                  sub: 'Aporte libre',
                  countLabel: includeEnvelope ? '✓' : null,
                  Icon: ToyBottleIcon,
                },
                {
                  id: 'other' as GiftTab,
                  label: 'Otro / Solo ir',
                  sub: 'Detalle propio',
                  countLabel: basketSummary.hasCustomNote || onlyAttendingNoGift ? '✓' : null,
                  Icon: ToyRockingHorseIcon,
                },
              ].map((tab) => {
                const active = activeGiftTab === tab.id;
                const Icon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setActiveGiftTab(tab.id);
                    }}
                    className={`relative min-h-[58px] p-2.5 rounded-2xl border text-center transition-all cursor-pointer active:scale-[0.97] flex flex-col items-center justify-center ${
                      active
                        ? 'bg-[#5a9fd4] text-white border-[#5a9fd4] shadow-sm'
                        : 'bg-white text-[#23394d] border-sky-200 hover:border-[#5a9fd4]'
                    }`}
                  >
                    {tab.countLabel && (
                      <span
                        className={`absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center border shadow-xs ${
                          active
                            ? 'bg-white text-[#3d7fb4] border-sky-200'
                            : 'bg-[#5e9e88] text-white border-white'
                        }`}
                      >
                        {tab.countLabel}
                      </span>
                    )}
                    <p className="text-xs sm:text-sm font-bold leading-tight inline-flex items-center justify-center gap-1.5">
                      <Icon tone={active ? 'light' : 'pastel'} className="w-4 h-4 shrink-0" />
                      <span>{tab.label}</span>
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        active ? 'text-sky-50' : 'text-[#6c8499]'
                      }`}
                    >
                      {tab.sub}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Canastilla resumen persistente al cambiar entre pestañas */}
            {basketSummary.totalCount > 0 ? (
              <div className="p-4 rounded-2xl bg-sky-50/80 border border-sky-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm font-bold text-[#23394d] flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-[#5a9fd4] shrink-0" />
                    <span>Tu canastilla de cariño</span>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[10px] font-bold text-[#3d7fb4] tabular-nums">
                      {basketSummary.totalCount} / {MAX_BASKET_ITEMS}
                    </span>
                  </p>
                  {basketSummary.totalCommunalAmount > 0 && (
                    <span className="text-xs font-bold text-[#3d7fb4] tabular-nums">
                      Aportes comunitarios: {formatCop(basketSummary.totalCommunalAmount)}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {basketSummary.communalItems.map((item) => (
                    <span
                      key={item.gift.id}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-white border border-sky-200 text-[11px] font-bold text-[#23394d]"
                    >
                      <span className="truncate max-w-[190px]">
                        {item.gift.title}: {formatCop(item.requestedAmount)}
                      </span>
                      <span className="text-[10px] font-semibold text-[#6c8499]">
                        ({DELIVERY_LABELS_SHORT[item.deliveryMethod]})
                      </span>
                      <button
                        type="button"
                        onClick={() => removeCommunalGift(item.gift.id)}
                        aria-label={`Quitar ${item.gift.title}`}
                        className="w-5 h-5 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}

                  {basketSummary.individualItems.map((item) => (
                    <span
                      key={item.gift.id}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-white border border-emerald-200 text-[11px] font-bold text-[#23394d]"
                    >
                      <span className="truncate max-w-[190px]">
                        {item.gift.title}
                        {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIndividualGiftQty(item.gift.id, 0)}
                        aria-label={`Quitar ${item.gift.title}`}
                        className="w-5 h-5 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}

                  {includeEnvelope && (
                    <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-[#fbf5ea] border border-[#e9c68a] text-[11px] font-bold text-[#6f4b1d]">
                      <span>Lluvia de Sobres</span>
                      <button
                        type="button"
                        onClick={() => setIncludeEnvelope(false)}
                        aria-label="Quitar Lluvia de Sobres"
                        className="w-5 h-5 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}

                  {basketSummary.hasCustomNote && (
                    <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-white border border-indigo-200 text-[11px] font-bold text-indigo-900">
                      <span className="truncate max-w-[180px]">
                        Otro: {customGiftNote.trim()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomGiftNote('')}
                        aria-label="Quitar detalle propio"
                        className="w-5 h-5 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>
              </div>
            ) : onlyAttendingNoGift ? (
              <div className="p-3.5 rounded-2xl bg-[#f5faf7] border border-[#5e9e88]/30 flex flex-wrap items-center justify-between gap-2 text-xs text-[#3b6657]">
                <span className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#5e9e88] shrink-0" />
                  <span>Confirmarás solo tu asistencia (sin regalo por ahora).</span>
                </span>
                <button
                  type="button"
                  onClick={() => setOnlyAttendingNoGift(false)}
                  className="font-bold text-[#3d7fb4] hover:underline cursor-pointer"
                >
                  Quiero elegir regalos
                </button>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-sky-50/60 border border-sky-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4e677d]">
                <span>
                  Puedes combinar regalos de distintas listas (ej. aportar al coche y también llevar pañales).
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setOnlyAttendingNoGift(true);
                  }}
                  className="btn-cloud-secondary !min-h-[36px] text-xs !px-3.5"
                >
                  Solo confirmar mi asistencia sin regalo
                </button>
              </div>
            )}

            {activeGiftTab === 'communal' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as const, label: 'Todos' },
                    { id: 'available' as const, label: 'Disponibles' },
                    { id: 'almost' as const, label: 'Casi completos' },
                    { id: 'care' as const, label: 'Lactancia y Cuidado' },
                    { id: 'travel' as const, label: 'Paseo y Sueño' },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setCommunalFilter(pill.id)}
                      className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        communalFilter === pill.id
                          ? 'bg-[#23394d] text-white border-[#23394d]'
                          : 'bg-white text-[#4e677d] border-sky-200 hover:border-[#5a9fd4]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {filteredCommunalGifts.length === 0 ? (
                  <div className="py-6 text-center space-y-2">
                    <p className="text-sm text-[#4e677d]">
                      {communalGifts.length === 0
                        ? 'Pronto agregaremos más regalos comunitarios aquí.'
                        : 'No hay regalos en este filtro ahora mismo.'}
                    </p>
                    {communalGifts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCommunalFilter('all')}
                        className="btn-cloud-secondary !min-h-[38px] text-xs"
                      >
                        Ver todos los regalos
                      </button>
                    )}
                  </div>
                ) : (
                  filteredCommunalGifts.map((gift) => {
                    const entry = communalCart[gift.id];
                    const matchedSummary = basketSummary.communalItems.find(
                      (i) => i.gift.id === gift.id,
                    );
                    const otherCandidates = communalGifts.filter(
                      (g) => g.id !== gift.id && g.remainingAmount > 0 && !communalCart[g.id],
                    );

                    return (
                      <SandPaintedGiftCard
                        key={gift.id}
                        gift={gift}
                        themeVariant={themeVariant}
                        babyName={shortBabyName}
                        parentsNames={settings.parentsNames}
                        groupContributors={
                          group?.showGroupGiftActivity
                            ? group.groupGiftActivity[gift.id] ?? []
                            : []
                        }
                        isSelected={Boolean(entry)}
                        contributionAmount={entry?.amount ?? 100000}
                        deliveryMethod={entry?.deliveryMethod ?? 'nequi_llave'}
                        nequiNumber={settings.nequiNumber}
                        nequiQrUrl={settings.nequiQrUrl}
                        whatsappContact={settings.whatsappContact}
                        shortfallNote={settings.communalShortfallNote}
                        otherAvailableCommunalGifts={otherCandidates}
                        overflowAllocations={matchedSummary?.overflowAllocations ?? []}
                        overflowToEnvelope={matchedSummary?.overflowToEnvelope ?? 0}
                        selectedOverflowTarget={
                          entry?.overflowTarget ?? otherCandidates[0]?.id ?? 'envelope'
                        }
                        onSelectGift={addCommunalGift}
                        onRemoveGift={removeCommunalGift}
                        onChangeAmount={(amount) =>
                          updateCommunalGiftEntry(gift.id, { amount })
                        }
                        onChangeDeliveryMethod={(method) =>
                          updateCommunalGiftEntry(gift.id, { deliveryMethod: method })
                        }
                        onSelectOverflowTarget={(target) =>
                          updateCommunalGiftEntry(gift.id, { overflowTarget: target })
                        }
                      />
                    );
                  })
                )}
              </div>
            )}

            <StepRegaloIndividualYOtros />
          </div>
    </>
  );
};
