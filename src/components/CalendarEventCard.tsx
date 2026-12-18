'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Calendar, CalendarPlus, Cloud, Download, MapPin, Sparkles } from 'lucide-react';
import {
  buildCalendarDownloadPath,
  buildGoogleCalendarUrl,
  buildShortInviteUrl,
  EVENT_DURATION_HOURS,
  getCalendarLeafParts,
} from '@/lib/calendar';
import { formatEventDate } from '@/lib/format';
import type { PublicEventSettings } from '@/lib/types';

interface CalendarEventCardProps {
  settings: PublicEventSettings;
  groupSlug?: string | null;
  countdown?: { days: number; hours: number; minutes: number } | null;
  variant?: 'intro' | 'confirmation';
  className?: string;
}

export const CalendarEventCard: React.FC<CalendarEventCardProps> = ({
  settings,
  groupSlug,
  countdown,
  variant = 'intro',
  className = '',
}) => {
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const formattedDate = useMemo(
    () => formatEventDate(settings.eventDate),
    [settings.eventDate],
  );
  const leaf = useMemo(
    () => getCalendarLeafParts(settings.eventDate),
    [settings.eventDate],
  );
  const shortInviteUrl = useMemo(
    () => buildShortInviteUrl(origin, groupSlug),
    [origin, groupSlug],
  );
  const googleCalendarUrl = useMemo(
    () => buildGoogleCalendarUrl({ settings, shortInviteUrl }),
    [settings, shortInviteUrl],
  );
  const icsDownloadUrl = useMemo(
    () => buildCalendarDownloadPath(groupSlug),
    [groupSlug],
  );

  const isIntro = variant === 'intro';
  const paddingClass = isIntro ? 'px-4 py-3.5 sm:px-5 sm:py-4' : 'p-4 sm:p-5';

  if (!formattedDate || !leaf || !googleCalendarUrl) {
    return (
      <div
        className={`watercolor-card ${paddingClass} w-full ${isIntro ? 'max-w-lg' : ''} text-left ${className}`}
      >
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--sky-mist)] border border-[var(--card-border)] flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5 text-[var(--sky-primary)]" />
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-xs sm:text-sm font-bold text-[var(--ink-night)]">
              Fecha y lugar: Muy pronto por definir
            </p>
            <p className="text-xs text-[var(--ink-soft)] leading-relaxed">
              Apenas confirmemos el día y la hora podrás guardar el evento en tu calendario (Google Calendar o archivo .ics con recordatorios 15, 7 y 1 día antes).
            </p>
            {isIntro && (
              <p className="text-[11px] font-semibold text-[var(--sky-primary-deep)]">
                Confirma tu asistencia hoy y te avisaremos por WhatsApp apenas fijemos la fecha.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`watercolor-card ${paddingClass} w-full ${isIntro ? 'max-w-lg' : ''} text-left space-y-3 ${className}`}
    >
      <div className="flex items-start gap-3.5">
        {/* Hojita visual tipo calendario de pared */}
        <div
          aria-hidden="true"
          className="relative w-[64px] sm:w-[70px] shrink-0 rounded-2xl border border-[var(--card-border)] bg-[var(--input-bg)] shadow-sm overflow-hidden text-center select-none"
        >
          <div
            className="h-5 flex items-center justify-center text-[10px] font-bold tracking-wider text-white uppercase"
            style={{ background: 'var(--btn-primary-gradient)' }}
          >
            {leaf.monthShort}
          </div>
          <div className="absolute top-1 left-2.5 w-1.5 h-1.5 rounded-full bg-white/75" />
          <div className="absolute top-1 right-2.5 w-1.5 h-1.5 rounded-full bg-white/75" />
          <div className="py-1.5 leading-none">
            <p className="font-storybook text-2xl sm:text-[26px] font-bold text-[var(--ink-night)] tabular-nums">
              {leaf.dayNumber}
            </p>
            <p className="text-[10px] font-bold text-[var(--ink-muted)] mt-0.5 uppercase">
              {leaf.weekdayShort}
            </p>
          </div>
        </div>

        {/* Información principal del evento */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-xs sm:text-sm font-bold text-[var(--ink-night)] capitalize leading-snug">
              {formattedDate}
            </p>
            <span className="px-2 py-0.5 rounded-full bg-[var(--sky-mist)] border border-[var(--card-border)] text-[10px] font-bold text-[var(--sky-primary-deep)] tabular-nums">
              {EVENT_DURATION_HOURS} h
            </span>
          </div>

          {settings.eventTimeLabel && (
            <p className="text-xs font-semibold text-[var(--sky-primary-deep)] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[var(--sky-primary)] shrink-0" />
              <span>{settings.eventTimeLabel}</span>
            </p>
          )}

          {(settings.locationName || settings.locationAddress) && (
            <div className="flex items-start gap-1.5 text-xs text-[var(--ink-soft)] leading-snug">
              <MapPin className="w-3.5 h-3.5 text-[#d8a35d] shrink-0 mt-0.5" />
              <span className="min-w-0">
                {[settings.locationName, settings.locationAddress]
                  .filter(Boolean)
                  .join(' — ')}
                {settings.mapsUrl && (
                  <>
                    {' · '}
                    <a
                      href={settings.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[var(--sky-primary-deep)] hover:underline whitespace-nowrap"
                    >
                      Ver en Google Maps
                    </a>
                  </>
                )}
              </span>
            </div>
          )}

          {countdown && (
            <p className="inline-flex items-center gap-1.5 pt-0.5 text-[11px] font-bold text-[var(--sky-primary-deep)] tabular-nums">
              <Sparkles className="w-3.5 h-3.5 text-[#d8a35d] shrink-0" />
              <span>
                Faltan {countdown.days} días, {countdown.hours}h y {countdown.minutes}m
              </span>
            </p>
          )}
        </div>
      </div>

      {/* Aviso de recordatorios automáticos */}
      <div className="px-3 py-1.5 rounded-xl bg-[var(--sky-mist)]/80 border border-[var(--card-border)] flex items-center gap-2 text-[11px] font-semibold text-[var(--ink-soft)]">
        <Bell className="w-3.5 h-3.5 text-[#d8a35d] shrink-0" />
        <span>
          Recordatorios en <strong>.ics</strong>: 15 días · 7 días · 1 día antes
        </span>
      </div>

      {/* Acciones directas para crear el evento sin sincronizar cuentas */}
      <div className="flex flex-col sm:flex-row gap-2">
        <a
          href={googleCalendarUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`btn-cloud-primary ${isIntro ? '!min-h-[42px] text-xs !px-4' : '!min-h-[44px] text-xs sm:text-sm !px-4'} flex-1`}
        >
          <CalendarPlus className="w-4 h-4 shrink-0" />
          <span>Agendar en Google Calendar</span>
        </a>

        <a
          href={icsDownloadUrl}
          download="baby-shower.ics"
          className={`btn-cloud-secondary ${isIntro ? '!min-h-[42px] text-xs !px-4' : '!min-h-[44px] text-xs sm:text-sm !px-4'} sm:w-auto`}
        >
          <Download className="w-4 h-4 text-[var(--sky-primary)] shrink-0" />
          <span>Mi calendario (.ics)</span>
        </a>
      </div>

      <p className="text-[11px] text-[var(--ink-muted)] text-center leading-snug">
        Agrega el evento directo a tu propio calendario sin conectar ni sincronizar cuentas.
      </p>
    </div>
  );
};
