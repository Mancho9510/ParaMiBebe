'use client';

import { useMemo, useState } from 'react';
import {
  detectInviteeDuplicates,
  matchInviteeToRsvp,
  namesLikelyMatch,
  normalizePhoneDigits,
  type InviteeRsvpMatch,
} from '@/lib/family-dedup';
import { buildWhatsappUrl } from '@/lib/format';
import {
  buildCardDownloadUrl,
  buildPersonalizedInvitationMessage,
  buildReminderWhatsappMessage,
  copyCardImageAndOpenWhatsapp,
} from '@/lib/message-dispatcher';
import type {
  FamilySide,
  InvitationGroup,
  InviteeRecord,
  InviteStatus,
} from '@/lib/types';
import { formatQuickAddPhone, type AdminInviteesTabProps } from './constants';

export function useAdminInviteesState({
  invitees,
  groups,
  superGroups = [],
  rsvps,
  settings,
  origin,
  onRefresh,
  onInviteeAdded,
  onNotice,
  onError,
}: AdminInviteesTabProps) {
  const [sideFilter, setSideFilter] = useState<'all' | FamilySide>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | InviteStatus>('all');
  const [rsvpFilter, setRsvpFilter] = useState<
    'all' | 'confirmed' | 'pending' | 'sent_pending'
  >('all');
  const [superGroupFilter, setSuperGroupFilter] = useState<string>('all');
  const [showOnlyDuplicates, setShowOnlyDuplicates] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Selección múltiple para armar o mover a grupos
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showGroupBuilder, setShowGroupBuilder] = useState(false);
  const [builderGroupName, setBuilderGroupName] = useState('');
  const [builderIsOpen, setBuilderIsOpen] = useState(false);
  const [builderShowAttendees, setBuilderShowAttendees] = useState(true);
  const [builderShowPools, setBuilderShowPools] = useState(false);
  const [builderMessage, setBuilderMessage] = useState('');
  const [creatingBuilderGroup, setCreatingBuilderGroup] = useState(false);
  const [moveTargetGroupId, setMoveTargetGroupId] = useState('');
  const [movingSelected, setMovingSelected] = useState(false);

  // Carga rápida individual
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [familySide, setFamilySide] = useState<FamilySide>('dad');
  const [groupId, setGroupId] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [savingOne, setSavingOne] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [pendingDuplicateConfirm, setPendingDuplicateConfirm] = useState<InviteeRecord | null>(
    null,
  );

  // Pegado masivo
  const [showBulkBox, setShowBulkBox] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkSide, setBulkSide] = useState<FamilySide>('dad');
  const [bulkGroupId, setBulkGroupId] = useState<string>('');
  const [skipDuplicatePhones, setSkipDuplicatePhones] = useState(true);
  const [savingBulk, setSavingBulk] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Modo Prueba antes de enviar por lotes
  const [testPhone, setTestPhone] = useState(settings.whatsappContact || '573503443140');
  const [testSampleId, setTestSampleId] = useState<string>('');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [pendingWhatsapp, setPendingWhatsapp] = useState<{
    inviteeId: string;
    inviteeName: string;
    phone: string;
    waUrl: string;
    copiedToClipboard: boolean;
    downloadedFallback: boolean;
    markStatus: InviteStatus;
  } | null>(null);

  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);

  const rsvpMatchMap = useMemo(() => {
    const map = new Map<string, InviteeRsvpMatch>();
    for (const inv of invitees) {
      map.set(inv.id, matchInviteeToRsvp(inv, groups, rsvps));
    }
    return map;
  }, [invitees, groups, rsvps]);

  const duplicates = useMemo(
    () => detectInviteeDuplicates(invitees, rsvps),
    [invitees, rsvps],
  );

  const duplicateBasisByInviteeId = useMemo(() => {
    const rank: Record<'phone_and_name' | 'phone' | 'name', number> = {
      phone_and_name: 0,
      phone: 1,
      name: 2,
    };
    const map = new Map<string, 'phone_and_name' | 'phone' | 'name'>();
    const record = (id: string | null, basis: 'phone_and_name' | 'phone' | 'name') => {
      if (!id) return;
      const existing = map.get(id);
      if (!existing || rank[basis] < rank[existing]) {
        map.set(id, basis);
      }
    };
    for (const dup of duplicates) {
      record(dup.inviteeIdA, dup.matchBasis);
      record(dup.inviteeIdB, dup.matchBasis);
    }
    return map;
  }, [duplicates]);

  const existingPhoneMatch = useMemo(() => {
    const normalized = normalizePhoneDigits(formatQuickAddPhone(phone).digits);
    if (normalized.length < 7) return null;
    return (
      invitees.find(
        (inv) => normalizePhoneDigits(inv.phoneNormalized || inv.phone) === normalized,
      ) ?? null
    );
  }, [phone, invitees]);

  const bulkDuplicateStats = useMemo(() => {
    const lines = bulkText.split(/\r?\n/);
    const existingPhones = new Set(
      invitees
        .map((inv) => normalizePhoneDigits(inv.phoneNormalized || inv.phone))
        .filter((d) => d.length >= 7),
    );
    const seenInBatch = new Set<string>();
    const keptLines: string[] = [];
    let existingCount = 0;
    let inBatchDupCount = 0;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const phoneMatch = line.match(/\+?\d[\d\s\-().]{6,}\d/);
      const normDigits = phoneMatch
        ? normalizePhoneDigits(formatQuickAddPhone(phoneMatch[0]).digits)
        : '';
      if (normDigits.length >= 7) {
        if (existingPhones.has(normDigits)) {
          existingCount += 1;
          continue;
        }
        if (seenInBatch.has(normDigits)) {
          inBatchDupCount += 1;
          continue;
        }
        seenInBatch.add(normDigits);
      }
      keptLines.push(rawLine);
    }

    return {
      existingCount,
      inBatchDupCount,
      totalSkipped: existingCount + inBatchDupCount,
      filteredRawText: keptLines.join('\n'),
    };
  }, [bulkText, invitees]);

  const filteredInvitees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invitees.filter((inv) => {
      if (showOnlyDuplicates && !duplicateBasisByInviteeId.has(inv.id)) return false;
      if (sideFilter !== 'all' && inv.familySide !== sideFilter) return false;
      if (statusFilter !== 'all' && inv.inviteStatus !== statusFilter) return false;
      if (superGroupFilter !== 'all') {
        const grp = inv.groupId ? groupMap.get(inv.groupId) : undefined;
        if (superGroupFilter === 'none') {
          if (grp?.superGroupId) return false;
        } else if (grp?.superGroupId !== superGroupFilter) {
          return false;
        }
      }
      if (rsvpFilter !== 'all') {
        const match = rsvpMatchMap.get(inv.id);
        const isConfirmed =
          match?.status === 'confirmed' || match?.status === 'confirmed_by_family';
        if (rsvpFilter === 'confirmed' && !isConfirmed) return false;
        if (rsvpFilter === 'pending' && match?.status !== 'pending') return false;
        if (
          rsvpFilter === 'sent_pending' &&
          !(inv.inviteStatus === 'sent' && match?.status === 'pending')
        ) {
          return false;
        }
      }
      if (q) {
        const gName = inv.groupId ? groupMap.get(inv.groupId)?.groupName ?? '' : '';
        const matches =
          inv.fullName.toLowerCase().includes(q) ||
          inv.phone.toLowerCase().includes(q) ||
          gName.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [
    invitees,
    showOnlyDuplicates,
    duplicateBasisByInviteeId,
    sideFilter,
    statusFilter,
    superGroupFilter,
    rsvpFilter,
    rsvpMatchMap,
    searchQuery,
    groupMap,
  ]);

  const stats = useMemo(() => {
    const total = invitees.length;
    const sent = invitees.filter((i) => i.inviteStatus === 'sent').length;
    const tested = invitees.filter((i) => i.inviteStatus === 'tested').length;
    const draft = total - sent - tested;
    return { total, sent, tested, draft };
  }, [invitees]);

  const sampleInvitee = useMemo(
    () => invitees.find((i) => i.id === testSampleId) ?? invitees[0] ?? null,
    [invitees, testSampleId],
  );

  const resolveInviteLink = (invGroup: InvitationGroup | undefined | null) => {
    const baseOrigin =
      origin || (typeof window !== 'undefined' ? window.location.origin : '');
    if (!baseOrigin) return '';
    return invGroup
      ? `${baseOrigin}/invitacion/${encodeURIComponent(invGroup.slug)}`
      : baseOrigin;
  };

  const buildDirectWhatsappHref = (
    inv: InviteeRecord,
    invGroup: InvitationGroup | undefined | null,
    overridePhone?: string,
  ) => {
    const inviteUrl = resolveInviteLink(invGroup);
    const message = buildPersonalizedInvitationMessage({
      inviteeName: inv.fullName,
      group: invGroup,
      settings,
      inviteUrl,
    });
    return buildWhatsappUrl(overridePhone || inv.phone, message);
  };

  const buildReminderWhatsappHref = (
    inv: InviteeRecord,
    invGroup: InvitationGroup | undefined | null,
  ) => {
    const inviteUrl = resolveInviteLink(invGroup);
    const message = buildReminderWhatsappMessage({
      inviteeName: inv.fullName,
      group: invGroup,
      settings,
      inviteUrl,
    });
    return buildWhatsappUrl(inv.phone, message);
  };

  const groupMembersWithoutPhone = useMemo(() => {
    const trackedIds = new Set(invitees.map((i) => i.id));
    const list: Array<{ id: string; name: string; groupName: string }> = [];
    for (const grp of groups) {
      for (const m of grp.members ?? []) {
        if (m.inviteeId && trackedIds.has(m.inviteeId)) continue;
        const mDigits = m.phone ? normalizePhoneDigits(m.phone) : '';
        if (mDigits.length >= 7) continue;
        const alreadyInGroupList = invitees.some(
          (i) => i.groupId === grp.id && namesLikelyMatch(i.fullName, m.name),
        );
        if (alreadyInGroupList) continue;
        list.push({ id: `${grp.id}:${m.id}`, name: m.name, groupName: grp.groupName });
      }
    }
    return list;
  }, [groups, invitees]);

  const submitSingleInvitee = async (forceAllowDuplicate = false) => {
    if (savingOne) return;
    setFormError(null);
    setFormSuccess(null);

    const cleanName = fullName.trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2 || cleanName.length > 100) {
      const msg = 'Escribe el nombre completo del invitado (entre 2 y 100 caracteres).';
      setFormError(msg);
      onError(msg);
      return;
    }

    const { normalized: formattedPhone, digits } = formatQuickAddPhone(phone);
    if (digits.length < 7 || digits.length > 15) {
      const msg = 'Ingresa un teléfono válido con indicativo o celular de 10 dígitos (ej: 3001234567 o +573001234567).';
      setFormError(msg);
      onError(msg);
      return;
    }

    if (existingPhoneMatch && !forceAllowDuplicate) {
      setPendingDuplicateConfirm(existingPhoneMatch);
      return;
    }

    setPendingDuplicateConfirm(null);
    setSavingOne(true);
    try {
      const res = await fetch('/api/admin/invitees', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: cleanName,
          phone: formattedPhone,
          familySide,
          groupId: groupId || null,
          notes: notes.trim() || null,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        invitee?: InviteeRecord;
      };
      if (!res.ok) {
        const msg =
          res.status === 401
            ? 'Tu sesión expiró. Vuelve a iniciar sesión en el Panel de Papás.'
            : json.error || `No se pudo agregar el invitado (HTTP ${res.status}).`;
        setFormError(msg);
        onError(msg);
        if (res.status === 401) {
          await onRefresh();
        }
        return;
      }
      setFullName('');
      setPhone('');
      setNotes('');
      setPendingDuplicateConfirm(null);
      const createdName = json.invitee?.fullName || cleanName;
      setFormSuccess(`"${createdName}" agregado a la lista unificada.`);
      if (json.invitee) {
        onInviteeAdded?.(json.invitee);
      }
      onNotice(`"${createdName}" agregado a la lista unificada.`);
      await onRefresh();
    } catch {
      const msg = 'Error de conexión al agregar invitado.';
      setFormError(msg);
      onError(msg);
    } finally {
      setSavingOne(false);
    }
  };

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitSingleInvitee(false);
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingBulk) return;
    setBulkError(null);

    const effectiveRawText = skipDuplicatePhones
      ? bulkDuplicateStats.filteredRawText
      : bulkText;
    const skippedDuplicatesCount = skipDuplicatePhones
      ? bulkDuplicateStats.totalSkipped
      : 0;

    if (!effectiveRawText.trim()) {
      const msg =
        skippedDuplicatesCount > 0
          ? `Todas las líneas (${skippedDuplicatesCount}) tenían teléfonos ya registrados o repetidos en este lote.`
          : 'Pega al menos una línea con nombre y teléfono para importar.';
      setBulkError(msg);
      return;
    }

    setSavingBulk(true);
    try {
      const res = await fetch('/api/admin/invitees', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'bulk',
          rawText: effectiveRawText,
          defaultFamilySide: bulkSide,
          defaultGroupId: bulkGroupId || null,
          defaultCountryCode: '57',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        created?: InviteeRecord[];
        skippedCount?: number;
      };
      if (!res.ok) {
        const msg =
          res.status === 401
            ? 'Tu sesión expiró. Vuelve a iniciar sesión en el Panel de Papás.'
            : json.error || `No se pudo importar la lista (HTTP ${res.status}).`;
        setBulkError(msg);
        onError(msg);
        if (res.status === 401) {
          await onRefresh();
        }
        return;
      }
      const count = json.created?.length ?? 0;
      const skippedFormat = json.skippedCount ?? 0;
      setBulkText('');
      setShowBulkBox(false);
      const skipNotes: string[] = [];
      if (skippedDuplicatesCount > 0) {
        skipNotes.push(`${skippedDuplicatesCount} teléfono(s) repetido(s) omitido(s)`);
      }
      if (skippedFormat > 0) {
        skipNotes.push(`${skippedFormat} línea(s) omitida(s) por formato`);
      }
      onNotice(
        `Importados ${count} invitado(s)${skipNotes.length > 0 ? ` (${skipNotes.join(' · ')})` : ''}.`,
      );
      await onRefresh();
    } catch {
      const msg = 'Error de conexión al importar la lista.';
      setBulkError(msg);
      onError(msg);
    } finally {
      setSavingBulk(false);
    }
  };

  const handlePatchInvitee = async (
    id: string,
    patch: Partial<{
      familySide: FamilySide;
      groupId: string | null;
      inviteStatus: InviteStatus;
      dismissedDuplicateOf: string | null;
    }>,
  ) => {
    try {
      const res = await fetch(`/api/admin/invitees/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onError(json.error || 'No se pudo actualizar el invitado.');
        return;
      }
      await onRefresh();
    } catch {
      onError('Error al actualizar invitado.');
    }
  };

  const handleDeleteInvitee = async (id: string, name: string) => {
    if (!window.confirm(`¿Eliminar a "${name}" de la lista de envíos?`)) return;
    try {
      const res = await fetch(`/api/admin/invitees/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        onError('No se pudo eliminar el invitado.');
        return;
      }
      onNotice(`"${name}" eliminado de la lista.`);
      await onRefresh();
    } catch {
      onError('Error al eliminar invitado.');
    }
  };

  const handleDispatchSingle = async (
    inv: InviteeRecord,
    options?: { overridePhone?: string; markStatus?: InviteStatus },
  ) => {
    const invGroup = inv.groupId ? groupMap.get(inv.groupId) ?? null : null;
    const inviteUrl = resolveInviteLink(invGroup);
    const cardUrl = buildCardDownloadUrl({
      origin: origin || window.location.origin,
      groupSlug: invGroup?.slug ?? null,
      guestName: inv.fullName,
      version: settings.updatedAt,
    });
    const message = buildPersonalizedInvitationMessage({
      inviteeName: inv.fullName,
      group: invGroup,
      settings,
      inviteUrl,
    });

    setSendingId(inv.id);
    try {
      const result = await copyCardImageAndOpenWhatsapp({
        cardUrl,
        phone: options?.overridePhone || inv.phone,
        message,
        fileName: `invitacion-${inv.fullName.toLowerCase().replace(/\s+/g, '-')}.png`,
      });
      const markStatus = options?.markStatus ?? 'sent';

      if (result.openedWhatsapp) {
        setPendingWhatsapp(null);
        await handlePatchInvitee(inv.id, { inviteStatus: markStatus });
        if (result.copiedToClipboard) {
          onNotice(
            `Tarjeta de ${inv.fullName} copiada al portapapeles y WhatsApp abierto. Solo presiona Ctrl+V en el chat para adjuntar la imagen.`,
          );
        } else if (result.downloadedFallback) {
          onNotice(
            `Tarjeta de ${inv.fullName} descargada como PNG y WhatsApp abierto. Adjúntala en el chat.`,
          );
        } else {
          onNotice(`WhatsApp abierto para ${inv.fullName}.`);
        }
      } else {
        setPendingWhatsapp({
          inviteeId: inv.id,
          inviteeName: inv.fullName,
          phone: options?.overridePhone || inv.phone,
          waUrl: result.waUrl,
          copiedToClipboard: result.copiedToClipboard,
          downloadedFallback: result.downloadedFallback,
          markStatus,
        });
        onNotice(
          result.copiedToClipboard
            ? `Tarjeta de ${inv.fullName} copiada al portapapeles. Haz clic en el botón verde "Abrir WhatsApp" de arriba para abrir su chat (el navegador bloqueó la ventana automática).`
            : `Tarjeta de ${inv.fullName} lista. Haz clic en el botón verde "Abrir WhatsApp" de arriba para abrir su chat.`,
        );
      }
    } finally {
      setSendingId(null);
    }
  };

  const handleOpenNextPendingInBatch = async () => {
    const nextPending = filteredInvitees.find((i) => i.inviteStatus !== 'sent');
    if (!nextPending) {
      onNotice('Todos los invitados filtrados ya aparecen como enviados.');
      return;
    }
    setBatchRunning(true);
    try {
      await handleDispatchSingle(nextPending, { markStatus: 'sent' });
    } finally {
      setBatchRunning(false);
    }
  };

  const toggleSelectInvitee = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectAllVisible = () => {
    const visibleIds = filteredInvitees.map((i) => i.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleCreateGroupFromSelected = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingBuilderGroup || selectedIds.length === 0) return;
    const cleanName = builderGroupName.trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2) {
      onError('Escribe un nombre para el grupo (mínimo 2 caracteres).');
      return;
    }
    const cleanSlug = cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (cleanSlug.length < 2) {
      onError('El nombre debe tener letras o números válidos para crear el enlace.');
      return;
    }

    const finalMessage =
      builderMessage.trim() ||
      `Con mucha ilusión queremos celebrar junto a ${cleanName} la llegada de ${settings.babyName}.`;

    setCreatingBuilderGroup(true);
    try {
      const res = await fetch('/api/admin/groups', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: cleanSlug,
          groupName: cleanName,
          customMessage: finalMessage,
          reservedSeats: builderIsOpen ? 2 : Math.max(1, selectedIds.length),
          isOpenGroup: builderIsOpen,
          maxSeatsPerRsvp: 2,
          showGroupAttendees: builderShowAttendees,
          showGroupGiftActivity: builderShowPools,
          inviteeIds: selectedIds,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        onError(json.error || 'No se pudo armar el grupo.');
        return;
      }
      const count = selectedIds.length;
      setSelectedIds([]);
      setShowGroupBuilder(false);
      setBuilderGroupName('');
      setBuilderMessage('');
      onNotice(`Grupo "${cleanName}" creado con ${count} integrante(s) sincronizado(s).`);
      await onRefresh();
    } catch {
      onError('Error de conexión al crear el grupo.');
    } finally {
      setCreatingBuilderGroup(false);
    }
  };

  const handleMoveSelectedToGroup = async () => {
    if (movingSelected || selectedIds.length === 0) return;
    setMovingSelected(true);
    try {
      const targetGroup = moveTargetGroupId || null;
      const results = await Promise.all(
        selectedIds.map((id) =>
          fetch(`/api/admin/invitees/${id}`, {
            method: 'PATCH',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ groupId: targetGroup }),
          }),
        ),
      );
      const failed = results.filter((r) => !r.ok).length;
      if (failed > 0) {
        onError(`No se pudieron mover ${failed} invitado(s).`);
      } else {
        const gLabel = targetGroup
          ? groupMap.get(targetGroup)?.groupName || 'el grupo'
          : 'Enlace general (/)';
        onNotice(`${selectedIds.length} invitado(s) asignado(s) a ${gLabel}.`);
        setSelectedIds([]);
      }
      await onRefresh();
    } catch {
      onError('Error al mover los invitados seleccionados.');
    } finally {
      setMovingSelected(false);
    }
  };

  const testGroup = sampleInvitee?.groupId ? groupMap.get(sampleInvitee.groupId) ?? null : null;
  const testCardPreviewUrl = origin
    ? buildCardDownloadUrl({
        origin,
        groupSlug: testGroup?.slug ?? null,
        guestName: sampleInvitee?.fullName || 'Invitado de Prueba',
        version: settings.updatedAt,
      })
    : '';


  return {
    invitees,
    groups,
    superGroups,
    rsvps,
    settings,
    origin,
    onRefresh,
    onInviteeAdded,
    onNotice,
    onError,
    sideFilter,
    setSideFilter,
    statusFilter,
    setStatusFilter,
    rsvpFilter,
    setRsvpFilter,
    superGroupFilter,
    setSuperGroupFilter,
    showOnlyDuplicates,
    setShowOnlyDuplicates,
    searchQuery,
    setSearchQuery,
    selectedIds,
    setSelectedIds,
    showGroupBuilder,
    setShowGroupBuilder,
    builderGroupName,
    setBuilderGroupName,
    builderIsOpen,
    setBuilderIsOpen,
    builderShowAttendees,
    setBuilderShowAttendees,
    builderShowPools,
    setBuilderShowPools,
    builderMessage,
    setBuilderMessage,
    creatingBuilderGroup,
    setCreatingBuilderGroup,
    moveTargetGroupId,
    setMoveTargetGroupId,
    movingSelected,
    setMovingSelected,
    fullName,
    setFullName,
    phone,
    setPhone,
    familySide,
    setFamilySide,
    groupId,
    setGroupId,
    notes,
    setNotes,
    savingOne,
    setSavingOne,
    formError,
    setFormError,
    formSuccess,
    setFormSuccess,
    pendingDuplicateConfirm,
    setPendingDuplicateConfirm,
    showBulkBox,
    setShowBulkBox,
    bulkText,
    setBulkText,
    bulkSide,
    setBulkSide,
    bulkGroupId,
    setBulkGroupId,
    skipDuplicatePhones,
    setSkipDuplicatePhones,
    savingBulk,
    setSavingBulk,
    bulkError,
    setBulkError,
    testPhone,
    setTestPhone,
    testSampleId,
    setTestSampleId,
    sendingId,
    setSendingId,
    batchRunning,
    setBatchRunning,
    pendingWhatsapp,
    setPendingWhatsapp,
    groupMap,
    rsvpMatchMap,
    duplicates,
    duplicateBasisByInviteeId,
    existingPhoneMatch,
    bulkDuplicateStats,
    filteredInvitees,
    stats,
    sampleInvitee,
    resolveInviteLink,
    buildDirectWhatsappHref,
    buildReminderWhatsappHref,
    groupMembersWithoutPhone,
    submitSingleInvitee,
    handleAddSingle,
    handleBulkImport,
    handlePatchInvitee,
    handleDeleteInvitee,
    handleDispatchSingle,
    handleOpenNextPendingInBatch,
    toggleSelectInvitee,
    handleSelectAllVisible,
    handleCreateGroupFromSelected,
    handleMoveSelectedToGroup,
    testGroup,
    testCardPreviewUrl,
  };
}

export type AdminInviteesContextValue = ReturnType<typeof useAdminInviteesState>;
