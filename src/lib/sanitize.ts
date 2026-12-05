import {
  countConfirmedFamilies,
  getEffectiveGroupSeats,
  isSeatBearingAttendance,
  namesLikelyMatch,
  parseCompanionNamesList,
} from './family-dedup';
import type {
  DatabaseState,
  GiftRecord,
  InvitationGroup,
  PrivateContribution,
  PublicBootstrapPayload,
  PublicGift,
  PublicGroupConfirmedEntry,
  PublicGroupGreeting,
  PublicGroupMemberStatus,
  PublicWish,
} from './types';

function extractCompanionFirstNames(notes: string | null): string[] {
  return parseCompanionNamesList(notes)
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

  const confirmedEntries: PublicGroupConfirmedEntry[] = groupRsvps.map((r) => {
    const isAlreadyCounted = Boolean(
      r.alreadyRegisteredByFamily ||
        (r.attending && r.adultsCount === 0 && r.childrenCount === 0),
    );
    const seatsCount =
      r.attending && !isAlreadyCounted
        ? Math.max(0, r.adultsCount + r.childrenCount)
        : 0;
    return {
      id: r.id,
      primaryFirstName: r.guestName.trim().split(/\s+/)[0] || 'Familiar',
      attending: r.attending,
      alreadyRegisteredByFamily: isAlreadyCounted,
      seatsCount,
      companionNames:
        r.attending && !isAlreadyCounted
          ? extractCompanionFirstNames(r.companionsNotes)
          : [],
      confirmedMemberIds: r.confirmedMemberIds ?? [],
      createdAt: r.createdAt,
    };
  });

  const reservedSeats = getEffectiveGroupSeats(group);
  const confirmedSeatsCount = confirmedEntries.reduce(
    (sum, entry) => sum + entry.seatsCount,
    0,
  );

  const seatBearingRsvps = groupRsvps.filter(isSeatBearingAttendance);
  const members: PublicGroupMemberStatus[] = (group.members ?? []).map((member) => {
    const directMatch = seatBearingRsvps.find((r) =>
      (r.confirmedMemberIds ?? []).includes(member.id),
    );
    const legacyMatch =
      directMatch ??
      seatBearingRsvps.find((r) => {
        if ((r.confirmedMemberIds ?? []).length > 0) return false;
        const people = [r.guestName, ...parseCompanionNamesList(r.companionsNotes)];
        return people.some((person) => namesLikelyMatch(person, member.name));
      });

    return {
      id: member.id,
      name: member.name,
      role: member.role,
      confirmedByFirstName: legacyMatch
        ? legacyMatch.guestName.trim().split(/\s+/)[0] || 'Familiar'
        : null,
      confirmedRsvpId: legacyMatch?.id ?? null,
    };
  });

  return {
    slug: group.slug,
    groupName: group.groupName,
    customMessage: group.customMessage,
    reservedSeats,
    confirmedSeatsCount,
    remainingSeats: Math.max(0, reservedSeats - confirmedSeatsCount),
    members,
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
    const maxUnits = Math.max(1, gift.maxUnits ?? 1);
    const reservedUnits = giftContributions.length;
    const remainingUnits = Math.max(0, maxUnits - reservedUnits);
    const isReserved = reservedUnits >= maxUnits;
    const clampedUnits = Math.min(maxUnits, reservedUnits);

    return {
      id: gift.id,
      title: gift.title,
      description: gift.description,
      category: gift.category,
      targetAmount: gift.targetAmount,
      imageUrl: gift.imageUrl,
      referenceUrl: gift.referenceUrl,
      sortOrder: gift.sortOrder,
      collectedAmount: clampedUnits * gift.targetAmount,
      remainingAmount: remainingUnits * gift.targetAmount,
      progressPercent: Math.min(100, Math.round((reservedUnits / maxUnits) * 100)),
      contributorsCount: reservedUnits,
      hasContributors: reservedUnits > 0,
      isReserved,
      maxUnits,
      reservedUnits,
      remainingUnits,
    };
  }

  const collectedAmount = giftContributions.reduce(
    (sum, item) => sum + Math.max(0, Number(item.amount) || 0),
    0,
  );
  const safeTarget = Math.max(1, gift.targetAmount || 1);
  const progressPercent = Math.min(100, Math.round((collectedAmount / safeTarget) * 100));
  const remainingAmount = Math.max(0, gift.targetAmount - collectedAmount);
  const isReserved = gift.targetAmount > 0 && collectedAmount >= gift.targetAmount;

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
    isReserved,
    maxUnits: 1,
    reservedUnits: isReserved ? 1 : 0,
    remainingUnits: isReserved ? 0 : 1,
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

  // Todos los mensajes visibles salvo los ocultados manualmente desde el Panel de Papás
  const wishes: PublicWish[] = state.rsvps
    .filter((r) => r.showDedicationPublicly !== false && Boolean(r.dedicationMessage?.trim()))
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
      nequiQrUrl: state.settings.nequiQrUrl || '',
      llaveBreB: state.settings.llaveBreB,
      whatsappContact: state.settings.whatsappContact,
      communalShortfallNote: state.settings.communalShortfallNote,
    },
    group: matchedGroup ? buildPublicGroupGreeting(matchedGroup, state) : null,
    gifts: activeGifts,
    wishes,
    stats: {
      confirmedFamiliesCount: countConfirmedFamilies(state.rsvps),
      wishesCount: wishes.length,
    },
  };
}
