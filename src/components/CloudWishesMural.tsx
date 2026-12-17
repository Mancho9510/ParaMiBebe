'use client';

import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Cloud, Download, Hand, RotateCcw, Sparkles } from 'lucide-react';
import { downloadCloudMuralPdf } from '@/lib/mural-pdf';
import { getThemeAsset } from '@/lib/theme-assets';
import type { PublicWish, ThemeVariant } from '@/lib/types';

interface CloudWishesMuralProps {
  wishes: PublicWish[];
  babyName: string;
  parentsNames: string;
  themeVariant?: ThemeVariant;
  colorMode?: 'light' | 'dark';
  allowPdfDownload?: boolean;
  embedded?: boolean;
  onWriteWish?: () => void;
}

interface CloudMotionOffset {
  x: number;
  y: number;
  rotate: number;
  scale: number;
}

const CLOUD_IMAGES = [
  '/illustrations/cloud-fluffy-1.png',
  '/illustrations/cloud-fluffy-2.png',
  '/illustrations/cloud-fluffy-3.png',
];

export const CloudWishesMural: React.FC<CloudWishesMuralProps> = ({
  wishes,
  babyName,
  parentsNames,
  themeVariant = 'boy',
  colorMode = 'light',
  allowPdfDownload = false,
  embedded = false,
  onWriteWish,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [offsets, setOffsets] = useState<Record<string, CloudMotionOffset>>({});
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsTouchDevice(
        window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window,
      );
    }
  }, []);

  const hasMovedClouds = useMemo(() => Object.keys(offsets).length > 0, [offsets]);

  const handleNudgeCloud = (id: string) => {
    setOffsets((prev) => {
      const current = prev[id];
      if (current && (Math.abs(current.x) > 4 || Math.abs(current.y) > 4)) {
        // Segundo toque alterna suavemente hacia el otro lado para jugar con la nube
        return {
          ...prev,
          [id]: {
            x: -current.x * 0.85,
            y: -current.y * 0.85,
            rotate: -current.rotate,
            scale: 1.03,
          },
        };
      }
      const angle = Math.random() * Math.PI * 2;
      const distance = 22 + Math.random() * 26;
      return {
        ...prev,
        [id]: {
          x: Math.round(Math.cos(angle) * distance),
          y: Math.round(Math.sin(angle) * (distance * 0.65)),
          rotate: Math.round((Math.random() - 0.5) * 6 * 10) / 10,
          scale: 1.03,
        },
      };
    });
  };

  const handleResetClouds = () => {
    setOffsets({});
  };

  const handleDownloadPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    setPdfNotice(null);
    try {
      await downloadCloudMuralPdf({ babyName, parentsNames, wishes });
      setPdfNotice('¡Mural descargado en PDF listo para imprimir!');
      window.setTimeout(() => setPdfNotice(null), 4000);
    } catch {
      setPdfNotice('No pudimos generar el PDF en este momento. Intenta de nuevo.');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <section
      className={
        embedded ? 'w-full' : 'max-w-5xl mx-auto px-4 pb-12 pt-4 w-full'
      }
    >
      <div
        className={`watercolor-card p-5 sm:p-7 relative overflow-hidden ${
          colorMode === 'dark'
            ? ''
            : themeVariant === 'girl'
              ? 'bg-gradient-to-b from-[#fdf1f6]/95 via-[#fff7fa]/95 to-[#fdf8fa]/95'
              : 'bg-gradient-to-b from-[#eef7fe]/95 via-[#f7fbff]/95 to-[#fbf9f4]/95'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="text-center sm:text-left">
            <h2 className="font-storybook text-3xl sm:text-4xl font-bold text-[#23394d] flex items-center justify-center sm:justify-start gap-2">
              <Sparkles className="w-5 h-5 text-[#d8a35d] shrink-0" />
              <span>Muro de Deseos en las Nubes</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#4e677d] mt-1">
              {wishes.length > 0
                ? `${wishes.length} mensaje${wishes.length === 1 ? '' : 's'} flotando con amor para ${babyName}.`
                : `Las palabras y bendiciones para ${babyName} aparecerán aquí en nubecitas.`}
            </p>
            <p className="text-[11px] font-semibold text-[#3d7fb4] mt-1 inline-flex items-center gap-1.5">
              <Hand className="w-3.5 h-3.5" />
              <span>Toca o mueve las nubes para verlas flotar</span>
            </p>
          </div>

          {(hasMovedClouds || allowPdfDownload) && (
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 shrink-0">
              {hasMovedClouds && (
                <button
                  type="button"
                  onClick={handleResetClouds}
                  className="btn-cloud-secondary !min-h-[42px] text-xs !px-3.5"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#5a9fd4]" />
                  <span>Reacomodar nubes</span>
                </button>
              )}

              {allowPdfDownload && (
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={exportingPdf}
                  className="btn-cloud-primary !min-h-[44px] text-xs sm:text-sm !px-5"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {exportingPdf ? 'Preparando PDF...' : 'Descargar Mural en PDF'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {allowPdfDownload && pdfNotice && (
          <div className="mb-4 p-3 rounded-2xl bg-sky-50 border border-sky-200 text-xs sm:text-sm font-semibold text-[#23394d] text-center">
            {pdfNotice}
          </div>
        )}

        {wishes.length === 0 ? (
          <div className="py-10 px-4 text-center flex flex-col items-center">
            <div className="relative w-64 sm:w-80 mx-auto">
              <img
                src={getThemeAsset('cloud-fluffy-1.png', themeVariant)}
                alt=""
                aria-hidden="true"
                className="w-full h-auto select-none opacity-90 animate-gentle-bob"
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
                <p className="font-storybook text-xl font-bold text-[#23394d]">
                  Este cielo espera tu primer deseo
                </p>
                <p className="text-xs text-[#4e677d] mt-1">
                  Confirma tu asistencia y deja unas palabras bonitas para {babyName}.
                </p>
              </div>
            </div>
            {onWriteWish && (
              <button
                type="button"
                onClick={onWriteWish}
                className="btn-cloud-secondary mt-3 text-sm"
              >
                <Cloud className="w-4 h-4 text-[#5a9fd4]" />
                <span>Escribir mi deseo en una nube</span>
              </button>
            )}
          </div>
        ) : (
          <div
            ref={containerRef}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 items-center py-2"
          >
            {wishes.map((wish, index) => {
              const cloudFile = CLOUD_IMAGES[index % CLOUD_IMAGES.length].split('/').pop() || 'cloud-fluffy-1.png';
              const cloudSrc = getThemeAsset(cloudFile, themeVariant);
              const offset = offsets[wish.id] ?? { x: 0, y: 0, rotate: 0, scale: 1 };
              const isLong = wish.message.length > 150;
              const isVeryLong = wish.message.length > 280;
              const verticalOffsetClass =
                index % 3 === 1 ? 'lg:translate-y-3' : index % 3 === 2 ? 'lg:-translate-y-2' : '';

              return (
                <div key={wish.id} className={`flex justify-center ${verticalOffsetClass}`}>
                  <motion.article
                    drag={isTouchDevice ? 'x' : true}
                    dragConstraints={containerRef}
                    dragElastic={0.22}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    animate={{
                      x: offset.x,
                      y: offset.y,
                      rotate: offset.rotate,
                      scale: offset.scale,
                    }}
                    transition={{ type: 'spring', stiffness: 165, damping: 16 }}
                    onClick={() => handleNudgeCloud(wish.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleNudgeCloud(wish.id);
                      }
                    }}
                    aria-label={`Nube con deseo de ${wish.displayAlias}. Toca para moverla.`}
                    style={{ touchAction: isTouchDevice ? 'pan-y' : 'none' }}
                    className={`relative w-full max-w-[360px] cursor-grab active:cursor-grabbing select-none ${
                      isVeryLong
                        ? 'min-h-[260px]'
                        : isLong
                          ? 'min-h-[235px]'
                          : 'min-h-[210px]'
                    } flex items-center justify-center`}
                  >
                    {/* Misma nube acuarela que usamos en las transiciones */}
                    <img
                      src={cloudSrc}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="pointer-events-none absolute inset-0 w-full h-full object-fill drop-shadow-[0_14px_26px_rgba(90,159,212,0.24)]"
                    />

                    {/* Halo suave para lectura perfecta sobre la acuarela */}
                    <div
                      className="relative z-10 w-[72%] px-3.5 py-4 rounded-[999px] text-center flex flex-col items-center justify-center"
                      style={{
                        background:
                          colorMode === 'dark'
                            ? 'radial-gradient(circle, rgba(22,36,56,0.88) 0%, rgba(22,36,56,0.68) 65%, transparent 100%)'
                            : 'radial-gradient(circle, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.68) 65%, transparent 100%)',
                      }}
                    >
                      <p
                        className={`font-storybook text-[#23394d] italic leading-snug break-words ${
                          isVeryLong
                            ? 'text-[13px]'
                            : isLong
                              ? 'text-sm sm:text-[15px]'
                              : 'text-base sm:text-[17px]'
                        }`}
                      >
                        &ldquo;{wish.message}&rdquo;
                      </p>
                      <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-50/90 border border-sky-200/70 text-[11px] font-bold text-[#3d7fb4]">
                        <Cloud className="w-3 h-3 text-[#74b3e3]" />
                        <span>{wish.displayAlias}</span>
                      </div>
                    </div>
                  </motion.article>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
