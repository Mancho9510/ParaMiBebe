'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Baby, Check, CheckCircle2, Cloud, Copy, Edit3, ExternalLink, MessageCircle, QrCode, UserPlus } from 'lucide-react';
import { buildWhatsappUrl, formatCop } from '@/lib/format';
import type { RsvpLookupResult } from '@/lib/types';
import { getThemeAsset } from '@/lib/theme-assets';
import { CalendarEventCard } from '../CalendarEventCard';
import { DELIVERY_LABELS_SHORT } from './constants';
import { useRsvpWizard } from './RsvpWizardContext';

export const StepConfirmacion: React.FC = () => {
  const {
    settings,
    group,
    themeVariant,
    shortBabyName,
    onBackToIntro,
    onViewMural,
    guestName,
    attending,
    alreadyRegisteredByFamily,
    adultsCount,
    childrenCount,
    includeEnvelope,
    customGiftNote,
    dedicationMessage,
    savedToken,
    editingRsvp,
    submittedResult,
    copiedNequi,
    enterEditMode,
    handleRegisterAnother,
    compiledCompanionsNotes,
    handleCopyNequi,
  } = useRsvpWizard();

  if (submittedResult) {
    const giftSummaryParts: string[] = [];
    for (const c of submittedResult.confirmedContributions ?? []) {
      if (c.category === 'individual') {
        giftSummaryParts.push(`${c.giftTitle} (Confirmado por los papás)`);
      } else {
        giftSummaryParts.push(`${formatCop(c.amount)} para ${c.giftTitle} (Confirmado)`);
      }
    }
    for (const a of submittedResult.allocations) {
      const deliveryLabel = a.deliveryMethod
        ? ` (${DELIVERY_LABELS_SHORT[a.deliveryMethod]})`
        : '';
      if (a.category === 'individual') {
        const qty = a.quantity ?? 1;
        giftSummaryParts.push(
          `${a.giftTitle}${qty > 1 ? ` ×${qty}` : ''}${deliveryLabel}`,
        );
      } else {
        giftSummaryParts.push(`${formatCop(a.amount)} para ${a.giftTitle}${deliveryLabel}`);
      }
    }
    if (submittedResult.overflowToEnvelope > 0) {
      giftSummaryParts.push(
        `${formatCop(submittedResult.overflowToEnvelope)} a Lluvia de Sobres`,
      );
    }
    if (submittedResult.includeEnvelope) {
      giftSummaryParts.push('Lluvia de Sobres');
    }
    if (submittedResult.customGiftNote) {
      giftSummaryParts.push(`Otro detalle: ${submittedResult.customGiftNote}`);
    }

    const giftSummaryText =
      giftSummaryParts.length > 0
        ? giftSummaryParts.join(' + ')
        : 'Solo confirmación de asistencia';

    const effectiveAttendingFlag = editingRsvp ? editingRsvp.attending : attending;
    const effectiveAlreadyFlag = editingRsvp
      ? editingRsvp.alreadyRegisteredByFamily
      : alreadyRegisteredByFamily;
    const effectiveAdults = editingRsvp ? editingRsvp.adultsCount : adultsCount;
    const effectiveChildren = editingRsvp ? editingRsvp.childrenCount : childrenCount;

    const attendanceSummaryText = effectiveAlreadyFlag
      ? 'Sí asistiré (mi cupo ya estaba contado por un familiar)'
      : effectiveAttendingFlag
        ? `Sí asistiré (${effectiveAdults} adulto${effectiveAdults === 1 ? '' : 's'}${
            effectiveChildren > 0
              ? `, ${effectiveChildren} niño${effectiveChildren === 1 ? '' : 's'}`
              : ''
          })`
        : 'No podré asistir en persona';

    const waText = [
      `¡Hola ${settings.parentsNames}! Soy ${guestName.trim()}.`,
      submittedResult.isEditSuccess
        ? `Actualicé mis regalos/mensaje en mi inscripción del Baby Shower de ${settings.babyName}.`
        : effectiveAlreadyFlag
          ? `Confirmo mi asistencia al Baby Shower de ${settings.babyName} (mi cupo ya fue anotado por mi familia).`
          : effectiveAttendingFlag
            ? `Confirmo con mucha alegría mi asistencia al Baby Shower de ${settings.babyName} (${effectiveAdults} adulto(s)${effectiveChildren > 0 ? `, ${effectiveChildren} niño(s)` : ''}).`
            : `Lamentablemente no podré asistir en persona al Baby Shower de ${settings.babyName}, pero les envío todo mi cariño.`,
      !submittedResult.isEditSuccess && compiledCompanionsNotes && !effectiveAlreadyFlag
        ? `Acompañantes: ${compiledCompanionsNotes}`
        : '',
      `Detalle: ${giftSummaryText}`,
      dedicationMessage.trim() ? `Mensaje para ${shortBabyName}: "${dedicationMessage.trim()}"` : '',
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
            src={getThemeAsset('baby-cloud.png', themeVariant)}
            alt={`Bebé ${shortBabyName} en su nube`}
            className="w-full h-full object-contain"
          />
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold mb-3">
          <CheckCircle2 className="w-4 h-4 text-[#5e9e88]" />
          <span>
            {submittedResult.isEditSuccess
              ? '¡Cambios guardados en tu inscripción!'
              : '¡Confirmación guardada con éxito!'}
          </span>
        </div>

        <h2 className="font-storybook text-3xl sm:text-4xl font-bold text-[#23394d]">
          {submittedResult.isEditSuccess
            ? `¡Todo actualizado, ${guestName.split(' ')[0]}!`
            : `¡Gracias por acompañarnos, ${guestName.split(' ')[0]}!`}
        </h2>
        <p className="text-sm sm:text-base text-[#4e677d] mt-2 leading-relaxed">
          {submittedResult.isEditSuccess
            ? 'Tus regalos pendientes y tu mensaje ya quedaron actualizados sin duplicar tu cupo.'
            : effectiveAttendingFlag || effectiveAlreadyFlag
              ? `${settings.parentsNames} te esperan con el corazón abierto para celebrar la llegada de ${settings.babyName}.`
              : `Agradecemos de corazón tu cariño y buenos deseos para ${settings.babyName}.`}
        </p>

        <div className="mt-6 p-4 rounded-2xl bg-sky-50/75 border border-sky-100 text-left space-y-2 text-sm text-[#23394d]">
          <p>
            <strong>Asistencia:</strong> {attendanceSummaryText}
          </p>
          {!submittedResult.isEditSuccess && compiledCompanionsNotes && !effectiveAlreadyFlag && (
            <p>
              <strong>Acompañantes:</strong> {compiledCompanionsNotes}
            </p>
          )}
          <p>
            <strong>Detalle:</strong> {giftSummaryText}
          </p>
          {dedicationMessage.trim() && (
            <p>
              <strong>Tu mensaje en el Muro de Nubes:</strong> &ldquo;{dedicationMessage.trim()}&rdquo;
            </p>
          )}
        </div>

        {(effectiveAttendingFlag || effectiveAlreadyFlag) && (
          <CalendarEventCard
            settings={settings}
            groupSlug={group?.slug ?? null}
            variant="confirmation"
            className="mt-4 text-left"
          />
        )}

        {submittedResult.hasNequiPayment && (
          <div className="mt-4 p-4 rounded-2xl bg-[#fbf5ea] border border-[#e9c68a]/80 text-left space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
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

            {settings.nequiQrUrl && (
              <div className="pt-2.5 border-t border-[#e9c68a]/50 flex flex-wrap items-center gap-3">
                <img
                  src={settings.nequiQrUrl}
                  alt="Código QR Nequi / Bre-B de los papás"
                  className="w-24 h-24 rounded-xl bg-white p-1 border border-[#e9c68a] object-contain"
                />
                <div className="text-xs text-[#6f4b1d] space-y-1">
                  <p className="font-bold flex items-center gap-1">
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Escanea el código QR desde Nequi / Bre-B</span>
                  </p>
                  <a
                    href={settings.nequiQrUrl}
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

        <div className="mt-6 flex flex-col sm:flex-row flex-wrap gap-3 justify-center">
          <a
            href={buildWhatsappUrl(settings.whatsappContact, waText)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-cloud-primary text-sm sm:text-base"
          >
            <MessageCircle className="w-5 h-5" />
            <span>
              {submittedResult.isEditSuccess
                ? 'Avisar actualización por WhatsApp'
                : 'Enviar confirmación por WhatsApp a los papás'}
            </span>
          </a>

          {savedToken && (
            <button
              type="button"
              onClick={async () => {
                if (submittedResult.isEditSuccess && editingRsvp) {
                  enterEditMode(editingRsvp, savedToken);
                  return;
                }
                const res = await fetch('/api/public/rsvp/lookup', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ guestToken: savedToken }),
                });
                if (res.ok) {
                  const data = (await res.json()) as RsvpLookupResult;
                  if (data.found && data.rsvp && data.guestToken) {
                    enterEditMode(data.rsvp, data.guestToken);
                  }
                }
              }}
              className="btn-cloud-secondary text-sm border-emerald-300 bg-emerald-50/90 text-emerald-900"
            >
              <Edit3 className="w-4 h-4 text-[#5e9e88]" />
              <span>
                {submittedResult.isEditSuccess
                  ? 'Volver a editar mis regalos'
                  : 'Cambiar o agregar más regalos'}
              </span>
            </button>
          )}

          {onViewMural && (
            <button
              type="button"
              onClick={onViewMural}
              className="btn-cloud-secondary text-sm"
            >
              <Cloud className="w-4 h-4 text-[#5a9fd4]" />
              <span>Ver mi nubecita en el Mural</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRegisterAnother}
            className="btn-cloud-secondary text-sm"
          >
            <UserPlus className="w-4 h-4 text-[#5e9e88]" />
            <span>Registrar otro familiar</span>
          </button>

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

  return null;
};
