'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  ExternalLink,
  Gift,
  Heart,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { buildWhatsappUrl, formatCop } from '@/lib/format';
import type {
  DeliveryMethod,
  GiftMode,
  PublicBootstrapPayload,
} from '@/lib/types';
import {
  ToyBlockIcon,
  ToyBottleIcon,
  ToyMoonStarIcon,
  ToyPacifierIcon,
  ToyRattleIcon,
  ToyRockingHorseIcon,
  ToyStackingRingsIcon,
} from './BabyToyIcons';
import { SandPaintedGiftCard } from './SandPaintedGiftCard';

interface RsvpWizardProps {
  initialData: PublicBootstrapPayload;
  isTransitioning: boolean;
  onCloudTransition: (onMidpoint: () => void) => void;
  onRefreshData: () => Promise<void>;
  onBackToIntro: () => void;
}

const STEPS = [
  { id: 1, title: 'Tus datos' },
  { id: 2, title: 'Asistencia' },
  { id: 3, title: 'Regalo' },
  { id: 4, title: 'Dedicatoria' },
];

export const RsvpWizard: React.FC<RsvpWizardProps> = ({
  initialData,
  isTransitioning,
  onCloudTransition,
  onRefreshData,
  onBackToIntro,
}) => {
  const { settings, group, gifts } = initialData;

  const [step, setStep] = useState(1);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [attending, setAttending] = useState(true);
  const [adultsCount, setAdultsCount] = useState(group?.reservedSeats ? Math.min(2, group.reservedSeats) : 1);
  const [childrenCount, setChildrenCount] = useState(0);
  const [companionsNotes, setCompanionsNotes] = useState('');

  const [giftMode, setGiftMode] = useState<GiftMode>('communal');
  const [selectedGiftId, setSelectedGiftId] = useState<string | null>(null);
  const [contributionAmount, setContributionAmount] = useState<number>(100000);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('nequi_llave');
  const [customGiftNote, setCustomGiftNote] = useState('');

  const [dedicationMessage, setDedicationMessage] = useState('');
  const [showDedicationPublicly, setShowDedicationPublicly] = useState(false);
  const [publicDisplayAlias, setPublicDisplayAlias] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    giftTitle: string | null;
  } | null>(null);
  const [copiedNequi, setCopiedNequi] = useState(false);

  const communalGifts = useMemo(
    () => gifts.filter((g) => g.category === 'communal'),
    [gifts],
  );
  const individualGifts = useMemo(
    () => gifts.filter((g) => g.category === 'individual'),
    [gifts],
  );

  const selectedGift = useMemo(
    () => gifts.find((g) => g.id === selectedGiftId) ?? null,
    [gifts, selectedGiftId],
  );

  const babyProgressPercent = ((step - 1) / (STEPS.length - 1)) * 100;

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 1) {
      if (guestName.trim().length < 2) {
        return 'Por favor escribe tu nombre completo.';
      }
      const digits = guestPhone.replace(/[^\d+]/g, '');
      if (!/^\+?\d{7,15}$/.test(digits)) {
        return 'Escribe un número de WhatsApp o teléfono válido (ej: 3001234567).';
      }
    }
    if (targetStep === 2 && attending && adultsCount < 1) {
      return 'Indica al menos 1 adulto si asistirás al baby shower.';
    }
    if (targetStep === 3) {
      if ((giftMode === 'communal' || giftMode === 'individual') && !selectedGiftId) {
        return 'Elige un regalo de la pestaña seleccionada o cambia a "Sobre / Otro" o "Solo confirmar".';
      }
      if (giftMode === 'communal' && contributionAmount < 10000) {
        return 'Para un regalo comunitario indica un aporte desde $10.000 COP.';
      }
    }
    return null;
  };

  const goToStepWithClouds = (nextStep: number) => {
    if (isTransitioning || nextStep === step) return;
    onCloudTransition(() => {
      setStep(nextStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleNext = () => {
    if (isTransitioning) return;
    const err = validateStep(step);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    goToStepWithClouds(Math.min(4, step + 1));
  };

  const handlePrev = () => {
    if (isTransitioning) return;
    setErrorMsg(null);
    goToStepWithClouds(Math.max(1, step - 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isTransitioning || submitting) return;
    const err = validateStep(1) || validateStep(2) || validateStep(3);
    if (err) {
      setErrorMsg(err);
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestName: guestName.trim(),
          guestPhone: guestPhone.trim(),
          attending,
          adultsCount: attending ? adultsCount : 0,
          childrenCount: attending ? childrenCount : 0,
          companionsNotes: companionsNotes.trim() || null,
          groupSlug: group?.slug || null,
          giftMode,
          selectedGiftId:
            giftMode === 'communal' || giftMode === 'individual' ? selectedGiftId : null,
          contributionAmount: giftMode === 'communal' ? contributionAmount : 0,
          deliveryMethod:
            giftMode === 'communal'
              ? deliveryMethod
              : giftMode === 'individual'
                ? 'in_person'
                : giftMode === 'envelope'
                  ? 'envelope'
                  : null,
          customGiftNote: customGiftNote.trim() || null,
          dedicationMessage: dedicationMessage.trim() || null,
          showDedicationPublicly: Boolean(showDedicationPublicly && dedicationMessage.trim()),
          publicDisplayAlias: publicDisplayAlias.trim() || null,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        giftTitle?: string | null;
      };

      if (!response.ok) {
        if (response.status === 409) {
          await onRefreshData();
          setSelectedGiftId(null);
          setStep(3);
        }
        setErrorMsg(data.error || 'No pudimos guardar tu confirmación. Intenta de nuevo.');
        setSubmitting(false);
        return;
      }

      onCloudTransition(() => {
        setSubmittedResult({ giftTitle: data.giftTitle ?? null });
      });
      await onRefreshData();

      window.setTimeout(() => {
        confetti({
          particleCount: 65,
          spread: 70,
          origin: { y: 0.65 },
          colors: ['#85bbe6', '#e9c68a', '#ffffff', '#93c4e8', '#5e9e88'],
        });
      }, 520);
    } catch {
      setErrorMsg('Error de conexión. Revisa tu internet e intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyNequi = async () => {
    try {
      await navigator.clipboard.writeText(settings.nequiNumber);
      setCopiedNequi(true);
      window.setTimeout(() => setCopiedNequi(false), 2000);
    } catch {
      setCopiedNequi(false);
    }
  };

  if (submittedResult) {
    const giftSummaryText =
      giftMode === 'communal' && submittedResult.giftTitle
        ? `Aportaré mi granito de arena (${formatCop(contributionAmount)}) para: ${submittedResult.giftTitle}`
        : giftMode === 'individual' && submittedResult.giftTitle
          ? `Elegí el regalo: ${submittedResult.giftTitle}`
          : giftMode === 'envelope'
            ? 'Participaré con lluvia de sobres'
            : giftMode === 'other'
              ? `Llevaré un detalle especial${customGiftNote ? `: ${customGiftNote}` : ''}`
              : 'Solo confirmación de asistencia';

    const waText = [
      `¡Hola Germán y Diana! Soy ${guestName.trim()}.`,
      attending
        ? `Confirmo con mucha alegría mi asistencia al Baby Shower de ${settings.babyName} (${adultsCount} adulto(s)${childrenCount > 0 ? `, ${childrenCount} niño(s)` : ''}).`
        : `Lamentablemente no podré asistir en persona al Baby Shower de ${settings.babyName}, pero les envío todo mi cariño.`,
      giftSummaryText,
      dedicationMessage.trim() ? `Mensaje para Gabriel: "${dedicationMessage.trim()}"` : '',
    ]
      .filter(Boolean)
      .join('\n');

    return (
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
        className="watercolor-card p-6 sm:p-8 max-w-2xl mx-auto text-center"
      >
        <div className="w-32 h-32 mx-auto mb-3 animate-gentle-bob">
          <img
            src="/illustrations/baby-cloud.png"
            alt="Bebé Gabriel en su nube"
            className="w-full h-full object-contain"
          />
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold mb-3">
          <CheckCircle2 className="w-4 h-4 text-[#5e9e88]" />
          <span>¡Confirmación guardada con éxito!</span>
        </div>

        <h2 className="font-storybook text-3xl sm:text-4xl font-bold text-[#23394d]">
          ¡Gracias por acompañarnos, {guestName.split(' ')[0]}!
        </h2>
        <p className="text-sm sm:text-base text-[#4e677d] mt-2 leading-relaxed">
          {attending
            ? `Germán y Diana te esperan con el corazón abierto para celebrar la llegada de ${settings.babyName}.`
            : `Agradecemos de corazón tu cariño y buenos deseos para ${settings.babyName}.`}
        </p>

        <div className="mt-6 p-4 rounded-2xl bg-sky-50/75 border border-sky-100 text-left space-y-2 text-sm text-[#23394d]">
          <p>
            <strong>Asistencia:</strong>{' '}
            {attending
              ? `Sí asistiré (${adultsCount} adulto${adultsCount === 1 ? '' : 's'}${
                  childrenCount > 0
                    ? `, ${childrenCount} niño${childrenCount === 1 ? '' : 's'}`
                    : ''
                })`
              : 'No podré asistir en persona'}
          </p>
          <p>
            <strong>Detalle:</strong> {giftSummaryText}
          </p>
          {dedicationMessage.trim() && (
            <p>
              <strong>Tu mensaje para Gabriel:</strong> &ldquo;{dedicationMessage.trim()}&rdquo;
            </p>
          )}
        </div>

        {(giftMode === 'communal' || giftMode === 'envelope') && (
          <div className="mt-4 p-4 rounded-2xl bg-[#fbf5ea] border border-[#e9c68a]/80 text-left flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#8a5d22]">
                Si deseas transferir por Nequi o Llave Bre-B:
              </p>
              <p className="text-lg font-bold text-[#23394d] tabular-nums">
                {settings.nequiNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyNequi}
              className="btn-cloud-secondary !min-h-[42px] text-xs !px-4"
            >
              {copiedNequi ? (
                <>
                  <Check className="w-4 h-4 text-[#5e9e88]" />
                  <span>¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#5a9fd4]" />
                  <span>Copiar Nequi / Llave</span>
                </>
              )}
            </button>
          </div>
        )}

        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <a
            href={buildWhatsappUrl(settings.whatsappContact, waText)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-cloud-primary text-sm sm:text-base"
          >
            <MessageCircle className="w-5 h-5" />
            <span>Enviar confirmación por WhatsApp a los papás</span>
          </a>

          <button
            type="button"
            onClick={onBackToIntro}
            className="btn-cloud-secondary text-sm"
          >
            Volver a la invitación
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Encabezado viajero con el bebé sin fondo paseando entre las nubes */}
      <div className="watercolor-card p-4 sm:p-6 mb-5 relative overflow-hidden">
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            type="button"
            disabled={isTransitioning}
            onClick={onBackToIntro}
            className="min-h-[40px] px-3 py-1.5 rounded-full text-xs font-bold text-[#4e677d] hover:text-[#23394d] hover:bg-sky-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ver presentación</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-[#3d7fb4]">
            <img
              src="/illustrations/stork-frame-1.png"
              alt=""
              aria-hidden="true"
              className="w-11 h-9 object-contain animate-cloud-slow"
            />
            <span>Paso {step} de 4</span>
          </div>
        </div>

        {/* Sendero de nubes por donde pasea el bebé Gabriel */}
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
              src="/illustrations/baby-cloud.png"
              alt="Bebé Gabriel paseando por las nubes"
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

          <div className="grid grid-cols-4 gap-1 mt-3">
            {STEPS.map((item) => {
              const isCurrent = item.id === step;
              const isDone = item.id < step;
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
                    {isDone ? <Check className="w-3.5 h-3.5" /> : item.id}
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
        <Cloud
          aria-hidden="true"
          className="hidden sm:block absolute top-5 right-6 w-8 h-8 text-sky-200/70 animate-cloud-slow"
        />

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                ¿Quién nos acompaña hoy?
              </h2>
              <p className="text-sm text-[#4e677d] mt-1">
                Déjanos tu nombre y tu WhatsApp para enviarte el recordatorio cuando definamos la fecha y el lugar.
              </p>
            </div>

            {group && (
              <div className="p-3.5 rounded-2xl bg-sky-50/80 border border-sky-200/70 text-xs sm:text-sm text-[#3d7fb4] font-semibold">
                Invitación especial: <strong>{group.groupName}</strong> (cupos sugeridos:{' '}
                {group.reservedSeats})
              </div>
            )}

            <div>
              <label
                htmlFor="guestName"
                className="block text-sm font-bold text-[#23394d] mb-1.5"
              >
                Nombre completo *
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
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Ej: Laura Camila Benítez o Familia Gómez"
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
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="Ej: 310 555 1234"
                  className="cloud-input cloud-input-toy tabular-nums"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#f5faf7] border border-[#5e9e88]/25 flex items-start gap-2.5 text-xs text-[#3b6657]">
              <Lock className="w-4 h-4 text-[#5e9e88] shrink-0 mt-0.5" />
              <span>
                <strong>Privacidad garantizada:</strong> Tu teléfono y datos personales nunca se muestran en la página pública; solo Germán y Diana pueden verlos en su panel privado.
              </span>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                Tu asistencia al Baby Shower
              </h2>
              <p className="text-sm text-[#4e677d] mt-1">
                Cuéntanos si podrás acompañarnos presencialmente y cuántas personas irán contigo.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAttending(true)}
                className={`min-h-[68px] p-4 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                  attending
                    ? 'bg-sky-50 border-[#5a9fd4] ring-2 ring-[#5a9fd4]/25'
                    : 'bg-white border-sky-100 hover:border-sky-300'
                }`}
              >
                <p className="text-base font-bold text-[#23394d] flex items-center gap-2">
                  <ToyRattleIcon className="w-5 h-5 shrink-0" />
                  <span>¡Sí, allí estaremos!</span>
                </p>
                <p className="text-xs text-[#4e677d] mt-1">
                  Qué alegría celebrar la llegada de Gabriel.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAttending(false)}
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

            {attending && (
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
                        onClick={() => setAdultsCount((c) => Math.min(15, c + 1))}
                        aria-label="Sumar un adulto"
                        className="w-11 h-11 rounded-full border border-sky-200 bg-sky-50/70 flex items-center justify-center text-[#23394d] active:scale-95 cursor-pointer"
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
                        onClick={() => setChildrenCount((c) => Math.min(15, c + 1))}
                        aria-label="Sumar un niño"
                        className="w-11 h-11 rounded-full border border-sky-200 bg-sky-50/70 flex items-center justify-center text-[#23394d] active:scale-95 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="companionsNotes"
                    className="block text-sm font-bold text-[#23394d] mb-1.5"
                  >
                    Nombres de tus acompañantes (opcional)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                      <ToyStackingRingsIcon className="w-5 h-5" />
                    </span>
                    <input
                      id="companionsNotes"
                      type="text"
                      value={companionsNotes}
                      onChange={(e) => setCompanionsNotes(e.target.value)}
                      placeholder="Ej: Carlos y Sofi"
                      className="cloud-input cloud-input-toy"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                Mesa de Regalos (100% opcional)
              </h2>
              <p className="text-sm text-[#4e677d] mt-1 leading-relaxed">
                Tu presencia y tus oraciones son el mejor regalo. Si deseas sumarte a un detalle para Gabriel, puedes elegir cómo hacerlo aquí:
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                {
                  id: 'communal' as GiftMode,
                  label: 'Regalo Comunitario',
                  sub: 'Granito de arena',
                  Icon: ToyStackingRingsIcon,
                },
                {
                  id: 'individual' as GiftMode,
                  label: 'Regalo Individual',
                  sub: 'Lista sugerida',
                  Icon: ToyBlockIcon,
                },
                {
                  id: 'envelope' as GiftMode,
                  label: 'Lluvia de Sobres',
                  sub: 'Aporte libre',
                  Icon: ToyBottleIcon,
                },
                {
                  id: 'other' as GiftMode,
                  label: 'Otro / Solo ir',
                  sub: 'Detalle propio',
                  Icon: ToyRockingHorseIcon,
                },
              ].map((tab) => {
                const active =
                  giftMode === tab.id || (tab.id === 'other' && giftMode === 'none');
                const Icon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setGiftMode(tab.id);
                      setSelectedGiftId(null);
                    }}
                    className={`min-h-[58px] p-2.5 rounded-2xl border text-center transition-all cursor-pointer active:scale-[0.97] flex flex-col items-center justify-center ${
                      active
                        ? 'bg-[#5a9fd4] text-white border-[#5a9fd4] shadow-sm'
                        : 'bg-white text-[#23394d] border-sky-200 hover:border-[#5a9fd4]'
                    }`}
                  >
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

            {giftMode === 'communal' && (
              <div className="space-y-4">
                {communalGifts.length === 0 ? (
                  <p className="text-sm text-[#4e677d] py-4 text-center">
                    Pronto agregaremos más regalos comunitarios aquí.
                  </p>
                ) : (
                  communalGifts.map((gift) => (
                    <SandPaintedGiftCard
                      key={gift.id}
                      gift={gift}
                      isSelected={selectedGiftId === gift.id}
                      contributionAmount={contributionAmount}
                      deliveryMethod={deliveryMethod}
                      nequiNumber={settings.nequiNumber}
                      shortfallNote={settings.communalShortfallNote}
                      onSelectGift={(id) => {
                        setErrorMsg(null);
                        setSelectedGiftId(id);
                      }}
                      onChangeAmount={setContributionAmount}
                      onChangeDeliveryMethod={setDeliveryMethod}
                    />
                  ))
                )}
              </div>
            )}

            {/* Regalos Individuales grandes y sin caja de fondo blanco */}
            {giftMode === 'individual' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {individualGifts.map((gift) => {
                  const isSelected = selectedGiftId === gift.id;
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
                            src={gift.imageUrl}
                            alt={gift.title}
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
                      </div>

                      <div className="mt-3 pt-3 border-t border-sky-100 flex flex-wrap items-center gap-2">
                        {gift.isReserved ? (
                          <span className="w-full py-2.5 px-3 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#3b6657] text-center">
                            ¡Ya fue elegido con mucho cariño!
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setErrorMsg(null);
                              setSelectedGiftId(gift.id);
                            }}
                            className={
                              isSelected
                                ? 'btn-cloud-primary !min-h-[44px] text-xs flex-1'
                                : 'btn-cloud-secondary !min-h-[44px] text-xs flex-1'
                            }
                          >
                            {isSelected ? (
                              <>
                                <ToyBlockIcon tone="light" className="w-4 h-4 shrink-0" />
                                <span>Elegido por ti</span>
                                <Check className="w-4 h-4 shrink-0" />
                              </>
                            ) : (
                              <>
                                <ToyBlockIcon className="w-4 h-4 shrink-0" />
                                <span>Elegir este regalo</span>
                              </>
                            )}
                          </button>
                        )}

                        {gift.referenceUrl && !gift.isReserved && (
                          <a
                            href={gift.referenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] px-3 rounded-full text-xs font-bold text-[#4e677d] hover:bg-sky-50 inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Referencia</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {giftMode === 'envelope' && (
              <div className="p-5 rounded-2xl bg-[#fbf5ea] border border-[#e9c68a]/80 space-y-3">
                <h4 className="font-storybook text-2xl font-bold text-[#23394d]">
                  Lluvia de Sobres con Amor
                </h4>
                <p className="text-sm text-[#4e677d] leading-relaxed">
                  Si prefieres obsequiar un detalle libre, puedes llevar tu sobre el día del baby shower o enviarlo sin comisiones por Nequi / Llave Bre-B al{' '}
                  <strong className="text-[#23394d] tabular-nums">{settings.nequiNumber}</strong>.
                </p>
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
              </div>
            )}

            {(giftMode === 'other' || giftMode === 'none') && (
              <div className="p-5 rounded-2xl bg-sky-50/75 border border-sky-200/70 space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setGiftMode('other')}
                    className={`min-h-[42px] px-4 rounded-full text-xs font-bold border cursor-pointer ${
                      giftMode === 'other'
                        ? 'bg-[#5a9fd4] text-white border-[#5a9fd4]'
                        : 'bg-white text-[#23394d] border-sky-200'
                    }`}
                  >
                    Llevaré otro detalle sorpresa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGiftMode('none');
                      setCustomGiftNote('');
                    }}
                    className={`min-h-[42px] px-4 rounded-full text-xs font-bold border cursor-pointer ${
                      giftMode === 'none'
                        ? 'bg-[#5a9fd4] text-white border-[#5a9fd4]'
                        : 'bg-white text-[#23394d] border-sky-200'
                    }`}
                  >
                    Solo confirmar mi asistencia
                  </button>
                </div>

                {giftMode === 'other' && (
                  <div>
                    <label
                      htmlFor="customGiftNote"
                      className="block text-sm font-bold text-[#23394d] mb-1.5"
                    >
                      ¿Qué detalle te gustaría llevar? (opcional, puedes dejarlo en blanco si es sorpresa)
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                        <ToyRockingHorseIcon className="w-5 h-5" />
                      </span>
                      <input
                        id="customGiftNote"
                        type="text"
                        value={customGiftNote}
                        onChange={(e) => setCustomGiftNote(e.target.value)}
                        placeholder="Ej: Pañales etapa RN, ropita o detalle sorpresa"
                        className="cloud-input cloud-input-toy"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                Un mensaje de amor para Gabriel
              </h2>
              <p className="text-sm text-[#4e677d] mt-1">
                Escribe una bendición o unas palabras bonitas que sus papás guardarán como recuerdo de este día.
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
                  placeholder="Ej: Bienvenido Gabriel Eduardo, que Dios ilumine siempre cada uno de tus pasos..."
                  className="cloud-input cloud-input-toy !min-h-[120px] resize-y"
                />
              </div>
            </div>

            {dedicationMessage.trim().length > 0 && (
              <div className="p-4 rounded-2xl bg-sky-50/75 border border-sky-200/80 space-y-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showDedicationPublicly}
                    onChange={(e) => setShowDedicationPublicly(e.target.checked)}
                    className="mt-1 w-5 h-5 accent-[#5a9fd4] cursor-pointer"
                  />
                  <span className="text-sm text-[#23394d] font-semibold leading-snug">
                    Compartir solo este mensaje en el Muro de Deseos en las Nubes{' '}
                    <span className="block text-xs font-normal text-[#4e677d] mt-0.5">
                      Tu teléfono nunca se muestra. Si lo deseas, puedes poner un apodo corto abajo.
                    </span>
                  </span>
                </label>

                {showDedicationPublicly && (
                  <div>
                    <label
                      htmlFor="publicDisplayAlias"
                      className="block text-xs font-bold text-[#23394d] mb-1"
                    >
                      Nombre o firma pública en la nubecita (opcional)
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
                )}
              </div>
            )}

            <div className="p-4 rounded-2xl bg-white border border-sky-100 text-xs sm:text-sm text-[#4e677d] space-y-1">
              <p className="font-bold text-[#23394d]">Resumen de tu confirmación:</p>
              <p>• Nombre: {guestName}</p>
              <p>
                • Asistencia:{' '}
                {attending
                  ? `Sí asistiré (${adultsCount} adulto${adultsCount === 1 ? '' : 's'}${
                      childrenCount > 0 ? `, ${childrenCount} niño(s)` : ''
                    })`
                  : 'No podré asistir'}
              </p>
              <p>
                • Regalo:{' '}
                {selectedGift
                  ? giftMode === 'communal'
                    ? `Granito de arena (${formatCop(contributionAmount)}) para ${selectedGift.title}`
                    : selectedGift.title
                  : giftMode === 'envelope'
                    ? 'Lluvia de sobres'
                    : giftMode === 'other'
                      ? customGiftNote || 'Otro detalle sorpresa'
                      : 'Solo confirmación de asistencia'}
              </p>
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
          {step > 1 ? (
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
              <span>{submitting ? 'Guardando...' : 'Confirmar mi asistencia'}</span>
              <Sparkles className="w-4 h-4" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
