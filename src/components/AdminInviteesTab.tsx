'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  Eye,
  FlaskConical,
  FolderPlus,
  MessageCircle,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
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
  EventSettings,
  FamilySide,
  InvitationGroup,
  InviteeRecord,
  InviteStatus,
  PrivateRsvp,
  SuperGroup,
} from '@/lib/types';
import { CloudSelect } from './CloudSelect';
import { getInviteeInitials } from './GroupInviteePicker';

interface AdminInviteesTabProps {
  invitees: InviteeRecord[];
  groups: InvitationGroup[];
  superGroups?: SuperGroup[];
  rsvps: PrivateRsvp[];
  settings: EventSettings;
  origin: string;
  onRefresh: () => Promise<void>;
  onInviteeAdded?: (invitee: InviteeRecord) => void;
  onNotice: (text: string) => void;
  onError: (text: string) => void;
}

const SIDE_LABELS: Record<FamilySide, string> = {
  dad: 'Papá',
  mom: 'Mamá',
  both: 'Ambos',
  unspecified: 'Sin asignar',
};

const SIDE_AVATAR_CLASSES: Record<FamilySide, string> = {
  dad: 'bg-sky-100 text-[#2e6b9c] border-sky-200',
  mom: 'bg-rose-100 text-[#a53f6a] border-rose-200',
  both: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  unspecified: 'bg-amber-50 text-[#8a5d22] border-amber-200',
};

const MATCH_BASIS_BADGE: Record<
  'phone_and_name' | 'phone' | 'name',
  { label: string; badgeClass: string }
> = {
  phone_and_name: {
    label: 'Teléfono + Nombre',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
  },
  phone: {
    label: 'Mismo teléfono',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
  },
  name: {
    label: 'Nombre completo similar',
    badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  },
};

const STATUS_LABELS: Record<InviteStatus, { label: string; badgeClass: string }> = {
  draft: {
    label: 'Pendiente',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  tested: {
    label: 'Probado',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  sent: {
    label: 'Enviado',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

function formatQuickAddPhone(raw: string): { normalized: string; digits: string } {
  const trimmed = raw.trim();
  const hadPlus = trimmed.includes('+');
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return { normalized: '', digits: '' };
  if (!hadPlus && digits.startsWith('00') && digits.length >= 9) {
    digits = digits.slice(2);
    return { normalized: `+${digits}`, digits };
  }
  if (digits.startsWith('5757') && digits.length === 14) {
    digits = digits.slice(2);
  }
  if (digits.length === 10 && digits.startsWith('3')) {
    return { normalized: `+57${digits}`, digits: `57${digits}` };
  }
  if (hadPlus || (digits.startsWith('57') && digits.length === 12)) {
    return { normalized: `+${digits}`, digits };
  }
  return { normalized: digits, digits };
}

export const AdminInviteesTab: React.FC<AdminInviteesTabProps> = ({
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
}) => {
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

  return (
    <div className="space-y-6">
      {pendingWhatsapp && (
        <div
          role="region"
          aria-label="Abrir WhatsApp con tarjeta lista"
          className="sticky top-3 z-40 watercolor-card p-4 sm:p-5 border-2 border-emerald-400 bg-emerald-50/95 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <p className="font-storybook text-lg sm:text-xl font-bold text-emerald-950 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>
                {pendingWhatsapp.copiedToClipboard
                  ? `Tarjeta de ${pendingWhatsapp.inviteeName} copiada al portapapeles`
                  : pendingWhatsapp.downloadedFallback
                    ? `Tarjeta de ${pendingWhatsapp.inviteeName} descargada como PNG`
                    : `Mensaje listo para ${pendingWhatsapp.inviteeName}`}
              </span>
            </p>
            <p className="text-xs text-emerald-900">
              Tu navegador bloqueó abrir la pestaña automáticamente tras copiar la imagen. Pulsa el botón verde para abrir su chat (solo pega con{' '}
              <kbd className="px-1 bg-white rounded border border-emerald-200">Ctrl+V</kbd> y envía).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={pendingWhatsapp.waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                const current = pendingWhatsapp;
                setPendingWhatsapp(null);
                void handlePatchInvitee(current.inviteeId, {
                  inviteStatus: current.markStatus,
                });
                onNotice(`WhatsApp abierto para ${current.inviteeName}. Pega con Ctrl+V la tarjeta.`);
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Abrir WhatsApp de {pendingWhatsapp.inviteeName.split(' ')[0]} ahora</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setPendingWhatsapp(null)}
              className="btn-cloud-secondary !min-h-[38px] text-xs !px-2.5"
              title="Cerrar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Resumen de envíos */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="watercolor-card p-4">
          <p className="text-xs font-semibold text-[#6c8499]">Lista total (Papá + Mamá)</p>
          <p className="font-storybook text-3xl font-bold text-[#23394d] tabular-nums mt-0.5">
            {stats.total}
          </p>
        </div>
        <div className="watercolor-card p-4">
          <p className="text-xs font-semibold text-[#6c8499]">Pendientes por enviar</p>
          <p className="font-storybook text-3xl font-bold text-[#3d7fb4] tabular-nums mt-0.5">
            {stats.draft}
          </p>
        </div>
        <div className="watercolor-card p-4">
          <p className="text-xs font-semibold text-[#6c8499]">Probados</p>
          <p className="font-storybook text-3xl font-bold text-[#b87f35] tabular-nums mt-0.5">
            {stats.tested}
          </p>
        </div>
        <div className="watercolor-card p-4">
          <p className="text-xs font-semibold text-[#6c8499]">Enviados</p>
          <p className="font-storybook text-3xl font-bold text-[#5e9e88] tabular-nums mt-0.5">
            {stats.sent}
          </p>
        </div>
      </div>

      {/* Alertas de duplicados entre lista de Papá, lista de Mamá y RSVPs */}
      {duplicates.length > 0 && (
        <div className="watercolor-card p-5 border-amber-300 bg-amber-50/75 space-y-3">
          <div className="flex items-center gap-2 text-amber-950">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <h3 className="font-storybook text-xl font-bold">
                Posibles invitados repetidos ({duplicates.length})
              </h3>
              <p className="text-xs text-amber-900">
                Priorizamos coincidencias por <strong>número de teléfono normalizado</strong> (evitando falsos positivos como &ldquo;Jhon&rdquo; vs &ldquo;Jhonatan&rdquo; o dos personas llamadas &ldquo;Juan&rdquo; con distinto celular).
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {duplicates.map((dup) => {
              const invA = invitees.find((i) => i.id === dup.inviteeIdA) ?? null;
              const invB = dup.inviteeIdB
                ? invitees.find((i) => i.id === dup.inviteeIdB) ?? null
                : null;
              const basisMeta = MATCH_BASIS_BADGE[dup.matchBasis];
              const targetIdToDismiss = dup.inviteeIdB || dup.rsvpId;
              return (
                <div
                  key={dup.id}
                  className="p-3 rounded-2xl bg-white/95 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-[#23394d]"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full border text-[10px] font-bold ${basisMeta.badgeClass}`}
                    >
                      {basisMeta.label}
                    </span>
                    <span className="font-semibold">{dup.message}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {invA && invB && (
                      <button
                        type="button"
                        onClick={() => handleDeleteInvitee(invA.id, invA.fullName)}
                        className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold hover:bg-rose-100 cursor-pointer"
                      >
                        Eliminar a {invA.fullName.split(' ')[0]}
                      </button>
                    )}
                    {invB && (
                      <button
                        type="button"
                        onClick={() => handleDeleteInvitee(invB.id, invB.fullName)}
                        className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold hover:bg-rose-100 cursor-pointer"
                      >
                        Eliminar a {invB.fullName.split(' ')[0]}
                      </button>
                    )}
                    {targetIdToDismiss && (
                      <button
                        type="button"
                        onClick={() =>
                          handlePatchInvitee(dup.inviteeIdA, {
                            dismissedDuplicateOf: targetIdToDismiss,
                          })
                        }
                        className="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#3d7fb4] font-bold hover:bg-sky-100 cursor-pointer"
                      >
                        Son personas distintas
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Carga rápida inline + Pegado masivo */}
      <div className="watercolor-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-storybook text-2xl font-bold text-[#23394d] flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#5a9fd4]" />
              <span>Agregar invitado rápido</span>
            </h2>
            <p className="text-xs text-[#4e677d]">
              Añade contactos uno por uno o pega tu lista completa de Excel / WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowBulkBox((v) => !v)}
            className="btn-cloud-secondary !min-h-[40px] text-xs"
          >
            <Upload className="w-3.5 h-3.5 text-[#5a9fd4]" />
            <span>{showBulkBox ? 'Ocultar pegado masivo' : 'Pegar lista masiva'}</span>
          </button>
        </div>

        <form onSubmit={handleAddSingle} noValidate className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (formError) setFormError(null);
              if (formSuccess) setFormSuccess(null);
            }}
            placeholder="Nombre completo *"
            className="cloud-input text-sm sm:col-span-2"
          />
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (formError) setFormError(null);
              if (formSuccess) setFormSuccess(null);
              if (pendingDuplicateConfirm) setPendingDuplicateConfirm(null);
            }}
            placeholder="Ej: 300 123 4567 o +573001234567 *"
            className="cloud-input text-sm tabular-nums"
          />
          <CloudSelect
            value={familySide}
            onChange={(val) => setFamilySide(val as FamilySide)}
            ariaLabel="Lado familiar"
            options={[
              { value: 'dad', label: 'Lado: Papá', badge: 'Papá', badgeTone: 'sky' },
              { value: 'mom', label: 'Lado: Mamá', badge: 'Mamá', badgeTone: 'rose' },
              { value: 'both', label: 'Lado: Ambos', badge: 'Ambos', badgeTone: 'indigo' },
              { value: 'unspecified', label: 'Lado: Sin asignar', badgeTone: 'amber' },
            ]}
          />
          <CloudSelect
            value={groupId}
            onChange={(val) => setGroupId(val)}
            ariaLabel="Grupo asignado"
            searchable={groups.length > 5}
            searchPlaceholder="Buscar grupo…"
            options={[
              { value: '', label: 'Enlace general (/)' },
              ...groups.map((g) => ({
                value: g.id,
                label: g.groupName,
                badge: g.isOpenGroup ? 'Libre' : 'Familiar',
                badgeTone: (g.isOpenGroup ? 'emerald' : 'sky') as 'emerald' | 'sky',
              })),
            ]}
          />

          <div className="sm:col-span-4">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nota opcional (ej: Compañero Hockey Ravens)"
              className="cloud-input text-xs !min-h-[42px]"
            />
          </div>
          <button
            type="submit"
            disabled={savingOne}
            className="btn-cloud-primary !min-h-[42px] text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{savingOne ? 'Agregando...' : 'Agregar'}</span>
          </button>
        </form>

        {existingPhoneMatch && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-amber-50/95 border border-amber-300 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <div className="space-y-0.5">
              <p className="font-bold flex flex-wrap items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-bold">
                  Teléfono repetido
                </span>
                <span>
                  Este número ya pertenece a <strong>{existingPhoneMatch.fullName}</strong> ({existingPhoneMatch.phone})
                </span>
              </p>
              <p className="text-[11px] text-amber-900">
                Lado: {SIDE_LABELS[existingPhoneMatch.familySide]}
                {existingPhoneMatch.groupId && groupMap.get(existingPhoneMatch.groupId)
                  ? ` · Grupo: ${groupMap.get(existingPhoneMatch.groupId)!.groupName}`
                  : ' · Sin grupo (Enlace general)'}
                {pendingDuplicateConfirm
                  ? ' — ¿Seguro deseas guardar otro contacto con el mismo número?'
                  : ''}
              </p>
            </div>
            {pendingDuplicateConfirm && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPendingDuplicateConfirm(null)}
                  className="btn-cloud-secondary !min-h-[34px] text-[11px] !px-3"
                >
                  Cancelar (ya existe)
                </button>
                <button
                  type="button"
                  disabled={savingOne}
                  onClick={() => submitSingleInvitee(true)}
                  className="min-h-[34px] px-3 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                >
                  Guardar de todas formas
                </button>
              </div>
            )}
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {formSuccess && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#5e9e88] shrink-0" />
            <span>{formSuccess}</span>
          </div>
        )}

        {showBulkBox && (
          <form
            onSubmit={handleBulkImport}
            className="p-4 rounded-2xl bg-sky-50/75 border border-sky-200 space-y-3"
          >
            <p className="text-xs font-bold text-[#23394d]">
              Pega una persona por línea en formato: <code className="bg-white px-1.5 py-0.5 rounded">Nombre Completo, 3001234567</code>
            </p>
            <textarea
              rows={5}
              required
              value={bulkText}
              onChange={(e) => {
                setBulkText(e.target.value);
                if (bulkError) setBulkError(null);
              }}
              placeholder={'Carlos Gómez, 3001112233\nAna María Torres, +573104445566\nEquipo Ravens - Andrés, 3157778899'}
              className="cloud-input text-xs font-mono"
            />
            {bulkError && (
              <div
                role="alert"
                className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{bulkError}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-[#23394d] cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicatePhones}
                  onChange={(e) => setSkipDuplicatePhones(e.target.checked)}
                  className="w-4 h-4 accent-[#5a9fd4]"
                />
                <span>Omitir teléfonos repetidos automáticamente (recomendado)</span>
              </label>
              {bulkDuplicateStats.totalSkipped > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[11px] font-bold text-amber-950">
                  {bulkDuplicateStats.existingCount > 0 &&
                    `${bulkDuplicateStats.existingCount} ya en tu lista`}
                  {bulkDuplicateStats.existingCount > 0 &&
                    bulkDuplicateStats.inBatchDupCount > 0 &&
                    ' · '}
                  {bulkDuplicateStats.inBatchDupCount > 0 &&
                    `${bulkDuplicateStats.inBatchDupCount} repetido(s) en el pegado`}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <CloudSelect
                size="sm"
                value={bulkSide}
                onChange={(val) => setBulkSide(val as FamilySide)}
                ariaLabel="Etiquetar lote por lado"
                options={[
                  { value: 'dad', label: 'Etiquetar lote: Papá', badge: 'Papá', badgeTone: 'sky' },
                  { value: 'mom', label: 'Etiquetar lote: Mamá', badge: 'Mamá', badgeTone: 'rose' },
                  { value: 'both', label: 'Etiquetar lote: Ambos', badge: 'Ambos', badgeTone: 'indigo' },
                  { value: 'unspecified', label: 'Sin etiqueta de lado' },
                ]}
              />
              <CloudSelect
                size="sm"
                value={bulkGroupId}
                onChange={(val) => setBulkGroupId(val)}
                ariaLabel="Grupo por defecto del lote"
                searchable={groups.length > 5}
                searchPlaceholder="Buscar grupo…"
                options={[
                  { value: '', label: 'Asignar grupo: Enlace general' },
                  ...groups.map((g) => ({
                    value: g.id,
                    label: g.groupName,
                    badge: g.isOpenGroup ? 'Libre' : 'Familiar',
                    badgeTone: (g.isOpenGroup ? 'emerald' : 'sky') as 'emerald' | 'sky',
                  })),
                ]}
              />
              <button
                type="submit"
                disabled={savingBulk}
                className="btn-cloud-primary !min-h-[42px] text-xs"
              >
                {savingBulk ? 'Importando...' : 'Importar lista'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Modo Prueba antes del envío masivo */}
      <div className="watercolor-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-storybook text-2xl font-bold text-[#23394d] flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-[#d8a35d]" />
              <span>Modo Prueba (Valida la imagen antes de enviar)</span>
            </h3>
            <p className="text-xs text-[#4e677d]">
              Verifica aquí que la tarjeta vertical (1080×1350) se vea completa, sin puntos suspensivos, con QR y con el nombre personalizado.
            </p>
          </div>
          {stats.draft + stats.tested > 0 && (
            <button
              type="button"
              disabled={batchRunning}
              onClick={handleOpenNextPendingInBatch}
              className="btn-cloud-primary !min-h-[42px] text-xs sm:text-sm"
            >
              <Send className="w-4 h-4" />
              <span>
                {batchRunning
                  ? 'Preparando...'
                  : `Enviar siguiente pendiente (${stats.draft + stats.tested})`}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
          <div className="lg:col-span-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-[#23394d] mb-1">
                  Tu número de WhatsApp para prueba
                </label>
                <input
                  type="tel"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="573503443140"
                  className="cloud-input text-xs !min-h-[42px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#23394d] mb-1">
                  Invitado de muestra
                </label>
                <CloudSelect
                  size="sm"
                  value={sampleInvitee?.id || ''}
                  onChange={(val) => setTestSampleId(val)}
                  searchable
                  searchPlaceholder="Buscar invitado…"
                  placeholder="Agrega un invitado primero"
                  disabled={invitees.length === 0}
                  options={invitees.map((inv) => ({
                    value: inv.id,
                    label: inv.fullName,
                    description: inv.phone,
                    badge: SIDE_LABELS[inv.familySide],
                    badgeTone:
                      inv.familySide === 'dad'
                        ? 'sky'
                        : inv.familySide === 'mom'
                          ? 'rose'
                          : inv.familySide === 'both'
                            ? 'indigo'
                            : 'amber',
                  }))}
                />
              </div>
            </div>

            {sampleInvitee && (
              <div className="p-3.5 rounded-2xl bg-sky-50/75 border border-sky-200 space-y-2.5">
                <p className="text-xs font-bold text-[#23394d]">
                  Prueba para: <span className="text-[#3d7fb4]">{sampleInvitee.fullName}</span>
                </p>
                <p className="text-[11px] text-[#4e677d]">
                  Al pulsar el botón, copiamos la tarjeta PNG al portapapeles y abrimos tu WhatsApp de prueba con el texto personalizado. En WhatsApp solo pega (<kbd className="px-1 bg-white rounded border">Ctrl+V</kbd>) y envía.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!testPhone.trim() || sendingId === sampleInvitee.id}
                    onClick={() =>
                      handleDispatchSingle(sampleInvitee, {
                        overridePhone: testPhone.trim(),
                        markStatus: 'tested',
                      })
                    }
                    className="btn-cloud-primary !min-h-[40px] text-xs"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    <span>
                      {sendingId === sampleInvitee.id
                        ? 'Copiando...'
                        : 'Probar: Copiar tarjeta + Abrir mi WhatsApp'}
                    </span>
                  </button>
                  {testPhone.trim() && (
                    <a
                      href={buildDirectWhatsappHref(sampleInvitee, testGroup, testPhone.trim())}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        void handlePatchInvitee(sampleInvitee.id, { inviteStatus: 'tested' });
                      }}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Abrir WhatsApp</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {testCardPreviewUrl && (
                    <a
                      href={`${testCardPreviewUrl}&download=1`}
                      className="btn-cloud-secondary !min-h-[40px] text-xs"
                    >
                      <Download className="w-3.5 h-3.5 text-[#5a9fd4]" />
                      <span>Descargar tarjeta de prueba</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-2 flex flex-col items-center">
            {testCardPreviewUrl ? (
              <div className="w-full max-w-[230px] rounded-2xl overflow-hidden border border-sky-200 shadow-md bg-white">
                <img
                  src={testCardPreviewUrl}
                  alt="Vista previa tarjeta personalizada 1080x1350"
                  className="w-full h-auto block"
                />
              </div>
            ) : (
              <div className="w-full h-48 rounded-2xl border border-dashed border-sky-200 flex items-center justify-center text-xs text-[#6c8499] text-center p-4">
                Vista previa de tarjeta 1080×1350
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lista Unificada ("Todos") + Filtros opcionales + Acciones por fila */}
      <div className="watercolor-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-storybook text-2xl font-bold text-[#23394d] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#5a9fd4]" />
            <span>Lista unificada de invitados ({filteredInvitees.length})</span>
          </h3>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#6c8499] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar nombre, teléfono..."
              className="cloud-input !min-h-[40px] !pl-9 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Todos (Papá y Mamá)' },
              { id: 'dad', label: 'Solo Papá' },
              { id: 'mom', label: 'Solo Mamá' },
              { id: 'both', label: 'Ambos' },
              { id: 'unspecified', label: 'Sin asignar' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSideFilter(f.id)}
              className={`min-h-[34px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                sideFilter === f.id
                  ? 'bg-[#23394d] text-white border-[#23394d]'
                  : 'bg-white text-[#4e677d] border-sky-200'
              }`}
            >
              {f.label}
            </button>
          ))}

          <span className="mx-1 text-sky-200">|</span>

          {(
            [
              { id: 'all', label: 'Todos estados' },
              { id: 'draft', label: 'Pendientes envío' },
              { id: 'tested', label: 'Probados' },
              { id: 'sent', label: 'Enviados' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStatusFilter(s.id)}
              className={`min-h-[34px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                statusFilter === s.id
                  ? 'bg-[#5a9fd4] text-white border-[#5a9fd4]'
                  : 'bg-white text-[#4e677d] border-sky-200'
              }`}
            >
              {s.label}
            </button>
          ))}

          <span className="mx-1 text-sky-200">|</span>

          {(
            [
              { id: 'all', label: 'Confirmación: Todas' },
              { id: 'sent_pending', label: 'Enviados sin confirmar' },
              { id: 'confirmed', label: 'Ya confirmaron' },
              { id: 'pending', label: 'Sin confirmar' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRsvpFilter(r.id)}
              className={`min-h-[34px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                rsvpFilter === r.id
                  ? r.id === 'sent_pending'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-[#5e9e88] text-white border-[#5e9e88]'
                  : 'bg-white text-[#4e677d] border-sky-200'
              }`}
            >
              {r.label}
            </button>
          ))}

          {superGroups.length > 0 && (
            <>
              <span className="mx-1 text-sky-200">|</span>
              <div className="min-w-[190px]">
                <CloudSelect
                  size="sm"
                  value={superGroupFilter}
                  onChange={setSuperGroupFilter}
                  ariaLabel="Filtrar por Súper Grupo"
                  options={[
                    { value: 'all', label: 'Súper Grupo: Todos' },
                    { value: 'none', label: 'Sin súper grupo' },
                    ...superGroups.map((sg) => ({ value: sg.id, label: sg.name })),
                  ]}
                />
              </div>
            </>
          )}

          {duplicates.length > 0 && (
            <>
              <span className="mx-1 text-sky-200">|</span>
              <button
                type="button"
                onClick={() => setShowOnlyDuplicates((v) => !v)}
                className={`min-h-[34px] px-3 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showOnlyDuplicates
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                }`}
              >
                <AlertTriangle className="w-3 h-3" />
                <span>Solo duplicados ({duplicateBasisByInviteeId.size})</span>
              </button>
            </>
          )}

          {filteredInvitees.length > 0 && (
            <button
              type="button"
              onClick={handleSelectAllVisible}
              className="ml-auto min-h-[34px] px-3 rounded-full text-xs font-bold border border-sky-200 bg-sky-50/70 text-[#3d7fb4] hover:bg-sky-100 cursor-pointer"
            >
              {filteredInvitees.every((i) => selectedIds.includes(i.id))
                ? 'Deseleccionar visibles'
                : 'Seleccionar visibles para grupo'}
            </button>
          )}
        </div>

        {selectedIds.length > 0 && (
          <div className="p-4 rounded-2xl bg-sky-50/90 border border-sky-300 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#23394d]">
                {selectedIds.length} invitado(s) seleccionado(s)
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowGroupBuilder((v) => !v)}
                  className="btn-cloud-primary !min-h-[38px] text-xs !px-3.5"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>
                    {showGroupBuilder
                      ? 'Cerrar creador de grupo'
                      : `Armar grupo nuevo con (${selectedIds.length})`}
                  </span>
                </button>

                <div className="flex items-center gap-1.5">
                  <CloudSelect
                    size="xs"
                    value={moveTargetGroupId}
                    onChange={(val) => setMoveTargetGroupId(val)}
                    ariaLabel="Mover seleccionados a grupo"
                    className="min-w-[190px]"
                    searchable={groups.length > 5}
                    searchPlaceholder="Buscar grupo…"
                    options={[
                      { value: '', label: 'Sin grupo (Enlace general)' },
                      ...groups.map((g) => ({
                        value: g.id,
                        label: g.groupName,
                        badge: g.isOpenGroup ? 'Libre' : 'Familiar',
                        badgeTone: (g.isOpenGroup ? 'emerald' : 'sky') as 'emerald' | 'sky',
                      })),
                    ]}
                  />
                  <button
                    type="button"
                    disabled={movingSelected}
                    onClick={handleMoveSelectedToGroup}
                    className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                  >
                    {movingSelected ? 'Moviendo...' : 'Mover a grupo'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedIds([]);
                    setShowGroupBuilder(false);
                  }}
                  className="text-xs font-bold text-[#4e677d] hover:text-rose-700 px-2 cursor-pointer"
                >
                  Limpiar
                </button>
              </div>
            </div>

            {showGroupBuilder && (
              <form
                onSubmit={handleCreateGroupFromSelected}
                className="p-3.5 rounded-xl bg-white border border-sky-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                <div>
                  <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                    Nombre del nuevo grupo *
                  </label>
                  <input
                    type="text"
                    required
                    value={builderGroupName}
                    onChange={(e) => setBuilderGroupName(e.target.value)}
                    placeholder="Ej: Familia Gómez o Equipo Ravens"
                    className="cloud-input !min-h-[38px] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                    Mensaje personalizado (opcional)
                  </label>
                  <input
                    type="text"
                    value={builderMessage}
                    onChange={(e) => setBuilderMessage(e.target.value)}
                    placeholder={`Por defecto: Con mucha ilusión invitamos a...`}
                    className="cloud-input !min-h-[38px] text-xs"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-4 text-xs text-[#23394d] pt-1">
                  <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={builderIsOpen}
                      onChange={(e) => setBuilderIsOpen(e.target.checked)}
                      className="w-4 h-4 accent-[#5a9fd4]"
                    />
                    <span>Grupo libre (máx. 2/registro)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={builderShowAttendees}
                      onChange={(e) => setBuilderShowAttendees(e.target.checked)}
                      className="w-4 h-4 accent-[#5a9fd4]"
                    />
                    <span>Mostrar asistentes entre sí</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={builderShowPools}
                      onChange={(e) => setBuilderShowPools(e.target.checked)}
                      className="w-4 h-4 accent-[#5e9e88]"
                    />
                    <span>Activar Vaquita Grupal</span>
                  </label>
                  <button
                    type="submit"
                    disabled={creatingBuilderGroup}
                    className="ml-auto btn-cloud-primary !min-h-[38px] text-xs !px-4"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {creatingBuilderGroup
                        ? 'Creando...'
                        : `Crear grupo (${selectedIds.length} personas)`}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {filteredInvitees.length === 0 ? (
          <p className="text-sm text-[#6c8499] py-4 text-center">
            No hay invitados en esta vista todavía. Agrega personas arriba para armar tu cola de envíos.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredInvitees.map((inv) => {
              const invGroup = inv.groupId ? groupMap.get(inv.groupId) ?? null : null;
              const statusMeta = STATUS_LABELS[inv.inviteStatus];
              const rsvpMatch = rsvpMatchMap.get(inv.id);
              const isSelected = selectedIds.includes(inv.id);
              const cardUrl = origin
                ? buildCardDownloadUrl({
                    origin,
                    groupSlug: invGroup?.slug ?? null,
                    guestName: inv.fullName,
                    version: settings.updatedAt,
                  })
                : '';

              const dupBasis = duplicateBasisByInviteeId.get(inv.id);

              return (
                <div
                  key={inv.id}
                  className={`p-3.5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'bg-sky-50/75 border-sky-300'
                      : dupBasis
                        ? 'bg-amber-50/35 border-amber-300'
                        : 'bg-white/95 border-sky-100 hover:border-sky-200'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectInvitee(inv.id)}
                        aria-label={`Seleccionar a ${inv.fullName}`}
                        className="w-4 h-4 accent-[#5a9fd4] cursor-pointer shrink-0"
                      />
                      <span
                        className={`w-8 h-8 rounded-full border text-[11px] font-bold flex items-center justify-center shrink-0 ${SIDE_AVATAR_CLASSES[inv.familySide]}`}
                        aria-hidden="true"
                      >
                        {getInviteeInitials(inv.fullName)}
                      </span>
                      <span className="font-bold text-sm text-[#23394d]">
                        {inv.fullName}
                      </span>
                      <span className="text-xs text-[#4e677d] tabular-nums">
                        {inv.phone}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-[#3d7fb4]">
                        {SIDE_LABELS[inv.familySide]}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      {dupBasis && (
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${MATCH_BASIS_BADGE[dupBasis].badgeClass}`}
                        >
                          {MATCH_BASIS_BADGE[dupBasis].label}
                        </span>
                      )}
                      {rsvpMatch?.status === 'confirmed' && rsvpMatch.rsvp && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-[10px] font-bold text-emerald-800">
                          ✓ Confirmó ({rsvpMatch.rsvp.adultsCount}A+{rsvpMatch.rsvp.childrenCount}N)
                        </span>
                      )}
                      {rsvpMatch?.status === 'confirmed_by_family' && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                          ✓ Confirmado por {rsvpMatch.confirmedByFirstName || 'familiar'}
                        </span>
                      )}
                      {rsvpMatch?.status === 'declined' && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[10px] font-bold text-rose-700">
                          ✕ No asiste
                        </span>
                      )}
                      {(!rsvpMatch || rsvpMatch.status === 'pending') && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-[10px] font-semibold text-slate-600">
                          ○ Sin confirmar
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#4e677d]">
                      <CloudSelect
                        size="xs"
                        value={inv.groupId ?? ''}
                        onChange={(val) =>
                          handlePatchInvitee(inv.id, {
                            groupId: val || null,
                          })
                        }
                        ariaLabel={`Grupo de ${inv.fullName}`}
                        className="min-w-[180px]"
                        searchable={groups.length > 5}
                        searchPlaceholder="Buscar grupo…"
                        options={[
                          { value: '', label: 'Enlace general (/)' },
                          ...groups.map((g) => ({
                            value: g.id,
                            label: g.groupName,
                            badge: g.isOpenGroup ? 'Libre' : 'Familiar',
                            badgeTone: (g.isOpenGroup ? 'emerald' : 'sky') as 'emerald' | 'sky',
                          })),
                        ]}
                      />

                      <CloudSelect
                        size="xs"
                        value={inv.familySide}
                        onChange={(val) =>
                          handlePatchInvitee(inv.id, {
                            familySide: val as FamilySide,
                          })
                        }
                        ariaLabel={`Lado familiar de ${inv.fullName}`}
                        className="min-w-[125px]"
                        options={[
                          { value: 'dad', label: 'Papá' },
                          { value: 'mom', label: 'Mamá' },
                          { value: 'both', label: 'Ambos' },
                          { value: 'unspecified', label: 'Sin asignar' },
                        ]}
                      />

                      {inv.notes && <span className="italic">· {inv.notes}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={sendingId === inv.id}
                      onClick={() => handleDispatchSingle(inv, { markStatus: 'sent' })}
                      className="btn-cloud-primary !min-h-[38px] text-xs !px-3.5"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      <span>
                        {sendingId === inv.id
                          ? 'Copiando...'
                          : 'Copiar tarjeta + WhatsApp'}
                      </span>
                    </button>

                    <a
                      href={buildDirectWhatsappHref(inv, invGroup)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        void handlePatchInvitee(inv.id, { inviteStatus: 'sent' });
                      }}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
                      title="Abrir chat directo de WhatsApp con mensaje personalizado"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Abrir WhatsApp</span>
                    </a>

                    {inv.inviteStatus === 'sent' && rsvpMatch?.status === 'pending' && (
                      <a
                        href={buildReminderWhatsappHref(inv, invGroup)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition-colors"
                        title="Enviar recordatorio cálido 1 a 1 por WhatsApp"
                      >
                        <Send className="w-3 h-3 text-amber-700" />
                        <span>Recordatorio WA</span>
                      </a>
                    )}

                    {cardUrl && (
                      <>
                        <a
                          href={cardUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-cloud-secondary !min-h-[38px] text-xs !px-2.5"
                          title="Ver tarjeta 1080x1350"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#5a9fd4]" />
                        </a>
                        <a
                          href={`${cardUrl}&download=1`}
                          className="btn-cloud-secondary !min-h-[38px] text-xs !px-2.5"
                          title="Descargar PNG"
                        >
                          <Download className="w-3.5 h-3.5 text-[#5a9fd4]" />
                        </a>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        handlePatchInvitee(inv.id, {
                          inviteStatus: inv.inviteStatus === 'sent' ? 'draft' : 'sent',
                        })
                      }
                      className="btn-cloud-secondary !min-h-[38px] text-xs !px-2.5"
                      title={
                        inv.inviteStatus === 'sent'
                          ? 'Marcar como pendiente'
                          : 'Marcar como enviado'
                      }
                    >
                      {inv.inviteStatus === 'sent' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#5e9e88]" />
                      ) : (
                        <Check className="w-3.5 h-3.5 text-[#6c8499]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteInvitee(inv.id, inv.fullName)}
                      className="btn-cloud-secondary !min-h-[38px] text-xs !px-2.5 text-rose-600 border-rose-200 hover:bg-rose-50"
                      title="Eliminar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {groupMembersWithoutPhone.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/80 text-xs text-[#4e677d] space-y-1.5">
            <p className="font-bold text-[#23394d]">
              Integrantes sin WhatsApp ({groupMembersWithoutPhone.length}) — cubiertos por su familiar en el grupo:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {groupMembersWithoutPhone.map((item) => (
                <span
                  key={item.id}
                  className="px-2.5 py-0.5 rounded-full bg-white border border-sky-200 text-[11px] font-semibold text-[#4e677d]"
                >
                  {item.name} · {item.groupName} (Sin WhatsApp)
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
