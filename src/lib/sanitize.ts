import type {
  DatabaseState,
  GiftRecord,
  InvitationGroup,
  PrivateContribution,
  PublicBootstrapPayload,
  PublicGift,
  PublicGroupConfirmedEntry,
  PublicGroupGreeting,
  PublicWish,
} from './types';

function extractCompanionFirstNames(notes: string | null): string[] {
  if (!notes) return [];
  const cleaned = notes.replace(/\[.*?\]/g, '').trim();
  if (!cleaned) return [];

  return cleaned
    .split(/[,;\n]+|\s+y\s+/i)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => part.split(/\s+/)[0])
    .filter(Boolean);
}

function buildPublicGroupGreeting(
  group: InvitationGroup,
  state: DatabaseState,
): PublicGroupGreeting {
  const groupSlugLower = group.slug.toLowerCase();
  const groupRsvps = state.rsvps.filter(
    (r) => r.groupSlug?.toLowerCase() === groupSlugLower,
  );

  const confirmedEntries: PublicGroupConfirmedEntry[] = groupRsvps.map((r) => ({
    id: r.id,
    primaryFirstName: r.guestName.trim().split(/\s+/)[0] || 'Familiar',
    attending: r.attending,
    seatsCount: r.attending ? Math.max(0, r.adultsCount + r.childrenCount) : 0,
    companionNames: r.attending ? extractCompanionFirstNames(r.companionsNotes) : [],
    createdAt: r.createdAt,
  }));

  const confirmedSeatsCount = confirmedEntries.reduce(
    (sum, entry) => sum + entry.seatsCount,
    0,
  );

  return {
    slug: group.slug,
    groupName: group.groupName,
    customMessage: group.customMessage,
    reservedSeats: group.reservedSeats,
    confirmedSeatsCount,
    remainingSeats: Math.max(0, group.reservedSeats - confirmedSeatsCount),
    confirmedEntries,
  };
}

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

  // Todos los mensajes escritos por los invitados son visibles en el mural sin PII
  const wishes: PublicWish[] = state.rsvps
    .filter((r) => Boolean(r.dedicationMessage?.trim()))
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
    group: matchedGroup ? buildPublicGroupGreeting(matchedGroup, state) : null,
    gifts: activeGifts,
    wishes,
    stats: {
      confirmedFamiliesCount: state.rsvps.filter((r) => r.attending).length,
      wishesCount: wishes.length,
    },
  };
}
