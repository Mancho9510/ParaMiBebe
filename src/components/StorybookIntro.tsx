'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Cloud, Heart, SkipForward, Sparkles, UserCheck } from 'lucide-react';
import { getThemeAsset } from '@/lib/theme-assets';
import type {
  PublicEventSettings,
  PublicGroupGreeting,
  PublicSuperGroupLanding,
} from '@/lib/types';
import { ToyPacifierIcon, ToyRattleIcon } from './BabyToyIcons';
import { BalloonNameHeading } from './BalloonNameHeading';
import { CalendarEventCard } from './CalendarEventCard';
import { StorkStopMotion } from './StorkStopMotion';

interface StorybookIntroProps {
  settings: PublicEventSettings;
  group: PublicGroupGreeting | null;
  superGroupLanding?: PublicSuperGroupLanding | null;
  savedGuestHint?: { firstName: string } | null;
  colorMode: 'light' | 'dark';
  alreadySeen: boolean;
  wishesCount: number;
  onStartConfirm: () => void;
  onSkipToForm: () => void;
  onOpenMural: () => void;
  onOpenMyRsvp?: () => void;
}

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
}

function getCountdown(isoDate: string | null): CountdownParts | null {
  if (!isoDate) return null;
  const target = new Date(isoDate).getTime();
  if (Number.isNaN(target)) return null;
  const diff = target - Date.now();
  if (diff <= 0) return null;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  return { days, hours, minutes };
}

export const StorybookIntro: React.FC<StorybookIntroProps> = ({
  settings,
  group,
  superGroupLanding = null,
  savedGuestHint = null,
  colorMode,
  alreadySeen,
  wishesCount,
  onStartConfirm,
  onSkipToForm,
  onOpenMural,
  onOpenMyRsvp,
}) => {
  const themeVariant = settings.themeVariant ?? 'boy';
  const [countdown, setCountdown] = useState<CountdownParts | null>(() =>
    getCountdown(settings.eventDate),
  );
  const [activeFlight, setActiveFlight] = useState(true);

  useEffect(() => {
    const t = window.setTimeout(() => setActiveFlight(false), 4200);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!settings.eventDate) return;
    setCountdown(getCountdown(settings.eventDate));
    const id = window.setInterval(() => {
      setCountdown(getCountdown(settings.eventDate));
    }, 30_000);
    return () => window.clearInterval(id);
  }, [settings.eventDate]);

  return (
    <section className="relative flex-1 flex flex-col items-center justify-center px-5 pt-20 pb-8 md:pt-20 md:pb-8 overflow-x-clip">
      {/* Acto 1 (0.0s - 1.8s): Más tiempo de nubes al comienzo antes de abrirse */}
      <motion.img
        src={getThemeAsset('cloud-fluffy-1.png', themeVariant)}
        alt=""
        aria-hidden="true"
        initial={{ x: '-4vw', opacity: 0.96, scale: 1.08 }}
        animate={{ x: '-64vw', opacity: 0, scale: 0.98 }}
        transition={{ duration: 2.9, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed top-[13%] left-0 w-[74vw] sm:w-[46vw] h-auto z-20 select-none"
      />
      <motion.img
        src={getThemeAsset('cloud-fluffy-2.png', themeVariant)}
        alt=""
        aria-hidden="true"
        initial={{ x: '4vw', opacity: 0.96, scale: 1.08 }}
        animate={{ x: '66vw', opacity: 0, scale: 0.98 }}
        transition={{ duration: 2.9, delay: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed top-[21%] right-0 w-[78vw] sm:w-[48vw] h-auto z-20 select-none"
      />

      {/* Nube intermedia suave que cruza justo antes de entrar la cigüeña */}
      <motion.img
        src={getThemeAsset('cloud-fluffy-3.png', themeVariant)}
        alt=""
        aria-hidden="true"
        initial={{ x: '-24vw', y: '-2vh', opacity: 0.8, scale: 0.94 }}
        animate={{ x: '26vw', y: '2vh', opacity: 0, scale: 1.05 }}
        transition={{ duration: 3.1, delay: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute top-[18%] left-[12%] w-52 sm:w-72 h-auto z-20 select-none"
      />

      {/* Figuritas infantiles de acuarela flotando en los márgenes de escritorio (0 scroll en PC) */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, y: 14, scale: 0.92 }}
        animate={{ opacity: 0.94, y: 0, scale: 1 }}
        transition={{ duration: 1.1, delay: 3.05, ease: [0.22, 1, 0.36, 1] }}
        className="hidden lg:block pointer-events-none select-none fixed top-[16%] left-[3.5%] xl:left-[7%] w-24 xl:w-28 z-10 -rotate-6"
      >
        <img
          src={getThemeAsset('deco-rattle.png', themeVariant)}
          alt=""
          className="w-full h-auto object-contain animate-gentle-bob drop-shadow-[0_10px_18px_rgba(61,127,180,0.16)]"
        />
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, y: 14, scale: 0.92 }}
        animate={{ opacity: 0.94, y: 0, scale: 1 }}
        transition={{ duration: 1.1, delay: 3.25, ease: [0.22, 1, 0.36, 1] }}
        className="hidden lg:block pointer-events-none select-none fixed bottom-[12%] left-[4.5%] xl:left-[8%] w-28 xl:w-32 z-10 rotate-3"
      >
        <img
          src={getThemeAsset('deco-blocks.png', themeVariant)}
          alt=""
          className="w-full h-auto object-contain animate-cloud-slow drop-shadow-[0_10px_18px_rgba(61,127,180,0.16)]"
        />
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, y: 14, scale: 0.92 }}
        animate={{ opacity: 0.94, y: 0, scale: 1 }}
        transition={{ duration: 1.1, delay: 3.15, ease: [0.22, 1, 0.36, 1] }}
        className="hidden lg:block pointer-events-none select-none fixed top-[17%] right-[3.5%] xl:right-[7%] w-24 xl:w-28 z-10 rotate-6"
      >
        <img
          src={getThemeAsset('deco-pacifier.png', themeVariant)}
          alt=""
          className="w-full h-auto object-contain animate-cloud-reverse drop-shadow-[0_10px_18px_rgba(61,127,180,0.16)]"
        />
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, y: 14, scale: 0.92 }}
        animate={{ opacity: 0.94, y: 0, scale: 1 }}
        transition={{ duration: 1.1, delay: 3.4, ease: [0.22, 1, 0.36, 1] }}
        className="hidden lg:block pointer-events-none select-none fixed bottom-[12%] right-[4.5%] xl:right-[8%] w-28 xl:w-32 z-10 -rotate-3"
      >
        <img
          src={getThemeAsset('deco-booties.png', themeVariant)}
          alt=""
          className="w-full h-auto object-contain animate-gentle-bob drop-shadow-[0_10px_18px_rgba(61,127,180,0.16)]"
        />
      </motion.div>

      <div className="w-full max-w-2xl mx-auto text-center relative z-10 flex flex-col items-center">
        {/* Saludo personalizado si viene de un enlace familiar o de un súper grupo */}
        {group && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 3.0, ease: [0.22, 1, 0.36, 1] }}
            className="mb-2 px-4 py-2 rounded-2xl bg-white/85 border border-sky-200/80 shadow-[0_8px_22px_-12px_rgba(35,57,77,0.2)] max-w-lg"
          >
            <p className="text-xs sm:text-sm font-bold text-[#3d7fb4] flex flex-wrap items-center justify-center gap-1.5">
              <Heart className="w-3.5 h-3.5 fill-[#5a9fd4]/25 text-[#5a9fd4]" />
              <span>Para: {group.groupName}</span>
              {group.superGroup && (
                <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-[#23394d]">
                  {group.superGroup.name}
                </span>
              )}
            </p>
            <p className="text-xs text-[#4e677d] mt-0.5 leading-snug">
              {group.customMessage}
            </p>
            {group.showGroupAttendees && !group.isOpenGroup && group.confirmedSeatsCount > 0 && (
              <p className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-[11px] font-bold text-[#23394d]">
                {group.remainingSeats === 0
                  ? `✓ Cupos de tu familia confirmados (${group.confirmedSeatsCount}/${group.reservedSeats}) · Entra para dejar tu mensaje o regalo`
                  : `${group.confirmedSeatsCount} de ${group.reservedSeats} cupos anotados · quedan ${group.remainingSeats}`}
              </p>
            )}
            {group.isOpenGroup && (
              <p className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-[11px] font-bold text-[#23394d]">
                Invitación personal · Máximo {group.maxSeatsPerRsvp}{' '}
                {group.maxSeatsPerRsvp === 1 ? 'persona' : 'personas'} por registro
              </p>
            )}
          </motion.div>
        )}

        {!group && superGroupLanding && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 3.0, ease: [0.22, 1, 0.36, 1] }}
            className="mb-2 px-4 py-2 rounded-2xl bg-white/85 border border-sky-200/80 shadow-[0_8px_22px_-12px_rgba(35,57,77,0.2)] max-w-lg"
          >
            <p className="text-xs sm:text-sm font-bold text-[#3d7fb4] flex items-center justify-center gap-1.5">
              <Heart className="w-3.5 h-3.5 fill-[#5a9fd4]/25 text-[#5a9fd4]" />
              <span>Para: {superGroupLanding.name}</span>
            </p>
            {superGroupLanding.customMessage && (
              <p className="text-xs text-[#4e677d] mt-0.5 leading-snug">
                {superGroupLanding.customMessage}
              </p>
            )}
            <p className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-[11px] font-bold text-[#23394d]">
              {superGroupLanding.families.length}{' '}
              {superGroupLanding.families.length === 1 ? 'familia reunida' : 'familias reunidas'} · Elige tu familia al entrar
            </p>
          </motion.div>
        )}

        {/* Acto 2 (1.25s - 3.95s): La cigüeña ingresa suavemente y se posiciona en su centro */}
        <div className="relative w-[270px] sm:w-[310px] md:w-[clamp(200px,28vh,330px)] mx-auto">
          <motion.div
            initial={{ opacity: 0, x: '-62vw', y: '-9vh', scale: 0.72, rotate: -5 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
            transition={{
              duration: 2.7,
              delay: 1.25,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="relative z-10"
          >
            <StorkStopMotion
              activeFlight={activeFlight}
              themeVariant={themeVariant}
              babyName={settings.babyName}
              className="w-full"
            />
          </motion.div>

          <motion.img
            src={getThemeAsset('cloud-fluffy-2.png', themeVariant)}
            alt=""
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: colorMode === 'dark' ? 0.5 : 0.78, scale: 1 }}
            transition={{ duration: 1.5, delay: 2.35, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none mx-auto -mt-6 w-52 sm:w-64 md:w-[clamp(180px,24vh,270px)] h-auto select-none"
          />
        </div>

        {/* Acto 3: Textos apareciendo suavemente + globos elásticos del nombre */}
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 2.75, ease: [0.22, 1, 0.36, 1] }}
          className="text-sm sm:text-base md:text-[clamp(0.95rem,1.9vh,1.1rem)] font-medium text-[#4e677d] max-w-xl leading-relaxed px-2 -mt-1"
        >
          {settings.invitationPhrase}
        </motion.p>

        <BalloonNameHeading
          name={settings.babyName}
          themeVariant={themeVariant}
          balloonStyle={settings.balloonStyle ?? 'watercolor_bubble'}
          colorMode={colorMode}
          baseDelay={2.95}
        />

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 3.6, ease: [0.22, 1, 0.36, 1] }}
          className="mt-2 flex flex-col items-center gap-0.5"
        >
          <span className="text-xs font-semibold text-[#6c8499]">
            Con todo el amor de sus papás
          </span>
          <span className="text-sm sm:text-base font-bold text-[#3d7fb4]">
            {settings.parentsNames}
          </span>
        </motion.div>

        {/* Tarjeta de Fecha, Lugar y Calendario */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 3.85, ease: [0.22, 1, 0.36, 1] }}
          className="mt-4 md:mt-3.5 w-full flex justify-center"
        >
          <CalendarEventCard
            settings={settings}
            groupSlug={group?.slug ?? null}
            countdown={countdown}
            variant="intro"
          />
        </motion.div>

        {/* Botón protagonista + acceso rápido para cambiar o agregar regalos */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 4.1, ease: [0.22, 1, 0.36, 1] }}
          className="mt-4 md:mt-3.5 flex flex-col items-center gap-2 w-full"
        >
          <button
            type="button"
            onClick={onStartConfirm}
            className="btn-cloud-primary text-base px-8 py-3 w-full sm:w-auto min-w-[250px]"
          >
            <ToyRattleIcon tone="light" className="w-5 h-5 shrink-0" />
            <span>
              {!group && superGroupLanding
                ? 'Elegir mi familia y confirmar'
                : 'Confirmar Asistencia'}
            </span>
            <Sparkles className="w-4 h-4 shrink-0" />
          </button>

          {savedGuestHint && onOpenMyRsvp && (
            <button
              type="button"
              onClick={onOpenMyRsvp}
              className="btn-cloud-secondary !min-h-[42px] text-xs sm:text-sm !px-5 border-emerald-300 bg-emerald-50/90 text-emerald-900"
            >
              <UserCheck className="w-4 h-4 text-[#5e9e88]" />
              <span>¡Hola {savedGuestHint.firstName}! Ver o cambiar mis regalos</span>
            </button>
          )}
        </motion.div>

        <div className="mt-2.5 pb-1 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onSkipToForm}
            className="min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold text-[#4e677d] hover:text-[#23394d] hover:bg-white/60 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ToyPacifierIcon className="w-4 h-4 shrink-0" />
            <SkipForward className="w-3.5 h-3.5" />
            <span>
              {alreadySeen
                ? 'Ya vi la presentación · Ir directo'
                : 'Saltar presentación'}
            </span>
          </button>

          {onOpenMyRsvp && !savedGuestHint && (
            <button
              type="button"
              onClick={onOpenMyRsvp}
              className="min-h-[40px] px-4 py-1.5 rounded-full text-xs font-bold text-[#3b6657] hover:text-[#23394d] bg-emerald-50/85 hover:bg-emerald-50 border border-emerald-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#5e9e88]" />
              <span>¿Ya te inscribiste? Cambiar o agregar regalos</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenMural}
            className="min-h-[40px] px-4 py-1.5 rounded-full text-xs font-bold text-[#3d7fb4] hover:text-[#23394d] bg-white/65 hover:bg-white border border-sky-200/70 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Cloud className="w-3.5 h-3.5 text-[#5a9fd4]" />
            <span>
              Muro de Deseos{wishesCount > 0 ? ` (${wishesCount})` : ''}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};
