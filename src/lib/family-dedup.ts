import type {
  FamilyConflictCode,
  FamilySide,
  GroupMemberRole,
  InvitationGroup,
  InviteeRecord,
  InviteStatus,
  PrivateRsvp,
  PublicGroupConfirmedEntry,
} from './types';

const NAME_CONNECTORS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y']);
const FAMILY_ALREADY_COUNTED_NOTE = 'cupo ya contado por un familiar del grupo';

export interface ClientNameOverlapResult {
  matchedSelf: { entryFirstName: string } | null;
  matchedCompanions: Array<{ name: string; entryFirstName: string }>;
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

export function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('57') && digits.length === 12) {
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

export interface InviteeDuplicateAlert {
  id: string;
  inviteeIdA: string;
  inviteeIdB: string | null;
  rsvpId: string | null;
  reason: 'same_phone' | 'similar_name' | 'already_rsvped';
  severity: 'high' | 'medium';
  message: string;
}

export function detectInviteeDuplicates(
  invitees: InviteeRecord[],
  rsvps: PrivateRsvp[],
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
      const similarName = namesLikelyMatch(a.fullName, b.fullName);

      if (!samePhone && !similarName) continue;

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
          severity: 'high',
          message: `Mismo teléfono (${a.phone}) para "${a.fullName}" y "${b.fullName}"${sideNote}.`,
        });
      } else {
        alerts.push({
          id: `inv-name:${pairKey}`,
          inviteeIdA: a.id,
          inviteeIdB: b.id,
          rsvpId: null,
          reason: 'similar_name',
          severity: 'medium',
          message: `Posible invitado repetido por nombre similar: "${a.fullName}" y "${b.fullName}"${sideNote}.`,
        });
      }
    }

    // Cruce contra RSVPs ya registrados
    for (const r of rsvps) {
      if (a.dismissedDuplicateOf === r.id) continue;
      const phoneR = normalizePhoneDigits(r.guestPhone);
      const samePhone = phoneA.length >= 7 && phoneA === phoneR;
      const sameName = normalizePersonName(a.fullName) === normalizePersonName(r.guestName);
      if (samePhone || sameName) {
        alerts.push({
          id: `inv-rsvp:${a.id}:${r.id}`,
          inviteeIdA: a.id,
          inviteeIdB: null,
          rsvpId: r.id,
          reason: 'already_rsvped',
          severity: 'medium',
          message: `"${a.fullName}" ya tiene confirmación registrada (${r.guestName}).`,
        });
        break;
      }
    }
  }

  return alerts;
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
  } = params;

  if (!attending || alreadyRegisteredByFamily || !group) {
    return null;
  }

  const seatBearingRsvps = existingGroupRsvps.filter(isSeatBearingAttendance);
  const requestedSeats = Math.max(0, adultsCount) + Math.max(0, childrenCount);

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

    if (confirmDistinctGuests) {
      return null;
    }

    const normalizedPhone = normalizePhoneDigits(guestPhone);
    if (normalizedPhone.length >= 7) {
      const samePhoneRsvp = seatBearingRsvps.find(
        (r) => normalizePhoneDigits(r.guestPhone) === normalizedPhone,
      );
      if (samePhoneRsvp) {
        const firstName = group.showGroupAttendees
          ? samePhoneRsvp.guestName.trim().split(/\s+/)[0] || 'otro invitado'
          : null;
        return {
          code: 'DUPLICATE_PHONE',
          message: firstName
            ? `Ese número de WhatsApp ya registró asistencia en este grupo (${firstName}). Si deseas actualizar algo o ya te anotaron, selecciona "Ya me anotó un familiar / acompañante".`
            : 'Ese número de WhatsApp ya registró asistencia anteriormente en este enlace.',
          details: firstName ? { matchedByFirstName: firstName } : {},
        };
      }
    }

    if (!group.showGroupAttendees) {
      return null;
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

    if (confirmDistinctGuests) {
      return null;
    }

    // 3. Teléfono duplicado dentro del mismo grupo (Capa B)
    const normalizedPhone = normalizePhoneDigits(guestPhone);
    if (normalizedPhone.length >= 7) {
      const samePhoneRsvp = seatBearingRsvps.find(
        (r) => normalizePhoneDigits(r.guestPhone) === normalizedPhone,
      );
      if (samePhoneRsvp) {
        const firstName = samePhoneRsvp.guestName.trim().split(/\s+/)[0] || 'un familiar';
        return {
          code: 'DUPLICATE_PHONE',
          message: `Ese número de WhatsApp ya tiene cupos confirmados en este grupo (registro de ${firstName}). Si ya te anotaron, cambia a "Ya me anotó un familiar" para no duplicar cupos.`,
          details: {
            matchedByFirstName: firstName,
          },
        };
      }
    }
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
      const alreadyInInvitees = invitees.some(
        (inv) => inv.groupId === grp.id && namesLikelyMatch(inv.fullName, m.name),
      );
      if (alreadyInInvitees) continue;

      const directRsvp =
        groupRsvps.find((r) => (r.confirmedMemberIds ?? []).includes(m.id)) ??
        groupRsvps.find((r) => {
          const people = [r.guestName, ...parseCompanionNamesList(r.companionsNotes)];
          return people.some((p) => namesLikelyMatch(p, m.name));
        }) ??
        null;

      if (directRsvp) {
        matchedRsvpIds.add(directRsvp.id);
      }
      const isSelf = directRsvp ? namesLikelyMatch(directRsvp.guestName, m.name) : false;
      const memberDigits = m.phone ? normalizePhoneDigits(m.phone) : '';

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
    const isNewViaLink =
      !matchedInv &&
      !(grp?.members ?? []).some(
        (m) =>
          (rsvp.confirmedMemberIds ?? []).includes(m.id) ||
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
