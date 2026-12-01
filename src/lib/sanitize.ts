import type {
  DatabaseState,
  GiftRecord,
  InvitationGroup,
  PrivateContribution,
  PublicBootstrapPayload,
  PublicGift,
  PublicWish,
} from './types';

/**
 * Proyecta un regalo de base de datos a su forma pública segura.
 * NUNCA incluye nombres de donantes, teléfonos ni montos individuales.
 */
export function sanitizeGiftForPublic(
  gift: GiftRecord,
  contributions: PrivateContribution[],
): PublicGift {
  const giftContributions = contributions.filter((c) => c.giftId === gift.id);

  if (gift.category === 'individual') {
    const isReserved = giftContributions.length > 0;
    return {
      id: gift.id,
      title: gift.title,
      description: gift.description,
      category: gift.category,
      targetAmount: gift.targetAmount,
      imageUrl: gift.imageUrl,
      referenceUrl: gift.referenceUrl,
      sortOrder: gift.sortOrder,
      collectedAmount: isReserved ? gift.targetAmount : 0,
      remainingAmount: isReserved ? 0 : gift.targetAmount,
      progressPercent: isReserved ? 100 : 0,
      contributorsCount: isReserved ? 1 : 0,
      hasContributors: isReserved,
      isReserved,
    };
  }

  const collectedAmount = giftContributions.reduce(
    (sum, item) => sum + Math.max(0, Number(item.amount) || 0),
    0,
  );
  const safeTarget = Math.max(1, gift.targetAmount || 1);
  const progressPercent = Math.min(100, Math.round((collectedAmount / safeTarget) * 100));
  const remainingAmount = Math.max(0, gift.targetAmount - collectedAmount);

  return {
    id: gift.id,
    title: gift.title,
    description: gift.description,
    category: gift.category,
    targetAmount: gift.targetAmount,
    imageUrl: gift.imageUrl,
    referenceUrl: gift.referenceUrl,
    sortOrder: gift.sortOrder,
    collectedAmount,
    remainingAmount,
    progressPercent,
    contributorsCount: giftContributions.length,
    hasContributors: giftContributions.length > 0,
    isReserved: gift.targetAmount > 0 && collectedAmount >= gift.targetAmount,
  };
}

/**
 * Construye la respuesta pública completa de arranque eliminando toda PII.
 */
export function sanitizeBootstrapForPublic(
  state: DatabaseState,
  matchedGroup: InvitationGroup | null,
): PublicBootstrapPayload {
  const activeGifts = state.gifts
    .filter((g) => g.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((gift) => sanitizeGiftForPublic(gift, state.contributions));

  const wishes: PublicWish[] = state.rsvps
    .filter((r) => r.showDedicationPublicly && Boolean(r.dedicationMessage?.trim()))
    .slice(0, 24)
    .map((r) => ({
      id: r.id,
      displayAlias:
        r.publicDisplayAlias?.trim() ||
        r.guestName.trim().split(/\s+/)[0] ||
        'Invitado con cariño',
      message: r.dedicationMessage!.trim(),
      createdAt: r.createdAt,
    }));

  return {
    settings: {
      babyName: state.settings.babyName,
      parentsNames: state.settings.parentsNames,
      invitationPhrase: state.settings.invitationPhrase,
      eventDate: state.settings.eventDate,
      eventTimeLabel: state.settings.eventTimeLabel,
      locationName: state.settings.locationName,
      locationAddress: state.settings.locationAddress,
      mapsUrl: state.settings.mapsUrl,
      nequiNumber: state.settings.nequiNumber,
      llaveBreB: state.settings.llaveBreB,
      whatsappContact: state.settings.whatsappContact,
      communalShortfallNote: state.settings.communalShortfallNote,
    },
    group: matchedGroup
      ? {
          slug: matchedGroup.slug,
          groupName: matchedGroup.groupName,
          customMessage: matchedGroup.customMessage,
          reservedSeats: matchedGroup.reservedSeats,
        }
      : null,
    gifts: activeGifts,
    wishes,
    stats: {
      confirmedFamiliesCount: state.rsvps.filter((r) => r.attending).length,
      wishesCount: wishes.length,
    },
  };
}
