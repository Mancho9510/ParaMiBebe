'use client';

import React from 'react';
import { AlertTriangle, Calendar, Check, Download, Sparkles } from 'lucide-react';
import type { FontPreset } from '@/lib/types';
import { BalloonNameHeading } from '../BalloonNameHeading';
import { CloudSelect } from '../CloudSelect';
import { useAdminDashboard } from './AdminDashboardContext';

export const AdminSettingsTab: React.FC = () => {
  const {
    data,
    babyName,
    setBabyName,
    parentsNames,
    setParentsNames,
    themeVariant,
    setThemeVariant,
    balloonStyle,
    setBalloonStyle,
    fontPreset,
    setFontPreset,
    giftGratitudeNote,
    setGiftGratitudeNote,
    eventDateLocal,
    setEventDateLocal,
    eventTimeLabel,
    setEventTimeLabel,
    locationName,
    setLocationName,
    locationAddress,
    setLocationAddress,
    mapsUrl,
    setMapsUrl,
    invitationPhrase,
    setInvitationPhrase,
    nequiNumber,
    setNequiNumber,
    nequiQrUrl,
    setNequiQrUrl,
    whatsappContact,
    setWhatsappContact,
    shortfallNote,
    setShortfallNote,
    handleSaveSettings,
    isLocalHost,
  } = useAdminDashboard();

  if (!data) return null;

  return (
    <>
          <div className="space-y-5">
            {isLocalHost && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs sm:text-sm text-amber-950">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Nota sobre vista previa en WhatsApp desde PC:</strong>{' '}
                  WhatsApp no puede acceder a enlaces <code>localhost</code>. Cuando compartas el enlace publicado en producción (Vercel) y tengas configurada <code>NEXT_PUBLIC_SITE_URL</code>, el preview grande 1200×630 cargará automáticamente; mientras tanto puedes descargar o copiar la tarjeta vertical 1080×1350 desde la pestaña <strong>Lista y Envíos</strong>.
                </div>
              </div>
            )}

            <section className="watercolor-card p-5 space-y-5">
              <h2 className="font-storybook text-2xl font-bold text-[#23394d] flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#d8a35d]" />
                <span>Personalización de Bebé, Papás, Tema y Globos</span>
              </h2>

              <form onSubmit={handleSaveSettings} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombre completo del bebé *
                  </label>
                  <input
                    type="text"
                    required
                    value={babyName}
                    onChange={(e) => setBabyName(e.target.value)}
                    placeholder="Ej: Gabriel Eduardo Reyes Ramírez"
                    className="cloud-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombres de los papás *
                  </label>
                  <input
                    type="text"
                    required
                    value={parentsNames}
                    onChange={(e) => setParentsNames(e.target.value)}
                    placeholder="Ej: Germán Eduardo & Diana Carolina"
                    className="cloud-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Tema visual (paleta e ilustraciones)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setThemeVariant('boy')}
                      className={`min-h-[48px] px-3 rounded-2xl border text-xs font-bold cursor-pointer ${
                        themeVariant === 'boy'
                          ? 'bg-[#edf6fc] border-[#5a9fd4] text-[#23394d] ring-2 ring-[#5a9fd4]/25'
                          : 'bg-white border-sky-100 text-[#4e677d]'
                      }`}
                    >
                      Niño (Celeste Acuarela)
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeVariant('girl')}
                      className={`min-h-[48px] px-3 rounded-2xl border text-xs font-bold cursor-pointer ${
                        themeVariant === 'girl'
                          ? 'bg-[#fcecf3] border-[#d96b98] text-[#3a1f2e] ring-2 ring-[#d96b98]/25'
                          : 'bg-white border-sky-100 text-[#4e677d]'
                      }`}
                    >
                      Niña (Rosa Acuarela)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Estilo de globos del nombre del bebé
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setBalloonStyle('watercolor_bubble')}
                      className={`p-3 rounded-2xl border text-left cursor-pointer transition-all flex items-center gap-3 ${
                        balloonStyle === 'watercolor_bubble'
                          ? 'bg-sky-50/90 border-[#5a9fd4] ring-2 ring-[#5a9fd4]/25'
                          : 'bg-white border-sky-100 hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center shrink-0">
                        <img
                          src="/alphabets/watercolor/A.png"
                          alt=""
                          className="h-9 w-auto -rotate-6"
                        />
                        <img
                          src="/alphabets/watercolor/B.png"
                          alt=""
                          className="h-9 w-auto rotate-6 -ml-1"
                        />
                        <img
                          src="/alphabets/watercolor/C.png"
                          alt=""
                          className="h-9 w-auto -rotate-3 -ml-1"
                        />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#23394d]">Acuarela Burbuja</p>
                        <p className="text-[11px] text-[#4e677d]">Suave y pastel</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setBalloonStyle('foil_3d')}
                      className={`p-3 rounded-2xl border text-left cursor-pointer transition-all flex items-center gap-3 ${
                        balloonStyle === 'foil_3d'
                          ? 'bg-[#fbf5ea] border-[#d8a35d] ring-2 ring-[#d8a35d]/25'
                          : 'bg-white border-sky-100 hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center shrink-0">
                        <img
                          src="/alphabets/foil/A.png"
                          alt=""
                          className="h-9 w-auto -rotate-6"
                        />
                        <img
                          src="/alphabets/foil/B.png"
                          alt=""
                          className="h-9 w-auto rotate-6 -ml-1"
                        />
                        <img
                          src="/alphabets/foil/C.png"
                          alt=""
                          className="h-9 w-auto -rotate-3 -ml-1"
                        />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#23394d]">Globos 3D Foil</p>
                        <p className="text-[11px] text-[#4e677d]">Metálico inflado</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Vista previa interactiva instantánea del nombre */}
                <div className="sm:col-span-2 p-4 rounded-2xl bg-sky-50/55 border border-sky-200/80 text-center space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3d7fb4]">
                    Vista previa en vivo del título ({balloonStyle === 'foil_3d' ? 'Globos 3D Foil' : 'Acuarela Burbuja'})
                  </p>
                  <BalloonNameHeading
                    key={`${balloonStyle}-${themeVariant}-${babyName}`}
                    name={babyName || data.settings.babyName}
                    themeVariant={themeVariant}
                    balloonStyle={balloonStyle}
                    baseDelay={0.05}
                    compact
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Tipografía burbuja para títulos
                  </label>
                  <CloudSelect
                    value={fontPreset}
                    onChange={(val) => setFontPreset(val as FontPreset)}
                    options={[
                      { value: 'fredoka', label: 'Fredoka (Redondeada, muy legible)' },
                      { value: 'baloo2', label: 'Baloo 2 (Burbuja juguetona)' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Fecha y hora del evento (dejar vacío si sigue por definir)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="datetime-local"
                      value={eventDateLocal}
                      onChange={(e) => setEventDateLocal(e.target.value)}
                      className="cloud-input"
                    />
                    {eventDateLocal && (
                      <button
                        type="button"
                        onClick={() => setEventDateLocal('')}
                        className="btn-cloud-secondary !min-h-[48px] text-xs shrink-0"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Etiqueta de hora (ej: 3:00 p. m.)
                  </label>
                  <input
                    type="text"
                    value={eventTimeLabel}
                    onChange={(e) => setEventTimeLabel(e.target.value)}
                    className="cloud-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombre del lugar
                  </label>
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Dirección o detalle del lugar
                  </label>
                  <input
                    type="text"
                    value={locationAddress}
                    onChange={(e) => setLocationAddress(e.target.value)}
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Link de Google Maps (opcional)
                  </label>
                  <input
                    type="url"
                    value={mapsUrl}
                    onChange={(e) => setMapsUrl(e.target.value)}
                    placeholder="https://maps.google.com/..."
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Frase principal de la invitación
                  </label>
                  <input
                    type="text"
                    value={invitationPhrase}
                    onChange={(e) => setInvitationPhrase(e.target.value)}
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Mensaje cálido y humilde sobre regalos / vaquita (se ve en la tarjeta y en la web)
                  </label>
                  <textarea
                    rows={2}
                    value={giftGratitudeNote}
                    onChange={(e) => setGiftGratitudeNote(e.target.value)}
                    className="cloud-input !min-h-[72px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nequi / Llave Bre-B
                  </label>
                  <input
                    type="text"
                    value={nequiNumber}
                    onChange={(e) => setNequiNumber(e.target.value)}
                    className="cloud-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    WhatsApp para recibir confirmaciones (con 57)
                  </label>
                  <input
                    type="text"
                    value={whatsappContact}
                    onChange={(e) => setWhatsappContact(e.target.value)}
                    className="cloud-input tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Imagen de código QR Nequi / Bre-B (opcional — URL https:// o /illustrations/...)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="text"
                      value={nequiQrUrl}
                      onChange={(e) => setNequiQrUrl(e.target.value)}
                      placeholder="https://... o /illustrations/qr-nequi.png"
                      className="cloud-input flex-1 min-w-[220px]"
                    />
                    {nequiQrUrl.trim() && (
                      <img
                        src={nequiQrUrl.trim()}
                        alt="Vista previa QR Nequi"
                        className="w-14 h-14 rounded-xl border border-sky-200 bg-white object-contain p-1"
                      />
                    )}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nota cálida si un regalo comunitario no completa el 100%
                  </label>
                  <input
                    type="text"
                    value={shortfallNote}
                    onChange={(e) => setShortfallNote(e.target.value)}
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <button type="submit" className="btn-cloud-primary text-sm">
                    <Check className="w-4 h-4" />
                    <span>Guardar configuración y apariencia</span>
                  </button>
                </div>
              </form>
            </section>

            {/* Vista previa en vivo de las tarjetas generadas */}
            <section className="watercolor-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-storybook text-2xl font-bold text-[#23394d] flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-[#5a9fd4]" />
                    <span>Vista previa de imágenes (sin puntos suspensivos)</span>
                  </h3>
                  <p className="text-xs text-[#4e677d]">
                    Guarda los cambios arriba para refrescar estas previsualizaciones en vivo.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#23394d]">
                    1. Vista previa de enlace Open Graph (1200×630)
                  </p>
                  <div className="rounded-2xl overflow-hidden border border-sky-200 bg-white shadow-sm">
                    <img
                      src={`/api/og/invitacion?theme=${encodeURIComponent(themeVariant)}&balloon=${encodeURIComponent(balloonStyle)}&font=${encodeURIComponent(fontPreset)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                      alt="Vista previa Open Graph 1200x630"
                      className="w-full h-auto block"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#23394d]">
                    2. Tarjeta completa adjuntable con QR (1080×1350)
                  </p>
                  <div className="max-w-[260px] rounded-2xl overflow-hidden border border-sky-200 bg-white shadow-sm">
                    <img
                      src={`/api/invitacion/tarjeta?theme=${encodeURIComponent(themeVariant)}&balloon=${encodeURIComponent(balloonStyle)}&font=${encodeURIComponent(fontPreset)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                      alt="Vista previa Tarjeta completa 1080x1350"
                      className="w-full h-auto block"
                    />
                  </div>
                  <a
                    href={`/api/invitacion/tarjeta?download=1&theme=${encodeURIComponent(themeVariant)}&balloon=${encodeURIComponent(balloonStyle)}&font=${encodeURIComponent(fontPreset)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                    className="btn-cloud-secondary !min-h-[38px] text-xs inline-flex"
                  >
                    <Download className="w-3.5 h-3.5 text-[#5a9fd4]" />
                    <span>Descargar tarjeta general PNG</span>
                  </a>
                </div>
              </div>
            </section>
          </div>
    </>
  );
};
