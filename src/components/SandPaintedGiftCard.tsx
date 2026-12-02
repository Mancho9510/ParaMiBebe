'use client';

import React, { useEffect, useRef } from 'react';
import { Check, Copy, ExternalLink, Sparkles } from 'lucide-react';
import { formatCop } from '@/lib/format';
import type { DeliveryMethod, PublicGift } from '@/lib/types';
import { ToyBottleIcon, ToyStackingRingsIcon } from './BabyToyIcons';

interface SandPaintedGiftCardProps {
  gift: PublicGift;
  isSelected: boolean;
  contributionAmount: number;
  deliveryMethod: DeliveryMethod;
  nequiNumber: string;
  shortfallNote: string;
  onSelectGift: (giftId: string) => void;
  onChangeAmount: (amount: number) => void;
  onChangeDeliveryMethod: (method: DeliveryMethod) => void;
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
  shortfallNote,
  onSelectGift,
  onChangeAmount,
  onChangeDeliveryMethod,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedNequi, setCopiedNequi] = React.useState(false);

  const previewAdded = isSelected ? Math.max(0, contributionAmount) : 0;
  const safeTarget = Math.max(1, gift.targetAmount || 1);
  const previewTotal = Math.min(gift.targetAmount, gift.collectedAmount + previewAdded);
  const previewPercent = Math.min(100, Math.round((previewTotal / safeTarget) * 100));
  const basePercent = gift.progressPercent;

  // Granitos de arena dorados y celestes cayendo dentro de la silueta del regalo
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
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
  }, [isSelected, previewPercent]);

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

  const communalMessage =
    gift.contributorsCount === 0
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
        isSelected
          ? 'border-[#5a9fd4] ring-2 ring-[#5a9fd4]/25 shadow-[0_18px_40px_-14px_rgba(61,127,180,0.3)]'
          : 'hover:border-[#5a9fd4]/45'
      }`}
    >
      <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
        {/* Regalo protagonista más grande, 100% sin fondo y con línea de llenado SOLO sobre su silueta */}
        <div
          onClick={() => onSelectGift(gift.id)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectGift(gift.id);
            }
          }}
          className="relative w-56 h-56 sm:w-64 sm:h-64 shrink-0 cursor-pointer select-none"
        >
          {/* Capa base: silueta transparente en boceto suave sin pintar */}
          <img
            src={gift.imageUrl}
            alt={gift.title}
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
          <span className="absolute -bottom-1 right-2 px-3 py-1 rounded-full bg-white/95 border border-sky-200/80 text-xs font-bold text-[#23394d] tabular-nums shadow-sm">
            {previewPercent}% pintado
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
                className="h-full rounded-full bg-gradient-to-r from-[#85bbe6] to-[#5a9fd4] transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
                style={{ width: `${basePercent}%` }}
              />
              {isSelected && previewPercent > basePercent && (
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
                {isSelected && previewAdded > 0 && (
                  <span className="text-[#b87f35] font-bold">
                    {' '}
                    + tu granito ({formatCop(previewAdded)})
                  </span>
                )}
              </span>
              <span>
                {gift.remainingAmount > 0
                  ? `Faltan ${formatCop(Math.max(0, gift.targetAmount - previewTotal))}`
                  : '¡Meta completada con amor!'}
              </span>
            </div>
          </div>

          {/* Mensaje cálido sin PII */}
          <p className="mt-2.5 text-xs sm:text-sm font-semibold text-[#3d7fb4] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#d8a35d] shrink-0" />
            <span>{communalMessage}</span>
          </p>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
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

            {gift.referenceUrl && (
              <a
                href={gift.referenceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 py-2 rounded-full text-xs font-bold text-[#4e677d] hover:text-[#23394d] hover:bg-sky-50 inline-flex items-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Ver referencia sugerida</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Configurador del aporte al seleccionar este regalo */}
      {isSelected && (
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
                  min={10000}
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
            <div className="p-3.5 rounded-2xl bg-[#fbf5ea] border border-[#e9c68a]/70 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#8a5d22]">
                  Nequi y Llave Bre-B de los papás (0% comisiones):
                </p>
                <p className="text-base font-bold text-[#23394d] tabular-nums mt-0.5">
                  {nequiNumber}
                </p>
              </div>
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
