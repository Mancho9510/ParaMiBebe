'use client';

import React, { useEffect, useRef } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { buildWhatsappUrl, formatCop } from '@/lib/format';
import type { GiftSuggestionLink } from '@/lib/gift-recommendations';
import type {
  CommunalAllocationResult,
  DeliveryMethod,
  PublicGift,
} from '@/lib/types';
import { ToyBottleIcon, ToyStackingRingsIcon } from './BabyToyIcons';

interface SandPaintedGiftCardProps {
  gift: PublicGift;
  isSelected: boolean;
  contributionAmount: number;
  deliveryMethod: DeliveryMethod;
  nequiNumber: string;
  nequiQrUrl?: string;
  whatsappContact?: string;
  shortfallNote: string;
  otherAvailableCommunalGifts: PublicGift[];
  overflowAllocations: CommunalAllocationResult[];
  overflowToEnvelope: number;
  selectedOverflowTarget: string;
  suggestedLinks: GiftSuggestionLink[];
  onSelectGift: (giftId: string) => void;
  onChangeAmount: (amount: number) => void;
  onChangeDeliveryMethod: (method: DeliveryMethod) => void;
  onSelectOverflowTarget: (target: string) => void;
}

const PRESET_AMOUNTS = [50000, 100000, 150000, 200000];

const DELIVERY_OPTIONS: { id: DeliveryMethod; label: string; hint: string }[] = [
  {
    id: 'nequi_llave',
    label: 'Llave / Nequi',
    hint: 'Transferencia directa sin comisiones',
  },
  {
    id: 'in_person',
    label: 'Ese día en persona',
    hint: 'Lo entregas personalmente en el evento',
  },
  {
    id: 'envelope',
    label: 'En sobre ese día',
    hint: 'Lo llevas en lluvia de sobres',
  },
  {
    id: 'buy_directly',
    label: 'Coordinar compra directa',
    hint: 'Te encargas con referencia sugerida',
  },
];

interface SandGrain {
  x: number;
  y: number;
  vy: number;
  vx: number;
  radius: number;
  alpha: number;
  color: string;
}

export const SandPaintedGiftCard: React.FC<SandPaintedGiftCardProps> = ({
  gift,
  isSelected,
  contributionAmount,
  deliveryMethod,
  nequiNumber,
  nequiQrUrl,
  whatsappContact,
  shortfallNote,
  otherAvailableCommunalGifts,
  overflowAllocations,
  overflowToEnvelope,
  selectedOverflowTarget,
  suggestedLinks,
  onSelectGift,
  onChangeAmount,
  onChangeDeliveryMethod,
  onSelectOverflowTarget,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedNequi, setCopiedNequi] = React.useState(false);

  const isFull = gift.targetAmount > 0 && gift.remainingAmount <= 0;
  const primaryApplied = isSelected
    ? Math.min(Math.max(0, contributionAmount), gift.remainingAmount)
    : 0;
  const overflowAmount = isSelected
    ? Math.max(0, Math.max(0, contributionAmount) - primaryApplied)
    : 0;

  const safeTarget = Math.max(1, gift.targetAmount || 1);
  const previewTotal = Math.min(gift.targetAmount, gift.collectedAmount + primaryApplied);
  const previewPercent = isFull
    ? 100
    : Math.min(100, Math.round((previewTotal / safeTarget) * 100));
  const basePercent = gift.progressPercent;

  // Granitos de arena dorados y celestes cayendo dentro de la silueta del regalo
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || isFull) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let rafId = 0;
    const grainCount = isSelected ? 26 : 11;
    const colors = ['#d8a35d', '#e9c68a', '#74b3e3', '#5a9fd4'];

    const createGrain = (startRandomY: boolean): SandGrain => ({
      x: 16 + Math.random() * (canvas.width - 32),
      y: startRandomY ? Math.random() * canvas.height : -6 - Math.random() * 28,
      vy: (isSelected ? 0.52 : 0.42) + Math.random() * 0.34,
      vx: (Math.random() - 0.5) * 0.22,
      radius: 1.2 + Math.random() * 1.4,
      alpha: 0.42 + Math.random() * 0.38,
      color: colors[Math.floor(Math.random() * colors.length)],
    });

    const grains: SandGrain[] = Array.from({ length: grainCount }, () => createGrain(true));

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const fillLineY = Math.max(18, canvas.height * (1 - previewPercent / 100));

      for (let i = 0; i < grains.length; i += 1) {
        const g = grains[i];
        g.x += g.vx;
        g.y += g.vy;

        if (g.y >= fillLineY) {
          grains[i] = createGrain(false);
        } else {
          const topFade = Math.min(1, Math.max(0, (g.y + 4) / 22));
          const bottomFade = Math.min(1, Math.max(0, (fillLineY - g.y) / 18));
          ctx.globalAlpha = g.alpha * topFade * bottomFade;
          ctx.fillStyle = g.color;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [isSelected, isFull, previewPercent]);

  const handleCopyNequi = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(nequiNumber);
      setCopiedNequi(true);
      window.setTimeout(() => setCopiedNequi(false), 2000);
    } catch {
      setCopiedNequi(false);
    }
  };

  const communalMessage = isFull
    ? '¡Este regalo ya completó el 100% de su meta con el cariño de todos!'
    : gift.contributorsCount === 0
      ? 'Sé la primera persona en regalar un granito de arena para este sueño.'
      : gift.contributorsCount === 1
        ? 'Un familiar o amigo ya aportó su granito de arena ✨ ¿Te gustaría ayudar también?'
        : 'Varios familiares y amigos ya sumaron su granito de arena ✨ ¿Te gustaría ayudar también?';

  const silhouetteMaskStyle: React.CSSProperties = {
    WebkitMaskImage: `url(${gift.imageUrl})`,
    maskImage: `url(${gift.imageUrl})`,
    WebkitMaskSize: 'contain',
    maskSize: 'contain',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center',
    maskPosition: 'center',
  };

  return (
    <div
      className={`watercolor-card p-5 sm:p-6 transition-[border-color,box-shadow,transform] duration-200 ${
        isFull
          ? 'bg-emerald-50/40 border-emerald-200/80'
          : isSelected
            ? 'border-[#5a9fd4] ring-2 ring-[#5a9fd4]/25 shadow-[0_18px_40px_-14px_rgba(61,127,180,0.3)]'
            : 'hover:border-[#5a9fd4]/45'
      }`}
    >
      <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
        {/* Regalo protagonista más grande, 100% sin fondo y con línea de llenado SOLO sobre su silueta */}
        <div
          onClick={() => {
            if (!isFull) onSelectGift(gift.id);
          }}
          role={isFull ? undefined : 'button'}
          tabIndex={isFull ? -1 : 0}
          onKeyDown={(e) => {
            if (!isFull && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              onSelectGift(gift.id);
            }
          }}
          className={`relative w-56 h-56 sm:w-64 sm:h-64 shrink-0 select-none ${
            isFull ? 'cursor-default' : 'cursor-pointer'
          }`}
        >
          {/* Capa base: silueta transparente en boceto suave sin pintar */}
          <img
            src={gift.imageUrl}
            alt={gift.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-contain grayscale opacity-28 sepia-[0.25]"
          />

          {/* Capa superior a color revelada proporcionalmente desde abajo */}
          <div
            className="absolute inset-0 transition-[clip-path] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              clipPath: `inset(${100 - previewPercent}% 0 0 0)`,
            }}
          >
            <img
              src={gift.imageUrl}
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-contain"
            />
          </div>

          {/* Línea de llenado y granitos enmascarados EXCLUSIVAMENTE a la silueta del regalo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={silhouetteMaskStyle}
          >
            {previewPercent > 0 && previewPercent < 100 && (
              <div
                className="absolute inset-x-0 h-[3px] bg-gradient-to-r from-[#e9c68a] via-[#d8a35d] to-[#5a9fd4] transition-[bottom] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-[0_0_10px_rgba(216,163,93,0.85)]"
                style={{ bottom: `${previewPercent}%` }}
              />
            )}

            <canvas
              ref={canvasRef}
              width={256}
              height={256}
              className="w-full h-full"
            />
          </div>

          {/* Porcentaje flotante discreto */}
          <span
            className={`absolute -bottom-1 right-2 px-3 py-1 rounded-full border text-xs font-bold tabular-nums shadow-sm ${
              isFull
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-white/95 border-sky-200/80 text-[#23394d]'
            }`}
          >
            {isFull ? '100% completado' : `${previewPercent}% pintado`}
          </span>
        </div>

        {/* Detalles y progreso */}
        <div className="flex-1 w-full text-left">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="font-storybook text-2xl sm:text-3xl font-bold text-[#23394d] leading-tight">
                {gift.title}
              </h4>
              <p className="text-sm text-[#4e677d] mt-1 leading-relaxed">
                {gift.description}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-sky-50 border border-sky-200/80 text-xs font-bold text-[#3d7fb4] tabular-nums shrink-0">
              Meta: {formatCop(gift.targetAmount)}
            </span>
          </div>

          {/* Barra de progreso de granitos */}
          <div className="mt-3.5">
            <div className="h-3 w-full rounded-full bg-sky-100/80 overflow-hidden relative">
              <div
                className={`h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                  isFull
                    ? 'bg-gradient-to-r from-[#5e9e88] to-[#74b3e3]'
                    : 'bg-gradient-to-r from-[#85bbe6] to-[#5a9fd4]'
                }`}
                style={{ width: `${basePercent}%` }}
              />
              {!isFull && isSelected && previewPercent > basePercent && (
                <div
                  className="absolute top-0 h-full bg-gradient-to-r from-[#e9c68a] to-[#d8a35d] transition-[left,width] duration-400 ease-[cubic-bezier(0.23,1,0.32,1)]"
                  style={{
                    left: `${basePercent}%`,
                    width: `${previewPercent - basePercent}%`,
                  }}
                />
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#4e677d] tabular-nums">
              <span>
                Llevamos {formatCop(gift.collectedAmount)}
                {!isFull && isSelected && primaryApplied > 0 && (
                  <span className="text-[#b87f35] font-bold">
                    {' '}
                    + tu granito ({formatCop(primaryApplied)})
                  </span>
                )}
              </span>
              <span>
                {!isFull
                  ? `Faltan ${formatCop(Math.max(0, gift.targetAmount - previewTotal))}`
                  : '¡Meta completada al 100%!'}
              </span>
            </div>
          </div>

          {/* Mensaje cálido sin PII */}
          <p
            className={`mt-2.5 text-xs sm:text-sm font-semibold flex items-center gap-1.5 ${
              isFull ? 'text-[#3b6657]' : 'text-[#3d7fb4]'
            }`}
          >
            {isFull ? (
              <CheckCircle2 className="w-4 h-4 text-[#5e9e88] shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#d8a35d] shrink-0" />
            )}
            <span>{communalMessage}</span>
          </p>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            {isFull ? (
              <span className="min-h-[44px] px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#3b6657] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#5e9e88]" />
                <span>Meta completa · Elige otro regalo disponible</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onSelectGift(gift.id)}
                className={
                  isSelected
                    ? 'btn-cloud-primary !min-h-[44px] text-sm !px-5'
                    : 'btn-cloud-secondary !min-h-[44px] text-sm !px-5'
                }
              >
                {isSelected ? (
                  <>
                    <ToyStackingRingsIcon tone="light" className="w-4 h-4 shrink-0" />
                    <span>Aportaré mi granito aquí</span>
                    <Check className="w-4 h-4 shrink-0" />
                  </>
                ) : (
                  <>
                    <ToyStackingRingsIcon className="w-4 h-4 shrink-0" />
                    <span>Sumar mi granito de arena</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Opciones recomendadas en el mercado con enlaces */}
          {suggestedLinks.length > 0 && (
            <div className="mt-4 pt-3 border-t border-sky-100/80 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#6c8499]">
                Mejores opciones sugeridas en el mercado:
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestedLinks.map((item) => (
                  <a
                    key={item.url}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={item.subtitle}
                    className="px-3 py-1.5 rounded-xl bg-sky-50/85 hover:bg-sky-100 border border-sky-200/75 text-left transition-colors inline-flex items-start gap-2 max-w-full"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#5a9fd4] shrink-0 mt-0.5" />
                    <span className="leading-tight">
                      <span className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#23394d]">
                        <span>{item.label}</span>
                        {item.store && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                              item.store === 'MercadoLibre CO'
                                ? 'bg-[#fbf5ea] text-[#8a5d22] border border-[#e9c68a]/80'
                                : 'bg-white text-[#3d7fb4] border border-sky-200'
                            }`}
                          >
                            {item.store}
                          </span>
                        )}
                      </span>
                      <span className="block text-[11px] text-[#4e677d]">
                        {item.subtitle}
                      </span>
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Configurador del aporte al seleccionar este regalo */}
      {isSelected && !isFull && (
        <div className="mt-5 pt-4 border-t border-sky-100 space-y-4">
          <div>
            <p className="text-xs sm:text-sm font-bold text-[#23394d] mb-2">
              1. Elige con cuánto deseas aportar (verás cómo se pinta el regalo arriba):
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESET_AMOUNTS.map((preset) => {
                const active = contributionAmount === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeAmount(preset)}
                    className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold tabular-nums border transition-all cursor-pointer active:scale-[0.97] ${
                      active
                        ? 'bg-[#5a9fd4] text-white border-[#5a9fd4] shadow-sm'
                        : 'bg-white text-[#23394d] border-sky-200 hover:border-[#5a9fd4]'
                    }`}
                  >
                    {formatCop(preset)}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 max-w-xs">
              <label className="block text-xs font-semibold text-[#4e677d] mb-1">
                O escribe otro monto en pesos (COP):
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                  <ToyBottleIcon className="w-5 h-5" />
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1000}
                  step={5000}
                  value={contributionAmount || ''}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    onChangeAmount(Number.isFinite(val) ? Math.max(0, val) : 0);
                  }}
                  placeholder="Ej: 80000"
                  className="cloud-input cloud-input-toy tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Manejo del sobrante cuando el aporte supera lo que falta para completar el 100% */}
          {overflowAmount > 0 && (
            <div className="p-4 rounded-2xl bg-[#fbf5ea] border border-[#e9c68a] space-y-3 text-left">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#8a5d22]">
                    ¡Este regalo solo necesita {formatCop(gift.remainingAmount)} para llegar al 100%!
                  </p>
                  <p className="text-xs text-[#6f4b1d] mt-0.5">
                    El sobrante de <strong className="tabular-nums">{formatCop(overflowAmount)}</strong>{' '}
                    no se pierde: elígenos a qué otro regalo quieres enviarlo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeAmount(gift.remainingAmount)}
                  className="btn-cloud-secondary !min-h-[38px] text-xs !px-3.5"
                >
                  Ajustar a {formatCop(gift.remainingAmount)}
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#23394d] mb-1.5">
                  ¿A qué otro regalo enviamos el sobrante de {formatCop(overflowAmount)}?
                </label>
                <select
                  value={selectedOverflowTarget}
                  onChange={(e) => onSelectOverflowTarget(e.target.value)}
                  className="cloud-input text-sm"
                >
                  {otherAvailableCommunalGifts.map((other) => (
                    <option key={other.id} value={other.id}>
                      {other.title} (faltan {formatCop(other.remainingAmount)})
                    </option>
                  ))}
                  <option value="envelope">
                    Lluvia de Sobres para Gabriel Eduardo
                  </option>
                </select>
              </div>

              <div className="p-3 rounded-xl bg-white/85 border border-[#e9c68a]/60 text-xs text-[#23394d] space-y-1">
                <p className="font-bold text-[#8a5d22]">Así se repartirá tu granito:</p>
                <p className="flex items-center gap-1.5 tabular-nums">
                  <ArrowRight className="w-3.5 h-3.5 text-[#5a9fd4] shrink-0" />
                  <span>
                    <strong>{formatCop(primaryApplied)}</strong> para completar{' '}
                    <strong>{gift.title}</strong> al 100%
                  </span>
                </p>
                {overflowAllocations.map((alloc) => (
                  <p key={alloc.giftId} className="flex items-center gap-1.5 tabular-nums">
                    <ArrowRight className="w-3.5 h-3.5 text-[#5e9e88] shrink-0" />
                    <span>
                      <strong>{formatCop(alloc.amount)}</strong> para{' '}
                      <strong>{alloc.giftTitle}</strong>
                    </span>
                  </p>
                ))}
                {overflowToEnvelope > 0 && (
                  <p className="flex items-center gap-1.5 tabular-nums">
                    <ArrowRight className="w-3.5 h-3.5 text-[#d8a35d] shrink-0" />
                    <span>
                      <strong>{formatCop(overflowToEnvelope)}</strong> para{' '}
                      <strong>Lluvia de Sobres</strong>
                    </span>
                  </p>
                )}
              </div>
            </div>
          )}

          <div>
            <p className="text-xs sm:text-sm font-bold text-[#23394d] mb-2">
              2. ¿Cómo te queda más fácil hacer llegar tu regalo?
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DELIVERY_OPTIONS.map((opt) => {
                const active = deliveryMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeDeliveryMethod(opt.id)}
                    className={`min-h-[48px] p-3 rounded-2xl text-left border transition-all cursor-pointer active:scale-[0.98] ${
                      active
                        ? 'bg-sky-50/90 border-[#5a9fd4] ring-1 ring-[#5a9fd4]/30'
                        : 'bg-white/90 border-sky-100 hover:border-sky-300'
                    }`}
                  >
                    <p className="text-sm font-bold text-[#23394d]">{opt.label}</p>
                    <p className="text-xs text-[#4e677d]">{opt.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {deliveryMethod === 'nequi_llave' && (
            <div className="p-3.5 rounded-2xl bg-[#fbf5ea] border border-[#e9c68a]/70 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#8a5d22]">
                    Nequi y Llave Bre-B de los papás (0% comisiones):
                  </p>
                  <p className="text-base font-bold text-[#23394d] tabular-nums mt-0.5">
                    {nequiNumber}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyNequi}
                    className="btn-cloud-secondary !min-h-[42px] text-xs !px-4"
                  >
                    {copiedNequi ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#5e9e88]" />
                        <span>¡Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#5a9fd4]" />
                        <span>Copiar número</span>
                      </>
                    )}
                  </button>
                  {whatsappContact && (
                    <a
                      href={buildWhatsappUrl(
                        whatsappContact,
                        `Hola Germán y Diana, adjunto mi comprobante de aporte para "${gift.title}" en el Baby Shower de Gabriel Eduardo.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-cloud-secondary !min-h-[42px] text-xs !px-3.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#5e9e88]" />
                      <span>Enviar comprobante</span>
                    </a>
                  )}
                </div>
              </div>

              {nequiQrUrl && (
                <div className="pt-2.5 border-t border-[#e9c68a]/50 flex flex-wrap items-center gap-3">
                  <img
                    src={nequiQrUrl}
                    alt="Código QR Nequi / Bre-B de los papás"
                    loading="lazy"
                    decoding="async"
                    className="w-24 h-24 rounded-xl bg-white p-1 border border-[#e9c68a] object-contain"
                  />
                  <div className="text-xs text-[#6f4b1d] space-y-1">
                    <p className="font-bold flex items-center gap-1">
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Escanea el código QR desde Nequi / Bre-B</span>
                    </p>
                    <a
                      href={nequiQrUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#3d7fb4] hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Ver QR en tamaño grande</span>
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          <p className="text-xs text-[#4e677d] italic leading-relaxed">
            {shortfallNote}
          </p>
        </div>
      )}
    </div>
  );
};
