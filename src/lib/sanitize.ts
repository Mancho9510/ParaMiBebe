import {
  countConfirmedFamilies,
  getEffectiveGroupSeats,
  isSeatBearingAttendance,
  namesLikelyMatch,
  normalizePhoneDigits,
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
  PublicGroupGiftContributor,
  PublicGroupGreeting,
  PublicGroupMemberStatus,
  PublicGroupPool,
  PublicWish,
} from './types';

function extractCompanionFirstNames(notes: string | null): string[] {
  return parseCompanionNamesList(notes)
    .map((part) => part.split(/\s+/)[0])
    .filter(Boolean);
}

function firstNameOnly(raw: string | null | undefined, fallback = 'Invitado'): string {
  const first = (raw ?? '').trim().split(/\s+/)[0];
  return first || fallback;
}

function buildPublicGroupGreeting(
  group: InvitationGroup,
  state: DatabaseState,
): PublicGroupGreeting {
  const groupSlugLower = group.slug.toLowerCase();
  const groupRsvps = state.rsvps.filter(
    (r) => r.groupSlug?.toLowerCase() === groupSlugLower,
  );

  const showAttendees = Boolean(group.showGroupAttendees);
  const showGiftActivity = Boolean(group.showGroupGiftActivity);
  const isOpenGroup = Boolean(group.isOpenGroup);
  const maxSeatsPerRsvp = Math.max(1, group.maxSeatsPerRsvp ?? 2);

  const allEntries: PublicGroupConfirmedEntry[] = groupRsvps.map((r) => {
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
      primaryFirstName: firstNameOnly(r.guestName, 'Familiar'),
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
  const confirmedSeatsCount = isOpenGroup
    ? 0
    : allEntries.reduce((sum, entry) => sum + entry.seatsCount, 0);

  const seatBearingRsvps = groupRsvps.filter(isSeatBearingAttendance);
  // En grupos libres nunca exponemos la lista privada de integrantes al público;
  // en grupos familiares solo proyectamos la whitelist segura sin teléfonos ni IDs internos.
  const members: PublicGroupMemberStatus[] = isOpenGroup
    ? []
    : (group.members ?? []).map((member) => {
        if (!showAttendees) {
          return {
            id: member.id,
            name: member.name,
            role: member.role,
            confirmedByFirstName: null,
            confirmedRsvpId: null,
          };
        }

        const directMatch = seatBearingRsvps.find((r) =>
          (r.confirmedMemberIds ?? []).includes(member.id),
        );
        const memberDigits = member.phone ? normalizePhoneDigits(member.phone) : '';
        const phoneMatch =
          directMatch ??
          (memberDigits.length >= 7
            ? seatBearingRsvps.find(
                (r) => normalizePhoneDigits(r.guestPhone) === memberDigits,
              )
            : undefined);
        const legacyMatch =
          phoneMatch ??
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
            ? firstNameOnly(legacyMatch.guestName, 'Familiar')
            : null,
          confirmedRsvpId: legacyMatch?.id ?? null,
        };
      });

  // Privacidad estricta: solo los aportes de ESTE mismo grupo si el toggle está activado
  const groupGiftActivity: Record<string, PublicGroupGiftContributor[]> = {};
  if (showGiftActivity) {
    const groupRsvpIds = new Set(groupRsvps.map((r) => r.id));
    for (const contrib of state.contributions) {
      if (!contrib.rsvpId || !groupRsvpIds.has(contrib.rsvpId)) continue;
      if (!groupGiftActivity[contrib.giftId]) {
        groupGiftActivity[contrib.giftId] = [];
      }
      groupGiftActivity[contrib.giftId].push({
        firstName: firstNameOnly(contrib.contributorName, 'Compañero'),
        amount: Math.max(0, Number(contrib.amount) || 0),
        createdAt: contrib.createdAt,
      });
    }
  }

  // Vaquitas grupales: únicamente de ESTE grupo y solo si showGroupGiftActivity === true
  const groupPools: PublicGroupPool[] = showGiftActivity
    ? (state.groupPools ?? [])
        .filter((p) => p.isActive && p.groupSlug.toLowerCase() === groupSlugLower)
        .map((pool) => {
          const pledges = (state.groupPoolPledges ?? [])
            .filter((pl) => pl.poolId === pool.id)
            .map((pl) => ({
              id: pl.id,
              firstName: firstNameOnly(pl.memberName, 'Compañero'),
              amount: Math.max(0, Number(pl.amount) || 0),
              status: pl.status,
              createdAt: pl.createdAt,
            }));
          const totalAmount = pledges.reduce((sum, pl) => sum + pl.amount, 0);
          return {
            id: pool.id,
            groupSlug: pool.groupSlug,
            giftId: pool.giftId,
            title: pool.title,
            targetAmount: pool.targetAmount,
            note: pool.note,
            createdByFirstName: firstNameOnly(pool.createdByName, 'Organizador'),
            totalAmount,
            pledges,
            createdAt: pool.createdAt,
          };
        })
    : [];

  return {
    slug: group.slug,
    groupName: group.groupName,
    customMessage: group.customMessage,
    reservedSeats,
    confirmedSeatsCount,
    remainingSeats: isOpenGroup
      ? maxSeatsPerRsvp
      : Math.max(0, reservedSeats - confirmedSeatsCount),
    isOpenGroup,
    maxSeatsPerRsvp,
    showGroupAttendees: showAttendees,
    showGroupGiftActivity: showGiftActivity,
    members,
    confirmedEntries: showAttendees ? allEntries : [],
    groupGiftActivity,
    groupPools,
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
      referenceUrl: null,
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
    referenceUrl: null,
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

  // Todos los mensajes visibles salvo los ocultados manualmente desde el Panel de Papás (solo lectura pública)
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
      themeVariant: state.settings.themeVariant ?? 'boy',
      balloonStyle: state.settings.balloonStyle ?? 'watercolor_bubble',
      fontPreset: state.settings.fontPreset ?? 'fredoka',
      giftGratitudeNote:
        state.settings.giftGratitudeNote ||
        'Tu presencia y tu cariño son el regalo más grande para nuestro bebé. Si deseas sumar un granito de arena —sea cual sea el monto o detalle— lo recibimos con el corazón agradecido; cada gesto es una enorme bendición para nuestra familia.',
      updatedAt: state.settings.updatedAt,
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
