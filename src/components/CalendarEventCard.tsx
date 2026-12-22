'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Clock,
  Cloud,
  Download,
  ExternalLink,
  MapPin,
  Sparkles,
} from 'lucide-react';
import {
  buildCalendarDownloadPath,
  buildGoogleCalendarUrl,
  buildShortInviteUrl,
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

interface EventDateBannerProps {
  settings: PublicEventSettings;
  className?: string;
}

export const EventDateBanner: React.FC<EventDateBannerProps> = ({
  settings,
  className = '',
}) => {
  const leaf = useMemo(
    () => getCalendarLeafParts(settings.eventDate),
    [settings.eventDate],
  );

  if (!leaf) return null;

  return (
    <div
      className={`rounded-2xl border-2 border-[var(--card-border)] bg-[var(--card-paper)] shadow-[var(--shadow-watercolor)] px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center gap-3 sm:gap-3.5 text-left ${className}`}
    >
      <div
        aria-hidden="true"
        className="w-[68px] sm:w-[74px] shrink-0 rounded-xl border border-[var(--card-border)] bg-[var(--input-bg)] shadow-xs overflow-hidden text-center select-none"
      >
        <div
          className="py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase"
          style={{ background: 'var(--btn-primary-gradient)' }}
        >
          {leaf.monthFull.toUpperCase()}
        </div>
        <div className="py-1 font-storybook text-2xl font-bold text-[var(--ink-night)] leading-none tabular-nums">
          {leaf.dayNumber}
        </div>
        <div className="py-0.5 border-t border-[var(--card-border)] bg-[var(--sky-mist)] text-[11px] font-extrabold tracking-wider text-[var(--sky-primary-deep)] tabular-nums">
          {leaf.year}
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--sky-primary-deep)]">
          Fecha del Baby Shower
        </p>
        <p className="font-storybook text-lg sm:text-xl font-bold text-[var(--ink-night)] leading-tight flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span>
            {leaf.weekdayFull} {leaf.dayNumber} de {leaf.monthFull}
          </span>
          <span
            className="inline-flex items-center px-2 py-0.5 rounded-md text-xs sm:text-sm font-extrabold text-white tabular-nums"
            style={{ background: 'var(--btn-primary-gradient)' }}
          >
            {leaf.year}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs sm:text-sm">
          {settings.eventTimeLabel && (
            <span className="font-bold text-[var(--sky-primary-deep)] inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Hora: {settings.eventTimeLabel}</span>
            </span>
          )}
          {settings.locationName && (
            <span className="text-[var(--ink-soft)] inline-flex items-center gap-1 truncate max-w-full">
              <MapPin className="w-3.5 h-3.5 text-[#d8a35d] shrink-0" />
              <span className="truncate">{settings.locationName}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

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
  const paddingClass = isIntro ? 'px-4 py-4 sm:px-6 sm:py-5' : 'p-4 sm:p-5';

  if (!formattedDate || !leaf || !googleCalendarUrl) {
    return (
      <div
        className={`watercolor-card ${paddingClass} w-full ${isIntro ? 'max-w-xl' : ''} text-left ${className}`}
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
      className={`watercolor-card ${paddingClass} w-full ${isIntro ? 'max-w-xl' : ''} text-left space-y-3.5 ${className}`}
    >
      <div className="flex items-center gap-4">
        {/* Hojita protagonista con mes completo, día grande y año muy claro */}
        <div
          aria-hidden="true"
          className="relative w-[96px] sm:w-[108px] shrink-0 rounded-2xl border-2 border-[var(--card-border)] bg-[var(--input-bg)] shadow-md overflow-hidden text-center select-none"
        >
          <div
            className="py-1.5 px-1 flex items-center justify-center text-xs sm:text-[13px] font-extrabold tracking-wider text-white uppercase"
            style={{ background: 'var(--btn-primary-gradient)' }}
          >
            {leaf.monthFull.toUpperCase()}
          </div>
          <div className="py-1.5 leading-none">
            <p className="font-storybook text-4xl sm:text-[44px] font-bold text-[var(--ink-night)] tabular-nums leading-none">
              {leaf.dayNumber}
            </p>
          </div>
          <div className="py-1 border-t border-[var(--card-border)] bg-[var(--sky-mist)] text-xs sm:text-sm font-extrabold tracking-widest text-[var(--sky-primary-deep)] tabular-nums">
            {leaf.year}
          </div>
        </div>

        {/* Jerarquía clara: Día de semana -> Día y Mes + Año destacado -> Hora -> Lugar */}
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs sm:text-sm font-extrabold tracking-wide uppercase text-[var(--sky-primary-deep)]">
            {leaf.weekdayFull}
          </p>

          <p className="font-storybook text-2xl sm:text-[28px] font-bold text-[var(--ink-night)] leading-tight flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              {leaf.dayNumber} de {leaf.monthFull}
            </span>
            <span
              className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-lg sm:text-xl font-extrabold text-white tabular-nums shadow-xs"
              style={{ background: 'var(--btn-primary-gradient)' }}
            >
              {leaf.year}
            </span>
          </p>

          {settings.eventTimeLabel && (
            <p className="text-base sm:text-lg font-bold text-[var(--sky-primary-deep)] flex items-center gap-1.5 pt-0.5">
              <Clock className="w-4 h-4 text-[var(--sky-primary)] shrink-0" />
              <span>Hora: {settings.eventTimeLabel}</span>
            </p>
          )}

          {(settings.locationName || settings.locationAddress) && (
            <div className="flex items-start gap-1.5 text-xs sm:text-sm text-[var(--ink-soft)] leading-snug pt-0.5">
              <MapPin className="w-4 h-4 text-[#d8a35d] shrink-0 mt-0.5" />
              <span className="min-w-0">
                {[settings.locationName, settings.locationAddress]
                  .filter(Boolean)
                  .join(' — ')}
              </span>
            </div>
          )}

          {countdown && (
            <p className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-semibold text-[var(--ink-muted)] tabular-nums">
              <Sparkles className="w-3 h-3 text-[#d8a35d] shrink-0" />
              <span>
                Faltan {countdown.days} días, {countdown.hours}h y {countdown.minutes}m
              </span>
            </p>
          )}
        </div>
      </div>

      {/* Botón destacado para abrir la ubicación en Google Maps */}
      {settings.mapsUrl && (
        <a
          href={settings.mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-cloud-secondary !min-h-[44px] sm:!min-h-[46px] text-xs sm:text-sm !px-5 w-full"
        >
          <MapPin className="w-4 h-4 text-[#d8a35d] shrink-0" />
          <span>Ver ubicación en Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5 text-[var(--sky-primary)] shrink-0" />
        </a>
      )}

      {/* Acciones directas para crear el evento sin sincronizar cuentas */}
      <div className="flex flex-col sm:flex-row gap-2">
        <a
          href={googleCalendarUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-cloud-primary !min-h-[46px] text-sm !px-5 flex-1"
        >
          <CalendarPlus className="w-4 h-4 shrink-0" />
          <span>Agendar en Google Calendar</span>
        </a>

        <a
          href={icsDownloadUrl}
          download="baby-shower.ics"
          className="btn-cloud-secondary !min-h-[46px] text-xs sm:text-sm !px-4 sm:w-auto"
        >
          <Download className="w-4 h-4 text-[var(--sky-primary)] shrink-0" />
          <span>Mi calendario (.ics)</span>
        </a>
      </div>

      {/* Aviso discreto debajo de los botones para no confundir con la fecha del evento */}
      <p className="text-[11px] text-[var(--ink-muted)] text-center leading-snug flex flex-wrap items-center justify-center gap-1.5">
        <Bell className="w-3 h-3 text-[#d8a35d] shrink-0" />
        <span>
          Recordatorios opcionales al descargar <strong>.ics</strong> (15, 7 y 1 día antes). Sin conectar ni sincronizar cuentas.
        </span>
      </p>
    </div>
  );
};
