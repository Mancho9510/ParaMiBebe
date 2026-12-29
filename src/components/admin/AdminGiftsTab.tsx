'use client';

import React from 'react';
import { Check, Clock, Edit3, Plus, Trash2 } from 'lucide-react';
import { formatCop } from '@/lib/format';
import { resolveThemedImageUrl } from '@/lib/theme-assets';
import type { GiftCategory } from '@/lib/types';
import { CloudSelect } from '../CloudSelect';
import { PRESET_ILLUSTRATIONS, DELIVERY_LABELS } from './constants';
import { useAdminDashboard } from './AdminDashboardContext';

export const AdminGiftsTab: React.FC = () => {
  const {
    data,
    editingGiftId,
    giftTitle,
    setGiftTitle,
    giftDescription,
    setGiftDescription,
    giftCategory,
    setGiftCategory,
    giftTargetAmount,
    setGiftTargetAmount,
    giftMaxUnits,
    setGiftMaxUnits,
    giftImageUrl,
    setGiftImageUrl,
    giftSortOrder,
    setGiftSortOrder,
    handleToggleContribution,
    handleDeleteContribution,
    resetGiftForm,
    startEditGift,
    handleSaveGift,
    handleDeleteGift,
    activeTheme,
  } = useAdminDashboard();

  if (!data) return null;

  return (
    <>
          <div className="space-y-5">
            <section className="watercolor-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                  {editingGiftId ? 'Editar regalo' : 'Agregar nuevo regalo'}
                </h2>
                {editingGiftId && (
                  <button
                    type="button"
                    onClick={resetGiftForm}
                    className="text-xs font-bold text-[#3d7fb4] cursor-pointer"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveGift} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombre del regalo *
                  </label>
                  <input
                    type="text"
                    required
                    value={giftTitle}
                    onChange={(e) => setGiftTitle(e.target.value)}
                    placeholder="Ej: Esterilizador de Teteros"
                    className="cloud-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Tipo de regalo
                  </label>
                  <CloudSelect
                    value={giftCategory}
                    onChange={(val) => setGiftCategory(val as GiftCategory)}
                    options={[
                      { value: 'communal', label: 'Comunitario (Granitos de arena)' },
                      { value: 'individual', label: 'Individual (1 o varios cupos)' },
                    ]}
                  />
                </div>

                {giftCategory === 'individual' && (
                  <div>
                    <label className="block text-xs font-bold text-[#23394d] mb-1">
                      Cupos / unidades disponibles (ej: 6 packs de pañales)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={giftMaxUnits}
                      onChange={(e) => setGiftMaxUnits(e.target.value)}
                      className="cloud-input tabular-nums"
                    />
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Descripción tierna *
                  </label>
                  <input
                    type="text"
                    required
                    value={giftDescription}
                    onChange={(e) => setGiftDescription(e.target.value)}
                    placeholder="Para cuidar cada momento de Gabriel Eduardo..."
                    className="cloud-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Meta o precio aproximado (COP)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={giftTargetAmount}
                    onChange={(e) => setGiftTargetAmount(e.target.value)}
                    className="cloud-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Ilustración acuarela o URL
                  </label>
                  <CloudSelect
                    value={giftImageUrl}
                    onChange={(val) => setGiftImageUrl(val)}
                    searchable
                    searchPlaceholder="Buscar ilustración…"
                    options={PRESET_ILLUSTRATIONS.map((img) => ({
                      value: img.value,
                      label: img.label,
                    }))}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Orden en lista
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={giftSortOrder}
                    onChange={(e) => setGiftSortOrder(e.target.value)}
                    className="cloud-input tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2 pt-1">
                  <button type="submit" className="btn-cloud-primary text-sm">
                    <Plus className="w-4 h-4" />
                    <span>{editingGiftId ? 'Guardar cambios' : 'Agregar a la mesa de regalos'}</span>
                  </button>
                </div>
              </form>
            </section>

            {/* Lista de regalos + aportes detallados privados */}
            <section className="watercolor-card p-5 space-y-4">
              <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                Regalos y quién aportó (solo visible para papás)
              </h2>

              <div className="space-y-4">
                {data.gifts.map((gift) => {
                  const giftContributions = data.contributions.filter(
                    (c) => c.giftId === gift.id,
                  );
                  const total = giftContributions.reduce((s, c) => s + c.amount, 0);
                  return (
                    <div
                      key={gift.id}
                      className="p-4 rounded-2xl bg-white border border-sky-100 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveThemedImageUrl(gift.imageUrl, activeTheme)}
                            alt={gift.title}
                            className="w-14 h-14 object-contain rounded-xl border border-sky-100 bg-white"
                          />
                          <div>
                            <h3 className="font-bold text-[#23394d]">{gift.title}</h3>
                            <p className="text-xs text-[#4e677d] tabular-nums">
                              {gift.category === 'communal'
                                ? 'Comunitario'
                                : (gift.maxUnits ?? 1) > 1
                                  ? `Individual (${giftContributions.length}/${gift.maxUnits} cupos)`
                                  : 'Individual'}{' '}
                              · Meta: {formatCop(gift.targetAmount)} · Recaudado/Comprometido:{' '}
                              <strong>{formatCop(total)}</strong>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditGift(gift)}
                            className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGift(gift.id)}
                            className="btn-cloud-secondary !min-h-[38px] text-xs !px-3 text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </div>

                      {giftContributions.length > 0 ? (
                        <div className="space-y-2 pt-2 border-t border-sky-50">
                          {giftContributions.map((c) => (
                            <div
                              key={c.id}
                              className="p-3 rounded-xl bg-sky-50/60 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <p className="font-bold text-[#23394d]">
                                  {c.contributorName} ({c.contributorPhone})
                                </p>
                                <p className="text-[#4e677d] tabular-nums">
                                  {formatCop(c.amount)} ·{' '}
                                  {DELIVERY_LABELS[c.deliveryMethod] || c.deliveryMethod}
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleToggleContribution(c.id, c.status)}
                                  className={`min-h-[36px] px-3 rounded-full font-bold inline-flex items-center gap-1 cursor-pointer ${
                                    c.status === 'confirmed'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  {c.status === 'confirmed' ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Confirmado</span>
                                    </>
                                  ) : (
                                    <>
                                      <Clock className="w-3.5 h-3.5" />
                                      <span>Pendiente · Marcar recibido</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteContribution(c.id)}
                                  aria-label="Eliminar aporte"
                                  className="min-h-[36px] px-2.5 rounded-full bg-white border border-sky-200 text-rose-700 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[#6c8499]">
                          Sin aportes o reservas todavía.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
    </>
  );
};
