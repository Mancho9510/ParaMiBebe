import type {
  FamilyConflictCode,
  FamilySide,
  GiftMode,
  GroupMemberRole,
  InvitationGroup,
  InviteeRecord,
  InviteStatus,
  PrivateRsvp,
  PublicGroupConfirmedEntry,
} from './types';

const NAME_CONNECTORS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y']);
const GUEST_VERIFY_TITLE_STOPWORDS = new Set([
  'tia',
  'tio',
  'abuela',
  'abuelo',
  'prima',
  'primo',
  'familia',
  'fam',
  'don',
  'dona',
  'sr',
  'sra',
]);
const FAMILY_ALREADY_COUNTED_NOTE = 'cupo ya contado por un familiar del grupo';

export interface ClientNameOverlapResult {
  matchedSelf: { entryFirstName: string } | null;
  matchedCompanions: Array<{ name: string; entryFirstName: string }>;
}

export interface ServerPhoneDuplicateResult {
  duplicatePhone: boolean;
  scope: 'same_group' | 'other_link' | null;
  matchedByFirstName: string | null;
  matchedMemberId: string | null;
}

export interface ServerGroupConflict {
  code: FamilyConflictCode;
  message: string;
  details: Record<string, unknown>;
}

export interface AdminDuplicateAlert {
  id: string;
  severity: 'high' | 'medium';
  type: 'over_capacity' | 'duplicate_phone' | 'name_overlap' | 'cross_link';
  message: string;
  rsvpIds: string[];
  groupSlug?: string | null;
}

export interface AdminDuplicateReport {
  alerts: AdminDuplicateAlert[];
  rsvpWarnings: Record<string, string[]>;
  overCapacityGroupSlugs: string[];
}

export function normalizePersonName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractNameTokens(raw: string): string[] {
  const normalized = normalizePersonName(raw);
  if (!normalized) return [];
  return normalized
    .split(' ')
    .filter((token) => token.length >= 2 && !NAME_CONNECTORS.has(token));
}

function tokensMatch(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length >= 4 && b.length >= 4) {
    return a.startsWith(b) || b.startsWith(a);
  }
  return false;
}

export function namesLikelyMatch(nameA: string, nameB: string): boolean {
  const normA = normalizePersonName(nameA);
  const normB = normalizePersonName(nameB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const tokensA = extractNameTokens(normA);
  const tokensB = extractNameTokens(normB);
  if (tokensA.length === 0 || tokensB.length === 0) return false;

  if (tokensA.length === 1) {
    return tokensMatch(tokensA[0], tokensB[0]);
  }
  if (tokensB.length === 1) {
    return tokensMatch(tokensB[0], tokensA[0]);
  }

  if (!tokensMatch(tokensA[0], tokensB[0])) {
    return false;
  }

  const restA = tokensA.slice(1);
  const restB = tokensB.slice(1);
  return restA.some((ta) => restB.some((tb) => tokensMatch(ta, tb)));
}

export function guestNameVerifiesMatch(inputName: string, storedName: string): boolean {
  if (!inputName.trim() || !storedName.trim()) return false;
  if (namesLikelyMatch(inputName, storedName)) return true;

  const filterSignificant = (raw: string) =>
    extractNameTokens(raw).filter(
      (token) => token.length >= 3 && !GUEST_VERIFY_TITLE_STOPWORDS.has(token),
    );

  const inputTokens = filterSignificant(inputName);
  const storedTokens = filterSignificant(storedName);
  if (inputTokens.length === 0 || storedTokens.length === 0) return false;

  return inputTokens.some((ta) => storedTokens.some((tb) => tokensMatch(ta, tb)));
}

export function parseStoredCustomGiftNote(
  rawNote: string | null | undefined,
  giftMode: GiftMode,
): { cleanNote: string; includeEnvelope: boolean } {
  const parts = (rawNote ?? '')
    .split(/\s*·\s*/)
    .map((p) => p.trim())
    .filter(Boolean);

  let foundEnvelopeMarker = false;
  const userParts: string[] = [];

  for (const part of parts) {
    const norm = normalizePersonName(part);
    if (
      norm === 'tambien participara con lluvia de sobres' ||
      norm === 'lluvia de sobres'
    ) {
      foundEnvelopeMarker = true;
      continue;
    }
    if (norm.startsWith('sobrante de ')) {
      continue;
    }
    userParts.push(part);
  }

  return {
    cleanNote: userParts.join(' · '),
    includeEnvelope: giftMode === 'envelope' || foundEnvelopeMarker,
  };
}

export function normalizePhoneDigits(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length >= 9 && digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.length === 14 && digits.startsWith('5757')) {
    digits = digits.slice(2);
  }
  if (digits.length === 12 && digits.startsWith('57')) {
    return digits.slice(-10);
  }
  return digits;
}

export function parseCompanionNamesList(notes: string | null | undefined): string[] {
  if (!notes) return [];
  const cleaned = notes.replace(/\[.*?\]/g, '').trim();
  if (!cleaned) return [];
  if (normalizePersonName(cleaned) === FAMILY_ALREADY_COUNTED_NOTE) {
    return [];
  }

  return cleaned
    .split(/[,;\n]+|\s+y\s+/i)
    .map((part) => part.trim())
    .filter((part) => {
      if (!part) return false;
      const norm = normalizePersonName(part);
      return norm.length > 0 && norm !== FAMILY_ALREADY_COUNTED_NOTE;
    });
}

export function isSeatBearingAttendance(
  rsvp: Pick<
    PrivateRsvp,
    'attending' | 'alreadyRegisteredByFamily' | 'adultsCount' | 'childrenCount'
  >,
): boolean {
  return (
    Boolean(rsvp.attending) &&
    !rsvp.alreadyRegisteredByFamily &&
    rsvp.adultsCount + rsvp.childrenCount > 0
  );
}

export function countConfirmedFamilies(rsvps: PrivateRsvp[]): number {
  const groupedSlugs = new Set<string>();
  let ungroupedCount = 0;

  for (const rsvp of rsvps) {
    if (!isSeatBearingAttendance(rsvp)) continue;
    const slug = rsvp.groupSlug?.trim().toLowerCase();
    if (slug) {
      groupedSlugs.add(slug);
    } else {
      ungroupedCount += 1;
    }
  }

  return groupedSlugs.size + ungroupedCount;
}

export function getEffectiveGroupSeats(
  group: Pick<InvitationGroup, 'reservedSeats' | 'members'>,
): number {
  return Math.max(1, group.reservedSeats || 0, group.members?.length ?? 0);
}

export function fullNamesStrictlyMatch(nameA: string, nameB: string): boolean {
  const normA = normalizePersonName(nameA);
  const normB = normalizePersonName(nameB);
  if (!normA || !normB) return false;

  const tokensA = extractNameTokens(normA);
  const tokensB = extractNameTokens(normB);
  if (tokensA.length < 2 || tokensB.length < 2) return false;

  if (normA === normB) return true;
  if (tokensA[0] !== tokensB[0]) return false;

  const [shorter, longer] =
    tokensA.length <= tokensB.length ? [tokensA, tokensB] : [tokensB, tokensA];
  const longerSet = new Set(longer);
  return shorter.every((token) => longerSet.has(token));
}

export interface InviteeDuplicateAlert {
  id: string;
  inviteeIdA: string;
  inviteeIdB: string | null;
  rsvpId: string | null;
  reason: 'same_phone' | 'similar_name' | 'already_rsvped';
  matchBasis: 'phone_and_name' | 'phone' | 'name';
  severity: 'high' | 'medium';
  message: string;
}

export function detectInviteeDuplicates(
  invitees: InviteeRecord[],
  _rsvps: PrivateRsvp[] = [],
): InviteeDuplicateAlert[] {
  const alerts: InviteeDuplicateAlert[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < invitees.length; i += 1) {
    const a = invitees[i];
    const phoneA = normalizePhoneDigits(a.phoneNormalized || a.phone);

    for (let j = i + 1; j < invitees.length; j += 1) {
      const b = invitees[j];
      if (a.dismissedDuplicateOf === b.id || b.dismissedDuplicateOf === a.id) {
        continue;
      }

      const phoneB = normalizePhoneDigits(b.phoneNormalized || b.phone);
      const samePhone = phoneA.length >= 7 && phoneA === phoneB;
      const strictName = fullNamesStrictlyMatch(a.fullName, b.fullName);
      const samePhoneAndName =
        samePhone && (strictName || namesLikelyMatch(a.fullName, b.fullName));

      if (!samePhone && !strictName) continue;

      const pairKey = [a.id, b.id].sort().join(':');
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const sideCross =
        a.familySide !== 'unspecified' &&
        b.familySide !== 'unspecified' &&
        a.familySide !== b.familySide;

      const sideNote = sideCross
        ? ' (cruce entre lista de Papá y lista de Mamá)'
        : '';

      if (samePhone) {
        alerts.push({
          id: `inv-phone:${pairKey}`,
          inviteeIdA: a.id,
          inviteeIdB: b.id,
          rsvpId: null,
          reason: 'same_phone',
          matchBasis: samePhoneAndName ? 'phone_and_name' : 'phone',
          severity: 'high',
          message: samePhoneAndName
            ? `Mismo teléfono (${a.phone}) y nombre coincidente para "${a.fullName}" y "${b.fullName}"${sideNote}.`
            : `Mismo teléfono (${a.phone}) para "${a.fullName}" y "${b.fullName}"${sideNote}.`,
        });
      } else {
        alerts.push({
          id: `inv-name:${pairKey}`,
          inviteeIdA: a.id,
          inviteeIdB: b.id,
          rsvpId: null,
          reason: 'similar_name',
          matchBasis: 'name',
          severity: 'medium',
          message: `Nombre completo similar con teléfonos distintos: "${a.fullName}" y "${b.fullName}"${sideNote}.`,
        });
      }
    }
  }

  const priorityOrder: Record<InviteeDuplicateAlert['matchBasis'], number> = {
    phone_and_name: 0,
    phone: 1,
    name: 2,
  };

  return alerts.sort((x, y) => priorityOrder[x.matchBasis] - priorityOrder[y.matchBasis]);
}

export function findClientNameOverlaps(
  guestName: string,
  companionNames: string[],
  confirmedEntries: PublicGroupConfirmedEntry[],
): ClientNameOverlapResult {
  const seatEntries = confirmedEntries.filter(
    (entry) => entry.attending && !entry.alreadyRegisteredByFamily && entry.seatsCount > 0,
  );

  if (seatEntries.length === 0) {
    return { matchedSelf: null, matchedCompanions: [] };
  }

  const entryPeople = seatEntries.map((entry) => ({
    entryFirstName: entry.primaryFirstName,
    names: [entry.primaryFirstName, ...entry.companionNames].filter(Boolean),
  }));

  let matchedSelf: { entryFirstName: string } | null = null;
  if (guestName.trim().length >= 2) {
    for (const ep of entryPeople) {
      if (ep.names.some((existing) => namesLikelyMatch(guestName, existing))) {
        matchedSelf = { entryFirstName: ep.entryFirstName };
        break;
      }
    }
  }

  const matchedCompanions: Array<{ name: string; entryFirstName: string }> = [];
  for (const comp of companionNames) {
    const trimmed = comp.trim();
    if (trimmed.length < 2) continue;
    for (const ep of entryPeople) {
      if (ep.names.some((existing) => namesLikelyMatch(trimmed, existing))) {
        matchedCompanions.push({
          name: trimmed,
          entryFirstName: ep.entryFirstName,
        });
        break;
      }
    }
  }

  return { matchedSelf, matchedCompanions };
}

function findRsvpConfirmingMember(
  member: { id: string; name: string },
  groupSeatBearingRsvps: PrivateRsvp[],
): PrivateRsvp | undefined {
  const direct = groupSeatBearingRsvps.find((r) =>
    (r.confirmedMemberIds ?? []).includes(member.id),
  );
  if (direct) return direct;

  return groupSeatBearingRsvps.find((r) => {
    if ((r.confirmedMemberIds ?? []).length > 0) return false;
    const people = [r.guestName, ...parseCompanionNamesList(r.companionsNotes)];
    return people.some((person) => namesLikelyMatch(person, member.name));
  });
}

export function findServerPhoneDuplicate(params: {
  guestPhone: string;
  group: InvitationGroup | null | undefined;
  allRsvps: PrivateRsvp[];
  allGroups: InvitationGroup[];
}): ServerPhoneDuplicateResult {
  const { guestPhone, group, allRsvps, allGroups } = params;
  const normalizedPhone = normalizePhoneDigits(guestPhone);

  if (normalizedPhone.length < 7) {
    return {
      duplicatePhone: false,
      scope: null,
      matchedByFirstName: null,
      matchedMemberId: null,
    };
  }

  const seatBearingRsvps = allRsvps.filter(isSeatBearingAttendance);

  const matchedMember =
    group && !group.isOpenGroup && (group.members?.length ?? 0) > 0
      ? (group.members ?? []).find(
          (m) =>
            m.phone &&
            normalizePhoneDigits(m.phone).length >= 7 &&
            normalizePhoneDigits(m.phone) === normalizedPhone,
        )
      : undefined;
  const matchedMemberId = matchedMember?.id ?? null;

  if (group) {
    const groupSlugLower = group.slug.trim().toLowerCase();
    const sameGroupRsvps = seatBearingRsvps.filter(
      (r) => r.groupSlug?.trim().toLowerCase() === groupSlugLower,
    );

    const samePhoneRsvp = sameGroupRsvps.find(
      (r) => normalizePhoneDigits(r.guestPhone) === normalizedPhone,
    );
    if (samePhoneRsvp) {
      const firstName = group.showGroupAttendees
        ? samePhoneRsvp.guestName.trim().split(/\s+/)[0] || 'otro invitado'
        : null;
      return {
        duplicatePhone: true,
        scope: 'same_group',
        matchedByFirstName: firstName,
        matchedMemberId,
      };
    }

    if (matchedMember) {
      const confirmedMemberRsvp = findRsvpConfirmingMember(matchedMember, sameGroupRsvps);
      if (confirmedMemberRsvp) {
        const firstName = group.showGroupAttendees
          ? confirmedMemberRsvp.guestName.trim().split(/\s+/)[0] || 'un familiar'
          : null;
        return {
          duplicatePhone: true,
          scope: 'same_group',
          matchedByFirstName: firstName,
          matchedMemberId,
        };
      }
    }
  }

  // Coincidencia directa por teléfono en enlace general (/) u otro grupo (sin filtrar nombres)
  const crossPhoneRsvp = seatBearingRsvps.find(
    (r) => normalizePhoneDigits(r.guestPhone) === normalizedPhone,
  );
  if (crossPhoneRsvp) {
    return {
      duplicatePhone: true,
      scope: 'other_link',
      matchedByFirstName: null,
      matchedMemberId,
    };
  }

  // Coincidencia contra integrante nominal confirmado en cualquier otro grupo (sin filtrar nombres)
  for (const g of allGroups) {
    if (!g.members || g.members.length === 0) continue;
    const gSlugLower = g.slug.trim().toLowerCase();
    const gRsvps = seatBearingRsvps.filter(
      (r) => r.groupSlug?.trim().toLowerCase() === gSlugLower,
    );
    if (gRsvps.length === 0) continue;

    for (const member of g.members) {
      if (!member.phone) continue;
      const memberDigits = normalizePhoneDigits(member.phone);
      if (memberDigits.length < 7 || memberDigits !== normalizedPhone) continue;
      if (findRsvpConfirmingMember(member, gRsvps)) {
        return {
          duplicatePhone: true,
          scope: 'other_link',
          matchedByFirstName: null,
          matchedMemberId,
        };
      }
    }
  }

  return {
    duplicatePhone: false,
    scope: null,
    matchedByFirstName: null,
    matchedMemberId,
  };
}

export function findServerGroupConflicts(params: {
  guestName: string;
  guestPhone: string;
  attending: boolean;
  alreadyRegisteredByFamily: boolean;
  adultsCount: number;
  childrenCount: number;
  companionsNotes: string | null | undefined;
  selectedMemberIds: string[];
  confirmDistinctGuests: boolean;
  group: InvitationGroup | null | undefined;
  existingGroupRsvps: PrivateRsvp[];
  allRsvps?: PrivateRsvp[];
  allGroups?: InvitationGroup[];
}): ServerGroupConflict | null {
  const {
    guestName,
    guestPhone,
    attending,
    alreadyRegisteredByFamily,
    adultsCount,
    childrenCount,
    companionsNotes,
    selectedMemberIds,
    confirmDistinctGuests,
    group,
    existingGroupRsvps,
    allRsvps = existingGroupRsvps,
    allGroups = group ? [group] : [],
  } = params;

  if (!attending || alreadyRegisteredByFamily) {
    return null;
  }

  const seatBearingRsvps = existingGroupRsvps.filter(isSeatBearingAttendance);
  const requestedSeats = Math.max(0, adultsCount) + Math.max(0, childrenCount);

  if (group) {
    // 0. Grupos libres: sin límite global, pero con tope estricto por registro (máx. 2 por defecto)
    if (group.isOpenGroup) {
      const maxPerRsvp = Math.max(1, group.maxSeatsPerRsvp ?? 2);
      if (requestedSeats > maxPerRsvp) {
        return {
          code: 'OPEN_GROUP_LIMIT_EXCEEDED',
          message: `En este enlace puedes confirmar máximo ${maxPerRsvp} ${maxPerRsvp === 1 ? 'persona' : 'personas'} por registro.`,
          details: {
            maxSeatsPerRsvp: maxPerRsvp,
            requestedSeats,
          },
        };
      }
    } else {
      // 1. Integrantes nominales repetidos (Capa C)
      if (group.members && group.members.length > 0 && selectedMemberIds.length > 0) {
        const memberMap = new Map(group.members.map((m) => [m.id, m]));
        const alreadyTakenNames: string[] = [];
        let takenByFirstName: string | null = null;

        for (const memberId of selectedMemberIds) {
          const existingRsvp = seatBearingRsvps.find((r) =>
            (r.confirmedMemberIds ?? []).includes(memberId),
          );
          if (existingRsvp) {
            const member = memberMap.get(memberId);
            if (member) {
              alreadyTakenNames.push(member.name);
            }
            if (!takenByFirstName) {
              takenByFirstName = existingRsvp.guestName.trim().split(/\s+/)[0] || 'un familiar';
            }
          }
        }

        if (alreadyTakenNames.length > 0) {
          const namesLabel = alreadyTakenNames.join(', ');
          return {
            code: 'MEMBERS_ALREADY_CONFIRMED',
            message: `${namesLabel} ya ${alreadyTakenNames.length === 1 ? 'fue confirmado/a' : 'fueron confirmados'} por ${takenByFirstName}. Elige "Ya me anotó un familiar" para no duplicar cupos.`,
            details: {
              matchedNames: alreadyTakenNames,
              matchedByFirstName: takenByFirstName ?? 'un familiar',
            },
          };
        }
      }

      // 2. Blindaje de cupos del grupo (Capa A)
      const reservedSeats = getEffectiveGroupSeats(group);
      const confirmedSeatsCount = seatBearingRsvps.reduce(
        (sum, r) => sum + r.adultsCount + r.childrenCount,
        0,
      );
      const remainingSeats = Math.max(0, reservedSeats - confirmedSeatsCount);

      if (requestedSeats > remainingSeats) {
        const lastByFirstName =
          seatBearingRsvps[0]?.guestName.trim().split(/\s+/)[0] || 'un familiar';

        if (remainingSeats === 0) {
          return {
            code: 'GROUP_FULL',
            message: `Los ${reservedSeats} cupos de ${group.groupName} ya fueron confirmados (por ${lastByFirstName}). Selecciona "Ya me anotó un familiar" para enviar tu regalo o mensaje sin duplicar cupos.`,
            details: {
              confirmedSeatsCount,
              reservedSeats,
              remainingSeats,
              matchedByFirstName: lastByFirstName,
            },
          };
        }

        return {
          code: 'GROUP_SEATS_EXCEEDED',
          message: `En ${group.groupName} solo ${remainingSeats === 1 ? 'queda 1 cupo disponible' : `quedan ${remainingSeats} cupos disponibles`} de ${reservedSeats}. Ajusta tus cupos o elige "Ya me anotó un familiar".`,
          details: {
            confirmedSeatsCount,
            reservedSeats,
            remainingSeats,
            matchedByFirstName: lastByFirstName,
          },
        };
      }
    }
  }

  if (confirmDistinctGuests) {
    return null;
  }

  // 3. Teléfono duplicado (mismo grupo, miembro confirmado por teléfono, enlace general u otro grupo)
  const phoneDup = findServerPhoneDuplicate({
    guestPhone,
    group,
    allRsvps,
    allGroups,
  });
  if (phoneDup.duplicatePhone) {
    if (phoneDup.scope === 'same_group' && phoneDup.matchedByFirstName) {
      const msg = group?.isOpenGroup
        ? `Ese número de WhatsApp ya registró asistencia en este grupo (${phoneDup.matchedByFirstName}). Si deseas actualizar algo o ya te anotaron, selecciona "Ya me anotó un familiar / acompañante".`
        : `Ese número de WhatsApp ya tiene cupos confirmados en este grupo (registro de ${phoneDup.matchedByFirstName}). Si ya te anotaron, cambia a "Ya me anotó un familiar" para no duplicar cupos.`;
      return {
        code: 'DUPLICATE_PHONE',
        message: msg,
        details: { matchedByFirstName: phoneDup.matchedByFirstName },
      };
    }

    return {
      code: 'DUPLICATE_PHONE',
      message:
        'Ese número de WhatsApp ya tiene una confirmación de asistencia registrada. Si ya te anotaron o deseas dejar solo un regalo o mensaje, selecciona "Ya me anotó un familiar / ya estoy registrado".',
      details: {},
    };
  }

  if (!group || (group.isOpenGroup && !group.showGroupAttendees)) {
    return null;
  }

  // 4. Cruce de nombres dentro del mismo grupo (Capa B)
  const incomingCompanions = parseCompanionNamesList(companionsNotes);
  const incomingNames = [guestName.trim(), ...incomingCompanions].filter(
    (name) => name.length >= 2,
  );

  const matchedNames: string[] = [];
  let matchedByFirstName: string | null = null;

  for (const existing of seatBearingRsvps) {
    const existingPeople = [
      existing.guestName,
      ...parseCompanionNamesList(existing.companionsNotes),
    ].filter((name) => name.trim().length >= 2);

    for (const candidate of incomingNames) {
      if (existingPeople.some((ep) => namesLikelyMatch(candidate, ep))) {
        if (!matchedNames.includes(candidate)) {
          matchedNames.push(candidate);
        }
        if (!matchedByFirstName) {
          matchedByFirstName = existing.guestName.trim().split(/\s+/)[0] || 'un familiar';
        }
      }
    }
  }

  if (matchedNames.length > 0) {
    return {
      code: 'NAME_OVERLAP',
      message: `Detectamos que ${matchedNames.join(', ')} ya figura en el registro de ${matchedByFirstName}. ¿Ya te anotaron en esos cupos?`,
      details: {
        matchedNames,
        matchedByFirstName: matchedByFirstName ?? 'un familiar',
      },
    };
  }

  return null;
}

export function detectAdminDuplicateWarnings(
  rsvps: PrivateRsvp[],
  groups: InvitationGroup[],
): AdminDuplicateReport {
  const alerts: AdminDuplicateAlert[] = [];
  const rsvpWarnings: Record<string, string[]> = {};
  const overCapacityGroupSlugs: string[] = [];

  const addWarning = (rsvpId: string, text: string) => {
    if (!rsvpWarnings[rsvpId]) {
      rsvpWarnings[rsvpId] = [];
    }
    if (!rsvpWarnings[rsvpId].includes(text)) {
      rsvpWarnings[rsvpId].push(text);
    }
  };

  const seatBearing = rsvps.filter(isSeatBearingAttendance);

  // 1. Grupos con sobrecupo (solo aplica a grupos con cupos asignados, no a grupos libres)
  for (const group of groups) {
    if (group.isOpenGroup) continue;
    const slugLower = group.slug.toLowerCase();
    const groupRsvps = seatBearing.filter(
      (r) => r.groupSlug?.trim().toLowerCase() === slugLower,
    );
    const totalSeats = groupRsvps.reduce(
      (sum, r) => sum + r.adultsCount + r.childrenCount,
      0,
    );
    const effectiveSeats = getEffectiveGroupSeats(group);
    if (totalSeats > effectiveSeats) {
      overCapacityGroupSlugs.push(group.slug);
      const ids = groupRsvps.map((r) => r.id);
      const msg = `El grupo "${group.groupName}" suma ${totalSeats} cupos confirmados para ${effectiveSeats} sugeridos.`;
      alerts.push({
        id: `over-capacity:${slugLower}`,
        severity: 'high',
        type: 'over_capacity',
        message: msg,
        rsvpIds: ids,
        groupSlug: group.slug,
      });
      for (const id of ids) {
        addWarning(id, `Sobrecupo en ${group.groupName} (${totalSeats}/${effectiveSeats})`);
      }
    }
  }

  // 2. Teléfonos repetidos entre RSVPs con cupos
  const byPhone = new Map<string, PrivateRsvp[]>();
  for (const rsvp of seatBearing) {
    const phone = normalizePhoneDigits(rsvp.guestPhone);
    if (phone.length < 7) continue;
    const list = byPhone.get(phone) ?? [];
    list.push(rsvp);
    byPhone.set(phone, list);
  }

  for (const [phone, list] of byPhone.entries()) {
    if (list.length <= 1) continue;
    const names = list.map((r) => r.guestName).join(' y ');
    const hasCrossLink = new Set(list.map((r) => r.groupSlug?.toLowerCase() || '__general__')).size > 1;
    const ids = list.map((r) => r.id);
    alerts.push({
      id: `dup-phone:${phone}`,
      severity: 'high',
      type: hasCrossLink ? 'cross_link' : 'duplicate_phone',
      message: hasCrossLink
        ? `Mismo teléfono (${list[0].guestPhone}) usado en distintos enlaces: ${names}.`
        : `Teléfono repetido (${list[0].guestPhone}) sumando cupos: ${names}.`,
      rsvpIds: ids,
      groupSlug: list.find((r) => r.groupSlug)?.groupSlug ?? null,
    });
    for (const r of list) {
      addWarning(r.id, 'Teléfono repetido con otro registro con cupos');
    }
  }

  // 2b. Teléfono de integrante nominal confirmado vs otro RSVP con cupos
  const seenMemberPhonePairs = new Set<string>();
  for (const group of groups) {
    if (!group.members || group.members.length === 0) continue;
    const slugLower = group.slug.trim().toLowerCase();
    const groupSeatRsvps = seatBearing.filter(
      (r) => r.groupSlug?.trim().toLowerCase() === slugLower,
    );
    if (groupSeatRsvps.length === 0) continue;

    for (const member of group.members) {
      if (!member.phone) continue;
      const memberPhone = normalizePhoneDigits(member.phone);
      if (memberPhone.length < 7) continue;

      const confirmedBy = findRsvpConfirmingMember(member, groupSeatRsvps);
      if (!confirmedBy) continue;
      const confirmedByPhone = normalizePhoneDigits(confirmedBy.guestPhone);

      for (const other of seatBearing) {
        if (other.id === confirmedBy.id) continue;
        const otherPhone = normalizePhoneDigits(other.guestPhone);
        if (otherPhone !== memberPhone) continue;
        // Si comparten el mismo guestPhone exacto, ya fue reportado por el chequeo 2
        if (confirmedByPhone === otherPhone) continue;

        const pairKey = [confirmedBy.id, other.id].sort().join(':');
        if (seenMemberPhonePairs.has(pairKey)) continue;
        seenMemberPhonePairs.add(pairKey);

        const sameGroup =
          (confirmedBy.groupSlug?.trim().toLowerCase() || '__general__') ===
          (other.groupSlug?.trim().toLowerCase() || '__general__');

        alerts.push({
          id: `member-phone:${pairKey}`,
          severity: 'high',
          type: sameGroup ? 'duplicate_phone' : 'cross_link',
          message: `El integrante "${member.name}" (${other.guestPhone}) ya fue confirmado por ${confirmedBy.guestName} y también registró cupos aparte como ${other.guestName}.`,
          rsvpIds: [confirmedBy.id, other.id],
          groupSlug: group.slug,
        });
        addWarning(confirmedBy.id, `Teléfono de "${member.name}" duplicado con ${other.guestName}`);
        addWarning(other.id, `Teléfono ya confirmado en el grupo de ${confirmedBy.guestName}`);
      }
    }
  }

  // 2c. Mismo teléfono con estado contradictorio (asiste con cupos y "No asiste")
  const nonAlreadyByPhone = new Map<string, PrivateRsvp[]>();
  for (const rsvp of rsvps) {
    if (rsvp.alreadyRegisteredByFamily) continue;
    const phone = normalizePhoneDigits(rsvp.guestPhone);
    if (phone.length < 7) continue;
    const list = nonAlreadyByPhone.get(phone) ?? [];
    list.push(rsvp);
    nonAlreadyByPhone.set(phone, list);
  }

  for (const [phone, list] of nonAlreadyByPhone.entries()) {
    const attendingList = list.filter(isSeatBearingAttendance);
    const declinedList = list.filter((r) => !r.attending);
    if (attendingList.length === 0 || declinedList.length === 0) continue;

    const involved = [...attendingList, ...declinedList];
    const names = involved.map((r) => r.guestName).join(' y ');
    alerts.push({
      id: `phone-status:${phone}`,
      severity: 'medium',
      type: 'duplicate_phone',
      message: `Mismo teléfono (${involved[0].guestPhone}) con asistencia contradictoria (confirmó y también marcó "No asiste"): ${names}.`,
      rsvpIds: involved.map((r) => r.id),
      groupSlug: involved.find((r) => r.groupSlug)?.groupSlug ?? null,
    });
    for (const r of involved) {
      addWarning(r.id, 'Teléfono con otro registro contradictorio (asiste / no asiste)');
    }
  }

  // 3. Cruce de nombres dentro del mismo grupo
  const byGroupSlug = new Map<string, PrivateRsvp[]>();
  for (const rsvp of seatBearing) {
    const slug = rsvp.groupSlug?.trim().toLowerCase();
    if (!slug) continue;
    const list = byGroupSlug.get(slug) ?? [];
    list.push(rsvp);
    byGroupSlug.set(slug, list);
  }

  for (const [slug, groupList] of byGroupSlug.entries()) {
    if (groupList.length <= 1) continue;
    for (let i = 0; i < groupList.length; i += 1) {
      const a = groupList[i];
      const peopleA = [a.guestName, ...parseCompanionNamesList(a.companionsNotes)];
      for (let j = i + 1; j < groupList.length; j += 1) {
        const b = groupList[j];
        const peopleB = [b.guestName, ...parseCompanionNamesList(b.companionsNotes)];
        const overlaps: string[] = [];

        for (const pa of peopleA) {
          if (peopleB.some((pb) => namesLikelyMatch(pa, pb))) {
            overlaps.push(pa);
          }
        }

        if (overlaps.length > 0) {
          alerts.push({
            id: `name-overlap:${a.id}:${b.id}`,
            severity: 'medium',
            type: 'name_overlap',
            message: `Posible cruce en grupo "${slug}" entre ${a.guestName} y ${b.guestName} (${overlaps.join(', ')}).`,
            rsvpIds: [a.id, b.id],
            groupSlug: slug,
          });
          addWarning(a.id, `Nombre cruzado con ${b.guestName}`);
          addWarning(b.id, `Nombre cruzado con ${a.guestName}`);
        }
      }
    }
  }

  // 4. Mismo nombre completo exacto entre enlace general (/) y un grupo
  const ungrouped = seatBearing.filter((r) => !r.groupSlug?.trim());
  const grouped = seatBearing.filter((r) => Boolean(r.groupSlug?.trim()));
  for (const u of ungrouped) {
    const normU = normalizePersonName(u.guestName);
    if (!normU) continue;
    for (const g of grouped) {
      const groupedPeople = [g.guestName, ...parseCompanionNamesList(g.companionsNotes)];
      if (groupedPeople.some((gp) => normalizePersonName(gp) === normU)) {
        alerts.push({
          id: `cross-name:${u.id}:${g.id}`,
          severity: 'medium',
          type: 'cross_link',
          message: `"${u.guestName}" confirmó por el enlace general y también aparece en el grupo "${g.groupSlug}" (${g.guestName}).`,
          rsvpIds: [u.id, g.id],
          groupSlug: g.groupSlug,
        });
        addWarning(u.id, `También figura en grupo ${g.groupSlug}`);
        addWarning(g.id, `También confirmó por enlace general (${u.guestName})`);
      }
    }
  }

  return {
    alerts,
    rsvpWarnings,
    overCapacityGroupSlugs,
  };
}

export interface InviteeRsvpMatch {
  status: 'confirmed' | 'confirmed_by_family' | 'declined' | 'pending';
  rsvp: PrivateRsvp | null;
  matchedVia: 'phone' | 'member' | 'companion' | null;
  confirmedByFirstName: string | null;
}

export function matchInviteeToRsvp(
  invitee: InviteeRecord,
  groups: InvitationGroup[],
  rsvps: PrivateRsvp[],
): InviteeRsvpMatch {
  const invDigits = normalizePhoneDigits(invitee.phoneNormalized || invitee.phone);

  // 1. Coincidencia directa por teléfono normalizado
  if (invDigits.length >= 7) {
    const phoneMatch = rsvps.find(
      (r) => normalizePhoneDigits(r.guestPhone) === invDigits,
    );
    if (phoneMatch) {
      if (!phoneMatch.attending) {
        return {
          status: 'declined',
          rsvp: phoneMatch,
          matchedVia: 'phone',
          confirmedByFirstName: null,
        };
      }
      if (!isSeatBearingAttendance(phoneMatch)) {
        return {
          status: 'confirmed_by_family',
          rsvp: phoneMatch,
          matchedVia: 'phone',
          confirmedByFirstName: phoneMatch.guestName.trim().split(/\s+/)[0] || null,
        };
      }
      return {
        status: 'confirmed',
        rsvp: phoneMatch,
        matchedVia: 'phone',
        confirmedByFirstName: phoneMatch.guestName.trim().split(/\s+/)[0] || null,
      };
    }
  }

  // 2 y 3. Coincidencia dentro de su grupo asignado (integrante nominal o acompañante)
  const group = invitee.groupId
    ? groups.find((g) => g.id === invitee.groupId)
    : undefined;
  if (group) {
    const slugLower = group.slug.toLowerCase();
    const groupRsvps = rsvps.filter(
      (r) => r.groupSlug?.trim().toLowerCase() === slugLower && r.attending,
    );

    const linkedMember = (group.members ?? []).find(
      (m) =>
        m.inviteeId === invitee.id ||
        namesLikelyMatch(m.name, invitee.fullName),
    );
    if (linkedMember) {
      const byMemberId = groupRsvps.find((r) =>
        (r.confirmedMemberIds ?? []).includes(linkedMember.id),
      );
      if (byMemberId) {
        const isSelf = namesLikelyMatch(byMemberId.guestName, invitee.fullName);
        const byFirst = byMemberId.guestName.trim().split(/\s+/)[0] || null;
        return {
          status: isSelf ? 'confirmed' : 'confirmed_by_family',
          rsvp: byMemberId,
          matchedVia: 'member',
          confirmedByFirstName: byFirst,
        };
      }
    }

    const byCompanion = groupRsvps.find((r) => {
      if (namesLikelyMatch(r.guestName, invitee.fullName)) return true;
      return parseCompanionNamesList(r.companionsNotes).some((comp) =>
        namesLikelyMatch(comp, invitee.fullName),
      );
    });
    if (byCompanion) {
      const isSelf = namesLikelyMatch(byCompanion.guestName, invitee.fullName);
      const byFirst = byCompanion.guestName.trim().split(/\s+/)[0] || null;
      return {
        status: isSelf ? 'confirmed' : 'confirmed_by_family',
        rsvp: byCompanion,
        matchedVia: 'companion',
        confirmedByFirstName: byFirst,
      };
    }
  }

  return {
    status: 'pending',
    rsvp: null,
    matchedVia: null,
    confirmedByFirstName: null,
  };
}

export function matchRsvpToInvitee(
  rsvp: PrivateRsvp,
  invitees: InviteeRecord[],
  groups: InvitationGroup[],
): InviteeRecord | null {
  const rsvpDigits = normalizePhoneDigits(rsvp.guestPhone);
  if (rsvpDigits.length >= 7) {
    const byPhone = invitees.find(
      (inv) => normalizePhoneDigits(inv.phoneNormalized || inv.phone) === rsvpDigits,
    );
    if (byPhone) return byPhone;
  }

  const slugLower = rsvp.groupSlug?.trim().toLowerCase();
  if (slugLower) {
    const group = groups.find((g) => g.slug.toLowerCase() === slugLower);
    if (group) {
      const byGroupName = invitees.find(
        (inv) =>
          inv.groupId === group.id && namesLikelyMatch(rsvp.guestName, inv.fullName),
      );
      if (byGroupName) return byGroupName;
    }
  }

  return null;
}

export interface UnifiedRosterRow {
  key: string;
  inviteeId: string | null;
  name: string;
  phone: string | null;
  hasPhone: boolean;
  familySide: FamilySide;
  group: InvitationGroup | null;
  inviteStatus: InviteStatus | null;
  rsvpStatus: 'confirmed' | 'confirmed_by_family' | 'declined' | 'pending';
  confirmedByFirstName: string | null;
  rsvp: PrivateRsvp | null;
  source: 'invitee' | 'group_member_no_phone' | 'new_via_link';
  isNewViaLink: boolean;
}

export interface ConfirmedPersonRow {
  key: string;
  name: string;
  role: GroupMemberRole;
  isCompanion: boolean;
  registeredByName: string;
  phone: string;
  groupName: string | null;
  familySide: FamilySide;
  isNewViaLink: boolean;
  rsvpId: string;
}

export interface FamilySideCounts {
  invitedCount: number;
  sentCount: number;
  confirmedPeopleCount: number;
  pendingCount: number;
  declinedCount: number;
}

export interface UnifiedAttendanceReport {
  rosterRows: UnifiedRosterRow[];
  confirmedPeopleRows: ConfirmedPersonRow[];
  sideSummary: Record<FamilySide, FamilySideCounts> & { newViaLinkConfirmed: number };
}

export function buildUnifiedAttendanceReport(
  invitees: InviteeRecord[],
  groups: InvitationGroup[],
  rsvps: PrivateRsvp[],
): UnifiedAttendanceReport {
  const groupById = new Map(groups.map((g) => [g.id, g]));
  const groupBySlug = new Map(groups.map((g) => [g.slug.toLowerCase(), g]));
  const rosterRows: UnifiedRosterRow[] = [];
  const matchedRsvpIds = new Set<string>();

  for (const inv of invitees) {
    const grp = inv.groupId ? groupById.get(inv.groupId) ?? null : null;
    const match = matchInviteeToRsvp(inv, groups, rsvps);
    if (match.rsvp) {
      matchedRsvpIds.add(match.rsvp.id);
    }
    const digits = normalizePhoneDigits(inv.phoneNormalized || inv.phone);
    rosterRows.push({
      key: `inv:${inv.id}`,
      inviteeId: inv.id,
      name: inv.fullName,
      phone: inv.phone || null,
      hasPhone: digits.length >= 7,
      familySide: inv.familySide,
      group: grp,
      inviteStatus: inv.inviteStatus,
      rsvpStatus: match.status,
      confirmedByFirstName: match.confirmedByFirstName,
      rsvp: match.rsvp,
      source: 'invitee',
      isNewViaLink: false,
    });
  }

  const trackedInviteeIds = new Set(invitees.map((i) => i.id));
  for (const grp of groups) {
    const slugLower = grp.slug.toLowerCase();
    const groupRsvps = rsvps.filter(
      (r) => r.groupSlug?.trim().toLowerCase() === slugLower && r.attending,
    );
    for (const m of grp.members ?? []) {
      if (m.inviteeId && trackedInviteeIds.has(m.inviteeId)) continue;
      const memberDigits = m.phone ? normalizePhoneDigits(m.phone) : '';
      const alreadyInInvitees = invitees.some(
        (inv) =>
          (memberDigits.length >= 7 &&
            normalizePhoneDigits(inv.phoneNormalized || inv.phone) === memberDigits) ||
          (inv.groupId === grp.id && namesLikelyMatch(inv.fullName, m.name)),
      );
      if (alreadyInInvitees) continue;

      const directRsvp =
        groupRsvps.find((r) => (r.confirmedMemberIds ?? []).includes(m.id)) ??
        (memberDigits.length >= 7
          ? groupRsvps.find((r) => normalizePhoneDigits(r.guestPhone) === memberDigits)
          : undefined) ??
        groupRsvps.find((r) => {
          const people = [r.guestName, ...parseCompanionNamesList(r.companionsNotes)];
          return people.some((p) => namesLikelyMatch(p, m.name));
        }) ??
        null;

      if (directRsvp) {
        matchedRsvpIds.add(directRsvp.id);
      }
      const isSelf = directRsvp
        ? (memberDigits.length >= 7 &&
            normalizePhoneDigits(directRsvp.guestPhone) === memberDigits) ||
          namesLikelyMatch(directRsvp.guestName, m.name)
        : false;

      rosterRows.push({
        key: `mem:${grp.id}:${m.id}`,
        inviteeId: null,
        name: m.name,
        phone: m.phone ?? null,
        hasPhone: memberDigits.length >= 7,
        familySide: m.familySide ?? 'unspecified',
        group: grp,
        inviteStatus: null,
        rsvpStatus: directRsvp
          ? isSelf
            ? 'confirmed'
            : 'confirmed_by_family'
          : 'pending',
        confirmedByFirstName: directRsvp
          ? directRsvp.guestName.trim().split(/\s+/)[0] || null
          : null,
        rsvp: directRsvp,
        source: 'group_member_no_phone',
        isNewViaLink: false,
      });
    }
  }

  for (const rsvp of rsvps) {
    if (matchedRsvpIds.has(rsvp.id)) continue;
    const matchedInv = matchRsvpToInvitee(rsvp, invitees, groups);
    if (matchedInv) continue;

    const grp = rsvp.groupSlug
      ? groupBySlug.get(rsvp.groupSlug.trim().toLowerCase()) ?? null
      : null;
    const rsvpDigits = normalizePhoneDigits(rsvp.guestPhone);

    rosterRows.push({
      key: `rsvp:${rsvp.id}`,
      inviteeId: null,
      name: rsvp.guestName,
      phone: rsvp.guestPhone || null,
      hasPhone: rsvpDigits.length >= 7,
      familySide: 'unspecified',
      group: grp,
      inviteStatus: null,
      rsvpStatus: !rsvp.attending
        ? 'declined'
        : isSeatBearingAttendance(rsvp)
          ? 'confirmed'
          : 'confirmed_by_family',
      confirmedByFirstName: rsvp.guestName.trim().split(/\s+/)[0] || null,
      rsvp,
      source: 'new_via_link',
      isNewViaLink: true,
    });
  }

  const confirmedPeopleRows: ConfirmedPersonRow[] = [];
  for (const rsvp of rsvps) {
    if (!isSeatBearingAttendance(rsvp)) continue;
    const totalSeats = rsvp.adultsCount + rsvp.childrenCount;
    if (totalSeats <= 0) continue;

    const matchedInv = matchRsvpToInvitee(rsvp, invitees, groups);
    const grp = rsvp.groupSlug
      ? groupBySlug.get(rsvp.groupSlug.trim().toLowerCase()) ?? null
      : null;
    const familySide: FamilySide = matchedInv?.familySide ?? 'unspecified';
    const rsvpDigits = normalizePhoneDigits(rsvp.guestPhone);
    const isNewViaLink =
      !matchedInv &&
      !(grp?.members ?? []).some(
        (m) =>
          (rsvp.confirmedMemberIds ?? []).includes(m.id) ||
          (rsvpDigits.length >= 7 &&
            m.phone &&
            normalizePhoneDigits(m.phone) === rsvpDigits) ||
          namesLikelyMatch(m.name, rsvp.guestName),
      );
    const groupName = grp?.groupName ?? (rsvp.groupSlug || null);
    const titularFirst = rsvp.guestName.trim().split(/\s+/)[0] || 'Invitado';

    const titularRole: GroupMemberRole = rsvp.adultsCount > 0 ? 'adult' : 'child';
    confirmedPeopleRows.push({
      key: `${rsvp.id}:0`,
      name: rsvp.guestName,
      role: titularRole,
      isCompanion: false,
      registeredByName: rsvp.guestName,
      phone: rsvp.guestPhone,
      groupName,
      familySide,
      isNewViaLink,
      rsvpId: rsvp.id,
    });

    let remAdults = Math.max(0, rsvp.adultsCount - (titularRole === 'adult' ? 1 : 0));
    let remChildren = Math.max(0, rsvp.childrenCount - (titularRole === 'child' ? 1 : 0));
    const extraCount = remAdults + remChildren;
    const emittedNames: string[] = [rsvp.guestName];
    let slotIdx = 1;

    const assignRole = (preferred?: GroupMemberRole): GroupMemberRole => {
      if (preferred === 'child' && remChildren > 0) {
        remChildren -= 1;
        return 'child';
      }
      if (preferred === 'adult' && remAdults > 0) {
        remAdults -= 1;
        return 'adult';
      }
      if (remAdults > 0) {
        remAdults -= 1;
        return 'adult';
      }
      remChildren = Math.max(0, remChildren - 1);
      return 'child';
    };

    if (grp && (rsvp.confirmedMemberIds ?? []).length > 0) {
      for (const mid of rsvp.confirmedMemberIds ?? []) {
        if (slotIdx > extraCount) break;
        const member = (grp.members ?? []).find((m) => m.id === mid);
        if (!member) continue;
        if (emittedNames.some((n) => namesLikelyMatch(n, member.name))) continue;
        emittedNames.push(member.name);
        confirmedPeopleRows.push({
          key: `${rsvp.id}:${slotIdx}`,
          name: member.name,
          role: assignRole(member.role),
          isCompanion: true,
          registeredByName: rsvp.guestName,
          phone: member.phone || rsvp.guestPhone,
          groupName,
          familySide: member.familySide ?? familySide,
          isNewViaLink: false,
          rsvpId: rsvp.id,
        });
        slotIdx += 1;
      }
    }

    for (const compName of parseCompanionNamesList(rsvp.companionsNotes)) {
      if (slotIdx > extraCount) break;
      if (emittedNames.some((n) => namesLikelyMatch(n, compName))) continue;
      emittedNames.push(compName);
      confirmedPeopleRows.push({
        key: `${rsvp.id}:${slotIdx}`,
        name: compName,
        role: assignRole('adult'),
        isCompanion: true,
        registeredByName: rsvp.guestName,
        phone: rsvp.guestPhone,
        groupName,
        familySide,
        isNewViaLink,
        rsvpId: rsvp.id,
      });
      slotIdx += 1;
    }

    while (remAdults > 0) {
      confirmedPeopleRows.push({
        key: `${rsvp.id}:${slotIdx}`,
        name: `Acompañante de ${titularFirst}`,
        role: 'adult',
        isCompanion: true,
        registeredByName: rsvp.guestName,
        phone: rsvp.guestPhone,
        groupName,
        familySide,
        isNewViaLink,
        rsvpId: rsvp.id,
      });
      remAdults -= 1;
      slotIdx += 1;
    }

    while (remChildren > 0) {
      confirmedPeopleRows.push({
        key: `${rsvp.id}:${slotIdx}`,
        name: `Niño/a de ${titularFirst}`,
        role: 'child',
        isCompanion: true,
        registeredByName: rsvp.guestName,
        phone: rsvp.guestPhone,
        groupName,
        familySide,
        isNewViaLink,
        rsvpId: rsvp.id,
      });
      remChildren -= 1;
      slotIdx += 1;
    }
  }

  const emptySide = (): FamilySideCounts => ({
    invitedCount: 0,
    sentCount: 0,
    confirmedPeopleCount: 0,
    pendingCount: 0,
    declinedCount: 0,
  });

  const sideSummary: Record<FamilySide, FamilySideCounts> & { newViaLinkConfirmed: number } = {
    dad: emptySide(),
    mom: emptySide(),
    both: emptySide(),
    unspecified: emptySide(),
    newViaLinkConfirmed: 0,
  };

  for (const row of rosterRows) {
    if (row.source === 'new_via_link') continue;
    const bucket = sideSummary[row.familySide];
    bucket.invitedCount += 1;
    if (row.inviteStatus === 'sent') bucket.sentCount += 1;
    if (row.rsvpStatus === 'pending') bucket.pendingCount += 1;
    if (row.rsvpStatus === 'declined') bucket.declinedCount += 1;
  }

  for (const person of confirmedPeopleRows) {
    sideSummary[person.familySide].confirmedPeopleCount += 1;
    if (person.isNewViaLink) {
      sideSummary.newViaLinkConfirmed += 1;
    }
  }

  return {
    rosterRows,
    confirmedPeopleRows,
    sideSummary,
  };
}
