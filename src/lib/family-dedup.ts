import type {
  FamilyConflictCode,
  InvitationGroup,
  InviteeRecord,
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
