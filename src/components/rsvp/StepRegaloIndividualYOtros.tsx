'use client';

import React from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Minus, Plus, QrCode, X } from 'lucide-react';
import { buildWhatsappUrl, formatCop } from '@/lib/format';
import { resolveThemedImageUrl } from '@/lib/theme-assets';
import { ToyBlockIcon, ToyBottleIcon, ToyRockingHorseIcon } from '../BabyToyIcons';
import { MAX_BASKET_ITEMS } from './constants';
import { useRsvpWizard } from './RsvpWizardContext';

export const StepRegaloIndividualYOtros: React.FC = () => {
  const {
    settings,
    group,
    themeVariant,
    activeGiftTab,
    setCommunalCart,
    individualCart,
    setIndividualCart,
    includeEnvelope,
    setIncludeEnvelope,
    customGiftNote,
    setCustomGiftNote,
    onlyAttendingNoGift,
    setOnlyAttendingNoGift,
    setErrorMsg,
    copiedNequi,
    individualFilter,
    setIndividualFilter,
    filteredIndividualGifts,
    basketSummary,
    setIndividualGiftQty,
    handleCopyNequi,
  } = useRsvpWizard();

  return (
    <>
            {/* Regalos Individuales con cupos múltiples */}
            {activeGiftTab === 'individual' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as const, label: 'Todos' },
                    { id: 'available' as const, label: 'Disponibles' },
                    { id: 'multi' as const, label: 'Varios cupos (consumibles)' },
                    { id: 'care' as const, label: 'Alimentación y Cuidado' },
                    { id: 'play' as const, label: 'Estimulación' },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setIndividualFilter(pill.id)}
                      className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        individualFilter === pill.id
                          ? 'bg-[#23394d] text-white border-[#23394d]'
                          : 'bg-white text-[#4e677d] border-sky-200 hover:border-[#5a9fd4]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {filteredIndividualGifts.length === 0 ? (
                  <div className="py-6 text-center space-y-2">
                    <p className="text-sm text-[#4e677d]">
                      No hay regalos en este filtro ahora mismo.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIndividualFilter('all')}
                      className="btn-cloud-secondary !min-h-[38px] text-xs"
                    >
                      Ver todos los regalos
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {filteredIndividualGifts.map((gift) => {
                      const selectedQty = individualCart[gift.id] ?? 0;
                      const isSelected = selectedQty > 0;

                      return (
                        <div
                          key={gift.id}
                          className={`watercolor-card p-5 flex flex-col justify-between transition-all ${
                            gift.isReserved
                              ? 'opacity-70 bg-slate-50/80'
                              : isSelected
                                ? 'border-[#5a9fd4] ring-2 ring-[#5a9fd4]/25'
                                : 'hover:border-[#5a9fd4]/50'
                          }`}
                        >
                          <div>
                            <div className="h-44 sm:h-48 w-full flex items-center justify-center mb-3">
                              <img
                                src={resolveThemedImageUrl(gift.imageUrl, themeVariant)}
                                alt={gift.title}
                                loading="lazy"
                                decoding="async"
                                className={`w-full h-full object-contain ${
                                  gift.isReserved ? 'grayscale opacity-45' : ''
                                }`}
                              />
                            </div>
                            <h4 className="font-storybook text-2xl font-bold text-[#23394d] leading-tight">
                              {gift.title}
                            </h4>
                            <p className="text-xs sm:text-sm text-[#4e677d] mt-1">
                              {gift.description}
                            </p>
                            {gift.targetAmount > 0 && (
                              <p className="text-xs font-bold text-[#3d7fb4] mt-2 tabular-nums">
                                Valor aprox.: {formatCop(gift.targetAmount)}
                              </p>
                            )}

                            {gift.maxUnits > 1 && (
                              <div className="mt-2.5 space-y-1">
                                <div className="flex items-center justify-between text-[11px] font-bold text-[#3d7fb4] tabular-nums">
                                  <span>
                                    {gift.isReserved
                                      ? `¡${gift.maxUnits} de ${gift.maxUnits} cupos elegidos!`
                                      : `Quedan ${gift.remainingUnits} de ${gift.maxUnits} cupos disponibles`}
                                  </span>
                                  <span>{gift.progressPercent}%</span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-sky-100 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#85bbe6] to-[#5e9e88] transition-[width] duration-400"
                                    style={{ width: `${gift.progressPercent}%` }}
                                  />
                                </div>
                              </div>
                            )}

                            {group?.showGroupGiftActivity &&
                              (group.groupGiftActivity[gift.id]?.length ?? 0) > 0 && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-1">
                                  <span className="text-[11px] font-bold text-[#4e677d]">
                                    En tu grupo:
                                  </span>
                                  {group.groupGiftActivity[gift.id].map((c, idx) => (
                                    <span
                                      key={`${c.firstName}-${c.familyName ?? ''}-${idx}`}
                                      className="inline-flex items-center px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-[11px] font-bold text-[#23394d]"
                                    >
                                      {c.firstName}
                                      {c.familyName ? ` (${c.familyName})` : ''}
                                    </span>
                                  ))}
                                </div>
                              )}
                          </div>

                          <div className="mt-3 pt-3 border-t border-sky-100 flex flex-wrap items-center gap-2">
                            {gift.isReserved ? (
                              <span className="w-full py-2.5 px-3 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#3b6657] text-center">
                                {gift.maxUnits > 1
                                  ? `¡Los ${gift.maxUnits} cupos ya fueron elegidos con cariño!`
                                  : '¡Ya fue elegido con mucho cariño!'}
                              </span>
                            ) : isSelected ? (
                              <div className="w-full flex flex-wrap items-center gap-2">
                                {gift.remainingUnits > 1 ? (
                                  <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 p-1">
                                    <button
                                      type="button"
                                      onClick={() => setIndividualGiftQty(gift.id, selectedQty - 1)}
                                      aria-label={`Restar un cupo de ${gift.title}`}
                                      className="w-8 h-8 rounded-full bg-white border border-sky-200 flex items-center justify-center text-[#23394d] cursor-pointer active:scale-95"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="min-w-[26px] text-center text-sm font-bold text-[#23394d] tabular-nums">
                                      {selectedQty}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={
                                        selectedQty >= gift.remainingUnits ||
                                        basketSummary.totalCount >= MAX_BASKET_ITEMS
                                      }
                                      onClick={() => setIndividualGiftQty(gift.id, selectedQty + 1)}
                                      aria-label={`Sumar un cupo de ${gift.title}`}
                                      className="w-8 h-8 rounded-full bg-[#5a9fd4] text-white flex items-center justify-center cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                                    <Check className="w-3.5 h-3.5" />
                                    <span>En tu canastilla</span>
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setIndividualGiftQty(gift.id, 0)}
                                  className="ml-auto btn-cloud-secondary !min-h-[40px] text-xs !px-3.5 text-rose-700 border-rose-200 hover:bg-rose-50"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Quitar</span>
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setIndividualGiftQty(gift.id, 1)}
                                className="btn-cloud-secondary !min-h-[44px] text-xs flex-1"
                              >
                                <ToyBlockIcon className="w-4 h-4 shrink-0" />
                                <span>
                                  {gift.maxUnits > 1 ? 'Apartar 1 cupo' : 'Elegir este regalo'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeGiftTab === 'envelope' && (
              <div className="p-5 rounded-2xl bg-[#fbf5ea] border border-[#e9c68a]/80 space-y-3">
                <h4 className="font-storybook text-2xl font-bold text-[#23394d]">
                  Lluvia de Sobres con Amor
                </h4>
                <p className="text-sm text-[#4e677d] leading-relaxed">
                  Si prefieres obsequiar un detalle libre, puedes llevar tu sobre el día del baby shower o enviarlo sin comisiones por Nequi / Llave Bre-B al{' '}
                  <strong className="text-[#23394d] tabular-nums">{settings.nequiNumber}</strong>.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      if (!includeEnvelope) {
                        if (basketSummary.totalCount >= MAX_BASKET_ITEMS) {
                          setErrorMsg(
                            `Puedes elegir máximo ${MAX_BASKET_ITEMS} regalos o cupos por confirmación.`,
                          );
                          return;
                        }
                        setOnlyAttendingNoGift(false);
                        setIncludeEnvelope(true);
                      } else {
                        setIncludeEnvelope(false);
                      }
                    }}
                    className={
                      includeEnvelope
                        ? 'btn-cloud-primary !min-h-[44px] text-xs'
                        : 'btn-cloud-secondary !min-h-[44px] text-xs border-[#d8a35d]'
                    }
                  >
                    {includeEnvelope ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Lluvia de Sobres incluida (Quitar)</span>
                      </>
                    ) : (
                      <>
                        <ToyBottleIcon className="w-4 h-4" />
                        <span>Sumar Lluvia de Sobres a mi canastilla</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyNequi}
                    className="btn-cloud-secondary !min-h-[44px] text-xs"
                  >
                    {copiedNequi ? (
                      <>
                        <Check className="w-4 h-4 text-[#5e9e88]" />
                        <span>¡Número copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-[#5a9fd4]" />
                        <span>Copiar Nequi / Llave ({settings.nequiNumber})</span>
                      </>
                    )}
                  </button>
                  {settings.whatsappContact && (
                    <a
                      href={buildWhatsappUrl(
                        settings.whatsappContact,
                        `Hola ${settings.parentsNames}, adjunto mi comprobante de Lluvia de Sobres para ${settings.babyName}.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-cloud-secondary !min-h-[44px] text-xs"
                    >
                      <MessageCircle className="w-4 h-4 text-[#5e9e88]" />
                      <span>Enviar comprobante</span>
                    </a>
                  )}
                </div>

                {settings.nequiQrUrl && (
                  <div className="pt-3 border-t border-[#e9c68a]/50 flex flex-wrap items-center gap-3">
                    <img
                      src={settings.nequiQrUrl}
                      alt="Código QR Nequi / Bre-B de los papás"
                      loading="lazy"
                      decoding="async"
                      className="w-28 h-28 rounded-xl bg-white p-1 border border-[#e9c68a] object-contain"
                    />
                    <div className="text-xs text-[#6f4b1d] space-y-1">
                      <p className="font-bold flex items-center gap-1">
                        <QrCode className="w-3.5 h-3.5" />
                        <span>También puedes escanear el código QR</span>
                      </p>
                      <a
                        href={settings.nequiQrUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#3d7fb4] hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Abrir QR en grande</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeGiftTab === 'other' && (
              <div className="p-5 rounded-2xl bg-sky-50/75 border border-sky-200/70 space-y-4">
                <div>
                  <label
                    htmlFor="customGiftNote"
                    className="block text-sm font-bold text-[#23394d] mb-1.5"
                  >
                    ¿Qué otro detalle te gustaría llevar? (se suma a tu canastilla)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                      <ToyRockingHorseIcon className="w-5 h-5" />
                    </span>
                    <input
                      id="customGiftNote"
                      type="text"
                      value={customGiftNote}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.trim()) setOnlyAttendingNoGift(false);
                        setCustomGiftNote(val);
                      }}
                      placeholder="Ej: Ropita, cobijita tejida o detalle sorpresa"
                      className="cloud-input cloud-input-toy"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-sky-200/70 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#4e677d]">
                    ¿Prefieres solo confirmar asistencia sin elegir regalo?
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setCommunalCart({});
                      setIndividualCart({});
                      setIncludeEnvelope(false);
                      setCustomGiftNote('');
                      setOnlyAttendingNoGift(true);
                    }}
                    className={`min-h-[42px] px-4 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                      onlyAttendingNoGift
                        ? 'bg-[#5e9e88] text-white border-[#5e9e88]'
                        : 'bg-white text-[#23394d] border-sky-200 hover:border-[#5a9fd4]'
                    }`}
                  >
                    {onlyAttendingNoGift
                      ? '✓ Solo confirmaré mi asistencia sin regalo'
                      : 'Solo confirmar mi asistencia sin regalo'}
                  </button>
                </div>
              </div>
            )}
    </>
  );
};
