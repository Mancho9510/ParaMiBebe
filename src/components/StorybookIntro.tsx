'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Cloud, Heart, MapPin, SkipForward, Sparkles } from 'lucide-react';
import { formatEventDate } from '@/lib/format';
import type { PublicEventSettings, PublicGroupGreeting } from '@/lib/types';
import { StorkStopMotion } from './StorkStopMotion';

interface StorybookIntroProps {
  settings: PublicEventSettings;
  group: PublicGroupGreeting | null;
  alreadySeen: boolean;
  onStartConfirm: () => void;
  onSkipToForm: () => void;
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
  alreadySeen,
  onStartConfirm,
  onSkipToForm,
}) => {
  const [countdown, setCountdown] = useState<CountdownParts | null>(() =>
    getCountdown(settings.eventDate),
  );
  const [activeFlight, setActiveFlight] = useState(true);

  useEffect(() => {
    const t = window.setTimeout(() => setActiveFlight(false), 3200);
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

  const formattedDate = formatEventDate(settings.eventDate);

  const calendarUrl = React.useMemo(() => {
    if (!settings.eventDate) return null;
    const start = new Date(settings.eventDate);
    if (Number.isNaN(start.getTime())) return null;
    const end = new Date(start.getTime() + 3 * 60 * 60 * 1000);
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `Baby Shower de ${settings.babyName}`,
      dates: `${fmt(start)}/${fmt(end)}`,
      details: `${settings.invitationPhrase} — Papás: ${settings.parentsNames}`,
      location: [settings.locationName, settings.locationAddress].filter(Boolean).join(', '),
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }, [settings]);

  return (
    <section className="relative min-h-[100dvh] flex flex-col items-center justify-center px-4 py-12 sm:py-14 overflow-hidden">
      {/* Acto 1: Nubes frontales reales abriéndose para dar paso a la escena */}
      <motion.img
        src="/illustrations/cloud-fluffy-1.png"
        alt=""
        aria-hidden="true"
        initial={{ x: '-4vw', opacity: 0.96, scale: 1.08 }}
        animate={{ x: '-58vw', opacity: 0.35, scale: 0.96 }}
        transition={{ duration: 1.9, delay: 0.25, ease: [0.23, 1, 0.32, 1] }}
        className="pointer-events-none fixed top-[14%] left-0 w-[70vw] sm:w-[46vw] h-auto z-20 select-none"
      />
      <motion.img
        src="/illustrations/cloud-fluffy-2.png"
        alt=""
        aria-hidden="true"
        initial={{ x: '4vw', opacity: 0.96, scale: 1.08 }}
        animate={{ x: '62vw', opacity: 0.35, scale: 0.96 }}
        transition={{ duration: 2.0, delay: 0.3, ease: [0.23, 1, 0.32, 1] }}
        className="pointer-events-none fixed top-[22%] right-0 w-[74vw] sm:w-[48vw] h-auto z-20 select-none"
      />

      {/* Nube intermedia que la cigüeña atraviesa durante el vuelo */}
      <motion.img
        src="/illustrations/cloud-fluffy-3.png"
        alt=""
        aria-hidden="true"
        initial={{ x: '-26vw', y: '-4vh', opacity: 0.88, scale: 0.9 }}
        animate={{ x: '24vw', y: '2vh', opacity: 0, scale: 1.05 }}
        transition={{ duration: 2.6, delay: 0.55, ease: [0.4, 0, 0.2, 1] }}
        className="pointer-events-none absolute top-[18%] left-[12%] w-52 sm:w-72 h-auto z-20 select-none"
      />

      <div className="w-full max-w-2xl mx-auto text-center relative z-10 flex flex-col items-center">
        {/* Saludo personalizado si viene de un enlace familiar */}
        {group && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 2.15, ease: [0.23, 1, 0.32, 1] }}
            className="mb-3 px-5 py-2.5 rounded-2xl bg-white/85 border border-sky-200/80 shadow-[0_8px_22px_-12px_rgba(35,57,77,0.2)] max-w-lg"
          >
            <p className="text-sm font-bold text-[#3d7fb4] flex items-center justify-center gap-1.5">
              <Heart className="w-4 h-4 fill-[#5a9fd4]/25 text-[#5a9fd4]" />
              <span>Para: {group.groupName}</span>
            </p>
            <p className="text-xs sm:text-sm text-[#4e677d] mt-1 leading-relaxed">
              {group.customMessage}
            </p>
          </motion.div>
        )}

        {/* Acto 2: Cigüeña Stop-Motion atravesando nubes y acercándose hacia las letras */}
        <div className="relative w-full max-w-[330px] sm:max-w-[430px] mx-auto my-1">
          <motion.div
            initial={{ opacity: 0, x: '-55vw', y: '-12vh', scale: 0.52, rotate: -6 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
            transition={{
              duration: 2.35,
              delay: 0.45,
              ease: [0.23, 1, 0.32, 1],
            }}
            className="relative z-10"
          >
            <StorkStopMotion activeFlight={activeFlight} className="w-full" />
          </motion.div>

          {/* Nube acuarela suave debajo mientras llega la cigüeña */}
          <motion.img
            src="/illustrations/cloud-fluffy-2.png"
            alt=""
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 0.85, scale: 1 }}
            transition={{ duration: 1.2, delay: 1.5, ease: [0.23, 1, 0.32, 1] }}
            className="pointer-events-none mx-auto -mt-8 w-64 sm:w-80 h-auto opacity-80 select-none"
          />
        </div>

        {/* Acto 3: Las letras nacen al llegar la cigüeña */}
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 2.1, ease: [0.23, 1, 0.32, 1] }}
          className="text-base sm:text-lg font-medium text-[#4e677d] max-w-xl leading-relaxed px-2 -mt-2"
        >
          {settings.invitationPhrase}
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.85, delay: 2.35, ease: [0.23, 1, 0.32, 1] }}
          className="font-storybook text-4xl sm:text-6xl font-bold text-[#23394d] tracking-[-0.02em] leading-[1.08] mt-3"
        >
          {settings.babyName}
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 2.6, ease: [0.23, 1, 0.32, 1] }}
          className="mt-3 flex flex-col items-center gap-1"
        >
          <span className="text-xs sm:text-sm font-semibold text-[#6c8499]">
            Con todo el amor de sus papás
          </span>
          <span className="text-sm sm:text-base font-bold text-[#3d7fb4]">
            {settings.parentsNames}
          </span>
        </motion.div>

        {/* Acto 4: Tarjeta de Fecha y Lugar */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 2.85, ease: [0.23, 1, 0.32, 1] }}
          className="watercolor-card mt-6 px-5 py-4 w-full max-w-lg text-left sm:text-center"
        >
          {formattedDate ? (
            <div className="space-y-2">
              <div className="flex items-center sm:justify-center gap-2 text-[#23394d] font-bold text-sm sm:text-base capitalize">
                <Calendar className="w-4 h-4 text-[#5a9fd4] shrink-0" />
                <span>
                  {formattedDate}
                  {settings.eventTimeLabel ? ` · ${settings.eventTimeLabel}` : ''}
                </span>
              </div>
              {(settings.locationName || settings.locationAddress) && (
                <div className="flex items-start sm:justify-center gap-2 text-xs sm:text-sm text-[#4e677d]">
                  <MapPin className="w-4 h-4 text-[#d8a35d] shrink-0 mt-0.5" />
                  <span>
                    {[settings.locationName, settings.locationAddress]
                      .filter(Boolean)
                      .join(' — ')}
                  </span>
                </div>
              )}
              {countdown && (
                <div className="pt-2 flex items-center justify-start sm:justify-center gap-2 text-xs font-bold text-[#3d7fb4] tabular-nums">
                  <Sparkles className="w-3.5 h-3.5 text-[#d8a35d]" />
                  <span>
                    Faltan {countdown.days} días, {countdown.hours}h y {countdown.minutes}m
                  </span>
                </div>
              )}
              <div className="pt-2 flex flex-wrap sm:justify-center gap-2">
                {settings.mapsUrl && (
                  <a
                    href={settings.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-cloud-secondary text-xs !min-h-[40px] !px-4"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#5a9fd4]" />
                    Ver ubicación
                  </a>
                )}
                {calendarUrl && (
                  <a
                    href={calendarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-cloud-secondary text-xs !min-h-[40px] !px-4"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#d8a35d]" />
                    Agendar fecha
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-start sm:items-center gap-3 sm:justify-center">
              <div className="w-10 h-10 rounded-full bg-sky-100/80 flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5 text-[#5a9fd4]" />
              </div>
              <div className="text-left">
                <p className="text-sm font-bold text-[#23394d]">
                  Fecha y lugar: Muy pronto por definir
                </p>
                <p className="text-xs sm:text-sm text-[#4e677d]">
                  Confirma tu asistencia hoy y te avisaremos por WhatsApp apenas fijemos el día y la hora.
                </p>
              </div>
            </div>
          )}
        </motion.div>

        {/* Botón protagonista final + Saltar siempre accesible */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 3.05, ease: [0.23, 1, 0.32, 1] }}
          className="mt-7 flex flex-col items-center gap-3 w-full"
        >
          <button
            type="button"
            onClick={onStartConfirm}
            className="btn-cloud-primary text-base sm:text-lg px-8 py-3.5 w-full sm:w-auto min-w-[260px]"
          >
            <Sparkles className="w-5 h-5" />
            <span>Confirmar Asistencia</span>
          </button>
        </motion.div>

        <button
          type="button"
          onClick={onSkipToForm}
          className="mt-2 min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold text-[#4e677d] hover:text-[#23394d] hover:bg-white/60 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <SkipForward className="w-3.5 h-3.5" />
          <span>
            {alreadySeen
              ? 'Ya vi la presentación · Ir directo al formulario'
              : 'Saltar presentación'}
          </span>
        </button>
      </div>
    </section>
  );
};
