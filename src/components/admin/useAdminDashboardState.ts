'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  buildUnifiedAttendanceReport,
  countConfirmedFamilies,
  detectAdminDuplicateWarnings,
  getEffectiveGroupSeats,
  isSeatBearingAttendance,
  normalizePhoneDigits,
} from '@/lib/family-dedup';
import type {
  AdminDashboardPayload,
  BalloonStyle,
  ContributionStatus,
  FamilySide,
  FontPreset,
  GiftCategory,
  GiftRecord,
  GroupMember,
  GroupMemberRole,
  InvitationGroup,
  InviteeRecord,
  PrivateRsvp,
  PublicWish,
  SuperGroup,
  ThemeVariant,
} from '@/lib/types';
import type { AdminDashboardProps, AdminTab } from './constants';

export function useAdminDashboardState({
  initialAuthenticated,
  initialData,
}: AdminDashboardProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [data, setData] = useState<AdminDashboardPayload | null>(initialData);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('guests');
  const [feedback, setFeedback] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Formulario de regalo (crear / editar)
  const [editingGiftId, setEditingGiftId] = useState<string | null>(null);
  const [giftTitle, setGiftTitle] = useState('');
  const [giftDescription, setGiftDescription] = useState('');
  const [giftCategory, setGiftCategory] = useState<GiftCategory>('communal');
  const [giftTargetAmount, setGiftTargetAmount] = useState('500000');
  const [giftMaxUnits, setGiftMaxUnits] = useState('1');
  const [giftImageUrl, setGiftImageUrl] = useState('/illustrations/gift-stroller.png');
  const [giftSortOrder, setGiftSortOrder] = useState('1');

  // Formulario de grupo (crear / editar)
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupSlug, setGroupSlug] = useState('');
  const [groupMessage, setGroupMessage] = useState('');
  const [groupSeats, setGroupSeats] = useState('2');
  const [groupIsOpen, setGroupIsOpen] = useState(false);
  const [groupMaxPerRsvp, setGroupMaxPerRsvp] = useState('2');
  const [groupShowAttendees, setGroupShowAttendees] = useState(false);
  const [groupShowGiftActivity, setGroupShowGiftActivity] = useState(false);
  const [groupSuperGroupId, setGroupSuperGroupId] = useState('');
  const [groupMembers, setGroupMembers] = useState<
    Array<{
      id?: string;
      name: string;
      role: GroupMemberRole;
      phone?: string | null;
      familySide?: FamilySide;
      inviteeId?: string | null;
    }>
  >([]);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberPhone, setNewMemberPhone] = useState('');
  const [newMemberSide, setNewMemberSide] = useState<FamilySide>('dad');
  const [newMemberRole, setNewMemberRole] = useState<GroupMemberRole>('adult');
  const [pendingRemoveMember, setPendingRemoveMember] = useState<{
    index: number;
    name: string;
    inviteeId: string;
  } | null>(null);
  const [deleteRemovedInviteeIds, setDeleteRemovedInviteeIds] = useState<string[]>([]);

  // Formulario y filtros de Súper Grupos (Súper Familias)
  const [editingSuperGroupId, setEditingSuperGroupId] = useState<string | null>(null);
  const [sgName, setSgName] = useState('');
  const [sgSlug, setSgSlug] = useState('');
  const [sgMessage, setSgMessage] = useState('');
  const [sgShareAttendees, setSgShareAttendees] = useState(true);
  const [sgShareGiftActivity, setSgShareGiftActivity] = useState(true);
  const [sgSelectedGroupIds, setSgSelectedGroupIds] = useState<string[]>([]);
  const [savingSuperGroup, setSavingSuperGroup] = useState(false);
  const [groupsSuperGroupFilter, setGroupsSuperGroupFilter] = useState<string>('all');
  const [guestsSuperGroupFilter, setGuestsSuperGroupFilter] = useState<string>('all');

  // Control y edición de invitados / cruces (Capa D)
  const [guestsSubView, setGuestsSubView] = useState<'rsvps' | 'roster'>('rsvps');
  const [rosterFilter, setRosterFilter] = useState<
    'all' | 'people' | 'sent_pending' | 'pending' | 'declined' | 'new_via_link'
  >('all');
  const [showOnlyDuplicates, setShowOnlyDuplicates] = useState(false);
  const [editingRsvpId, setEditingRsvpId] = useState<string | null>(null);
  const [editRsvpAttending, setEditRsvpAttending] = useState(true);
  const [editRsvpAlreadyCounted, setEditRsvpAlreadyCounted] = useState(false);
  const [editRsvpAdults, setEditRsvpAdults] = useState('1');
  const [editRsvpChildren, setEditRsvpChildren] = useState('0');
  const [editRsvpGroupSlug, setEditRsvpGroupSlug] = useState('');
  const [editRsvpCompanions, setEditRsvpCompanions] = useState('');

  // Formulario de configuración del evento y apariencia (monetizable)
  const [babyName, setBabyName] = useState(initialData?.settings.babyName ?? '');
  const [parentsNames, setParentsNames] = useState(
    initialData?.settings.parentsNames ?? '',
  );
  const [themeVariant, setThemeVariant] = useState<ThemeVariant>(
    initialData?.settings.themeVariant ?? 'boy',
  );
  const [balloonStyle, setBalloonStyle] = useState<BalloonStyle>(
    initialData?.settings.balloonStyle ?? 'watercolor_bubble',
  );
  const [fontPreset, setFontPreset] = useState<FontPreset>(
    initialData?.settings.fontPreset ?? 'fredoka',
  );
  const [giftGratitudeNote, setGiftGratitudeNote] = useState(
    initialData?.settings.giftGratitudeNote ??
      'Tu presencia y tu cariño son el regalo más grande para nuestro bebé. Si deseas sumar un granito de arena —sea cual sea el monto o detalle— lo recibimos con el corazón agradecido; cada gesto es una enorme bendición para nuestra familia.',
  );
  const [eventDateLocal, setEventDateLocal] = useState(() => {
    if (!initialData?.settings.eventDate) return '';
    const d = new Date(initialData.settings.eventDate);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [eventTimeLabel, setEventTimeLabel] = useState(
    initialData?.settings.eventTimeLabel ?? 'Por confirmar',
  );
  const [locationName, setLocationName] = useState(
    initialData?.settings.locationName ?? '',
  );
  const [locationAddress, setLocationAddress] = useState(
    initialData?.settings.locationAddress ?? '',
  );
  const [mapsUrl, setMapsUrl] = useState(initialData?.settings.mapsUrl ?? '');
  const [invitationPhrase, setInvitationPhrase] = useState(
    initialData?.settings.invitationPhrase ?? '',
  );
  const [nequiNumber, setNequiNumber] = useState(
    initialData?.settings.nequiNumber ?? '3503443140',
  );
  const [nequiQrUrl, setNequiQrUrl] = useState(
    initialData?.settings.nequiQrUrl ?? '',
  );
  const [whatsappContact, setWhatsappContact] = useState(
    initialData?.settings.whatsappContact ?? '573503443140',
  );
  const [shortfallNote, setShortfallNote] = useState(
    initialData?.settings.communalShortfallNote ?? '',
  );

  const syncSettingsFields = (next: AdminDashboardPayload) => {
    setBabyName(next.settings.babyName);
    setParentsNames(next.settings.parentsNames);
    setThemeVariant(next.settings.themeVariant ?? 'boy');
    setBalloonStyle(next.settings.balloonStyle ?? 'watercolor_bubble');
    setFontPreset(next.settings.fontPreset ?? 'fredoka');
    setGiftGratitudeNote(next.settings.giftGratitudeNote ?? '');
    if (next.settings.eventDate) {
      const d = new Date(next.settings.eventDate);
      if (!Number.isNaN(d.getTime())) {
        const pad = (n: number) => String(n).padStart(2, '0');
        setEventDateLocal(
          `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
        );
      }
    } else {
      setEventDateLocal('');
    }
    setEventTimeLabel(next.settings.eventTimeLabel);
    setLocationName(next.settings.locationName);
    setLocationAddress(next.settings.locationAddress);
    setMapsUrl(next.settings.mapsUrl);
    setInvitationPhrase(next.settings.invitationPhrase);
    setNequiNumber(next.settings.nequiNumber);
    setNequiQrUrl(next.settings.nequiQrUrl ?? '');
    setWhatsappContact(next.settings.whatsappContact);
    setShortfallNote(next.settings.communalShortfallNote);
  };

  const refreshDashboard = async () => {
    const res = await fetch('/api/admin/dashboard', { cache: 'no-store' });
    if (res.status === 401) {
      setAuthenticated(false);
      setData(null);
      return;
    }
    if (res.ok) {
      const payload = (await res.json()) as AdminDashboardPayload;
      setData(payload);
      syncSettingsFields(payload);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setLoginError(json.error || 'No se pudo iniciar sesión.');
        return;
      }
      setAuthenticated(true);
      setPassword('');
      await refreshDashboard();
    } catch {
      setLoginError('Error de conexión.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    setAuthenticated(false);
    setData(null);
  };

  const metrics = useMemo(() => {
    if (!data) {
      return {
        familiesAttending: 0,
        totalAdults: 0,
        totalChildren: 0,
        totalCommitted: 0,
        totalConfirmed: 0,
      };
    }
    const seatBearingRsvps = data.rsvps.filter(isSeatBearingAttendance);
    const totalAdults = seatBearingRsvps.reduce((s, r) => s + r.adultsCount, 0);
    const totalChildren = seatBearingRsvps.reduce((s, r) => s + r.childrenCount, 0);
    const totalCommitted = data.contributions.reduce((s, c) => s + c.amount, 0);
    const totalConfirmed = data.contributions
      .filter((c) => c.status === 'confirmed')
      .reduce((s, c) => s + c.amount, 0);

    return {
      familiesAttending: countConfirmedFamilies(data.rsvps),
      totalAdults,
      totalChildren,
      totalCommitted,
      totalConfirmed,
    };
  }, [data]);

  const duplicateReport = useMemo(() => {
    if (!data) {
      return {
        alerts: [],
        rsvpWarnings: {} as Record<string, string[]>,
        overCapacityGroupSlugs: [] as string[],
      };
    }
    return detectAdminDuplicateWarnings(data.rsvps, data.groups);
  }, [data]);

  const selectedGuestsSuperGroupSlugs = useMemo(() => {
    if (!data || guestsSuperGroupFilter === 'all') return null;
    if (guestsSuperGroupFilter === 'none') {
      return new Set(
        data.groups
          .filter((g) => !g.superGroupId)
          .map((g) => g.slug.toLowerCase()),
      );
    }
    return new Set(
      data.groups
        .filter((g) => g.superGroupId === guestsSuperGroupFilter)
        .map((g) => g.slug.toLowerCase()),
    );
  }, [data, guestsSuperGroupFilter]);

  const matchesGuestsSuperGroup = (groupSlug?: string | null, groupId?: string | null) => {
    if (!data || guestsSuperGroupFilter === 'all') return true;
    const grp = groupId
      ? data.groups.find((g) => g.id === groupId)
      : groupSlug
        ? data.groups.find((g) => g.slug.toLowerCase() === groupSlug.toLowerCase())
        : undefined;
    if (guestsSuperGroupFilter === 'none') return !grp?.superGroupId;
    return grp?.superGroupId === guestsSuperGroupFilter;
  };

  const visibleRsvps = useMemo(() => {
    if (!data) return [];
    let list = data.rsvps;
    if (selectedGuestsSuperGroupSlugs !== null) {
      if (guestsSuperGroupFilter === 'none') {
        list = list.filter((r) => {
          if (!r.groupSlug) return true;
          const grp = data.groups.find(
            (g) => g.slug.toLowerCase() === r.groupSlug!.toLowerCase(),
          );
          return !grp?.superGroupId;
        });
      } else {
        list = list.filter(
          (r) =>
            Boolean(r.groupSlug) &&
            selectedGuestsSuperGroupSlugs.has(r.groupSlug!.toLowerCase()),
        );
      }
    }
    if (!showOnlyDuplicates) return list;
    return list.filter(
      (r) => (duplicateReport.rsvpWarnings[r.id]?.length ?? 0) > 0,
    );
  }, [
    data,
    showOnlyDuplicates,
    duplicateReport,
    selectedGuestsSuperGroupSlugs,
    guestsSuperGroupFilter,
  ]);

  const attendanceReport = useMemo(() => {
    if (!data) {
      return buildUnifiedAttendanceReport([], [], []);
    }
    return buildUnifiedAttendanceReport(data.invitees ?? [], data.groups, data.rsvps);
  }, [data]);

  const filteredRoster = useMemo(() => {
    let rows = attendanceReport.rosterRows;
    if (guestsSuperGroupFilter !== 'all') {
      rows = rows.filter((row) =>
        matchesGuestsSuperGroup(
          row.group?.slug ?? row.rsvp?.groupSlug ?? null,
          row.group?.id ?? null,
        ),
      );
    }
    if (rosterFilter === 'all') return rows;
    if (rosterFilter === 'sent_pending') {
      return rows.filter(
        (i) => i.inviteStatus === 'sent' && i.rsvpStatus === 'pending' && i.hasPhone,
      );
    }
    if (rosterFilter === 'new_via_link') {
      return rows.filter((i) => i.isNewViaLink);
    }
    if (rosterFilter === 'pending' || rosterFilter === 'declined') {
      return rows.filter((i) => i.rsvpStatus === rosterFilter);
    }
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attendanceReport, rosterFilter, guestsSuperGroupFilter, data]);

  const filteredConfirmedPeopleRows = useMemo(() => {
    if (guestsSuperGroupFilter === 'all') return attendanceReport.confirmedPeopleRows;
    return attendanceReport.confirmedPeopleRows.filter((person) => {
      const rsvp = data?.rsvps.find((r) => r.id === person.rsvpId);
      return matchesGuestsSuperGroup(rsvp?.groupSlug ?? null, null);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attendanceReport, guestsSuperGroupFilter, data]);

  const rsvpsWithMessages = useMemo(() => {
    if (!data) return [];
    return data.rsvps.filter((r) => Boolean(r.dedicationMessage?.trim()));
  }, [data]);

  const adminWishes: PublicWish[] = useMemo(
    () =>
      rsvpsWithMessages
        .filter((r) => r.showDedicationPublicly !== false)
        .map((r) => ({
          id: r.id,
          displayAlias:
            r.publicDisplayAlias?.trim() ||
            r.guestName.trim().split(/\s+/)[0] ||
            'Invitado con cariño',
          message: r.dedicationMessage!.trim(),
          createdAt: r.createdAt,
        })),
    [rsvpsWithMessages],
  );

  const showToast = (msg: string, tone: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setFeedback({ text: msg, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      toastTimerRef.current = null;
    }, 4500);
  };

  const handleToggleDedicationVisibility = async (
    id: string,
    currentlyVisible: boolean,
  ) => {
    const nextVisible = !currentlyVisible;
    const res = await fetch(`/api/admin/rsvps/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ showDedicationPublicly: nextVisible }),
    });
    if (res.ok) {
      await refreshDashboard();
      showToast(
        nextVisible
          ? 'Dedicatoria visible nuevamente en el mural.'
          : 'Dedicatoria ocultada del mural público (se conserva en tu historial).',
      );
    }
  };

  const handleDeleteRsvp = async (id: string) => {
    if (!window.confirm('¿Eliminar esta confirmación de asistencia?')) return;
    const res = await fetch(`/api/admin/rsvps/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshDashboard();
      showToast('Confirmación eliminada.');
    }
  };

  const handleMarkAlreadyCounted = async (id: string) => {
    const res = await fetch(`/api/admin/rsvps/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alreadyRegisteredByFamily: true }),
    });
    if (res.ok) {
      if (editingRsvpId === id) setEditingRsvpId(null);
      await refreshDashboard();
      showToast('Cupo ajustado a "Ya contado por familiar" (se conservó su regalo y dedicatoria).');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'No se pudo actualizar el registro.');
    }
  };

  const startEditRsvp = (rsvp: PrivateRsvp) => {
    const isAlready = Boolean(
      rsvp.alreadyRegisteredByFamily ||
        (rsvp.attending && rsvp.adultsCount === 0 && rsvp.childrenCount === 0),
    );
    setEditingRsvpId(rsvp.id);
    setEditRsvpAttending(rsvp.attending);
    setEditRsvpAlreadyCounted(isAlready);
    setEditRsvpAdults(String(rsvp.adultsCount));
    setEditRsvpChildren(String(rsvp.childrenCount));
    setEditRsvpGroupSlug(rsvp.groupSlug ?? '');
    setEditRsvpCompanions(rsvp.companionsNotes ?? '');
  };

  const handleSaveRsvpEdit = async (id: string) => {
    const payload = {
      attending: editRsvpAlreadyCounted ? true : editRsvpAttending,
      alreadyRegisteredByFamily: editRsvpAlreadyCounted,
      adultsCount:
        editRsvpAlreadyCounted || !editRsvpAttending
          ? 0
          : Math.max(0, Math.min(15, parseInt(editRsvpAdults, 10) || 0)),
      childrenCount:
        editRsvpAlreadyCounted || !editRsvpAttending
          ? 0
          : Math.max(0, Math.min(15, parseInt(editRsvpChildren, 10) || 0)),
      groupSlug: editRsvpGroupSlug.trim() || null,
      companionsNotes: editRsvpCompanions.trim() || null,
    };

    const res = await fetch(`/api/admin/rsvps/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      setEditingRsvpId(null);
      await refreshDashboard();
      showToast('Cupos del invitado actualizados.');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'No se pudieron guardar los cambios.');
    }
  };

  const handleToggleContribution = async (id: string, currentStatus: 'pending' | 'confirmed') => {
    const nextStatus = currentStatus === 'confirmed' ? 'pending' : 'confirmed';
    const res = await fetch(`/api/admin/contributions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await refreshDashboard();
      showToast(
        nextStatus === 'confirmed'
          ? 'Aporte marcado como confirmado.'
          : 'Aporte devuelto a pendiente.',
      );
    }
  };

  const handleDeleteContribution = async (id: string) => {
    if (!window.confirm('¿Eliminar este registro de aporte?')) return;
    const res = await fetch(`/api/admin/contributions/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshDashboard();
      showToast('Aporte eliminado.');
    }
  };

  const resetGiftForm = () => {
    setEditingGiftId(null);
    setGiftTitle('');
    setGiftDescription('');
    setGiftCategory('communal');
    setGiftTargetAmount('500000');
    setGiftMaxUnits('1');
    setGiftImageUrl('/illustrations/gift-stroller.png');
    setGiftSortOrder(String((data?.gifts.length ?? 0) + 1));
  };

  const startEditGift = (gift: GiftRecord) => {
    setEditingGiftId(gift.id);
    setGiftTitle(gift.title);
    setGiftDescription(gift.description);
    setGiftCategory(gift.category);
    setGiftTargetAmount(String(gift.targetAmount));
    setGiftMaxUnits(String(Math.max(1, gift.maxUnits ?? 1)));
    setGiftImageUrl(gift.imageUrl);
    setGiftSortOrder(String(gift.sortOrder));
  };

  const handleSaveGift = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: giftTitle,
      description: giftDescription,
      category: giftCategory,
      targetAmount: Math.max(0, parseInt(giftTargetAmount, 10) || 0),
      maxUnits:
        giftCategory === 'individual'
          ? Math.max(1, Math.min(50, parseInt(giftMaxUnits, 10) || 1))
          : 1,
      imageUrl: giftImageUrl,
      sortOrder: Math.max(0, parseInt(giftSortOrder, 10) || 0),
      isActive: true,
    };

    const res = await fetch(
      editingGiftId ? `/api/admin/gifts/${editingGiftId}` : '/api/admin/gifts',
      {
        method: editingGiftId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );

    if (res.ok) {
      resetGiftForm();
      await refreshDashboard();
      showToast(editingGiftId ? 'Regalo actualizado.' : 'Regalo creado.');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'No se pudo guardar el regalo.');
    }
  };

  const handleDeleteGift = async (id: string) => {
    if (!window.confirm('¿Eliminar este regalo y sus aportes asociados?')) return;
    const res = await fetch(`/api/admin/gifts/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshDashboard();
      showToast('Regalo eliminado.');
    }
  };

  const resetGroupForm = () => {
    setEditingGroupId(null);
    setGroupName('');
    setGroupSlug('');
    setGroupMessage('');
    setGroupSeats('2');
    setGroupIsOpen(false);
    setGroupMaxPerRsvp('2');
    setGroupShowAttendees(false);
    setGroupShowGiftActivity(false);
    setGroupSuperGroupId('');
    setGroupMembers([]);
    setNewMemberName('');
    setNewMemberPhone('');
    setNewMemberSide('dad');
    setNewMemberRole('adult');
    setPendingRemoveMember(null);
    setDeleteRemovedInviteeIds([]);
  };

  const startEditGroup = (grp: InvitationGroup) => {
    setEditingGroupId(grp.id);
    setGroupName(grp.groupName);
    setGroupSlug(grp.slug);
    setGroupMessage(grp.customMessage);
    setGroupSeats(String(getEffectiveGroupSeats(grp)));
    setGroupIsOpen(Boolean(grp.isOpenGroup));
    setGroupMaxPerRsvp(String(Math.max(1, grp.maxSeatsPerRsvp ?? 2)));
    setGroupShowAttendees(Boolean(grp.showGroupAttendees));
    setGroupShowGiftActivity(Boolean(grp.showGroupGiftActivity));
    setGroupSuperGroupId(grp.superGroupId ?? '');
    setGroupMembers((grp.members ?? []).map((m) => ({ ...m })));
    setNewMemberName('');
    setNewMemberPhone('');
    setNewMemberSide('dad');
    setNewMemberRole('adult');
    setPendingRemoveMember(null);
    setDeleteRemovedInviteeIds([]);
  };

  const resetSuperGroupForm = () => {
    setEditingSuperGroupId(null);
    setSgName('');
    setSgSlug('');
    setSgMessage('');
    setSgShareAttendees(true);
    setSgShareGiftActivity(true);
    setSgSelectedGroupIds([]);
  };

  const startEditSuperGroup = (sg: SuperGroup) => {
    setEditingSuperGroupId(sg.id);
    setSgName(sg.name);
    setSgSlug(sg.slug);
    setSgMessage(sg.customMessage);
    setSgShareAttendees(sg.shareAttendees !== false);
    setSgShareGiftActivity(sg.shareGiftActivity !== false);
    const memberGroupIds = (data?.groups ?? [])
      .filter((g) => g.superGroupId === sg.id)
      .map((g) => g.id);
    setSgSelectedGroupIds(memberGroupIds);
  };

  const handleSaveSuperGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = (sgSlug || sgName)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    setSavingSuperGroup(true);
    try {
      const res = await fetch(
        editingSuperGroupId
          ? `/api/admin/super-groups/${editingSuperGroupId}`
          : '/api/admin/super-groups',
        {
          method: editingSuperGroupId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            editingSuperGroupId
              ? {
                  name: sgName.trim(),
                  customMessage: sgMessage.trim(),
                  shareAttendees: sgShareAttendees,
                  shareGiftActivity: sgShareGiftActivity,
                  groupIds: sgSelectedGroupIds,
                }
              : {
                  slug: cleanSlug,
                  name: sgName.trim(),
                  customMessage: sgMessage.trim(),
                  shareAttendees: sgShareAttendees,
                  shareGiftActivity: sgShareGiftActivity,
                  groupIds: sgSelectedGroupIds,
                },
          ),
        },
      );
      if (res.ok) {
        const wasEditing = Boolean(editingSuperGroupId);
        resetSuperGroupForm();
        await refreshDashboard();
        showToast(
          wasEditing
            ? 'Súper grupo actualizado y familias vinculadas.'
            : 'Súper grupo creado correctamente.',
        );
      } else {
        const err = (await res.json()) as { error?: string };
        showToast(err.error || 'No se pudo guardar el súper grupo.', 'error');
      }
    } finally {
      setSavingSuperGroup(false);
    }
  };

  const handleDeleteSuperGroup = async (id: string) => {
    if (
      !window.confirm(
        '¿Eliminar este súper grupo? Las familias nucleares y sus invitaciones NO se borrarán, solo quedarán independientes.',
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/super-groups/${id}`, { method: 'DELETE' });
    if (res.ok) {
      if (editingSuperGroupId === id) resetSuperGroupForm();
      if (groupsSuperGroupFilter === id) setGroupsSuperGroupFilter('all');
      if (guestsSuperGroupFilter === id) setGuestsSuperGroupFilter('all');
      await refreshDashboard();
      showToast('Súper grupo eliminado. Sus familias quedaron intactas.');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'No se pudo eliminar el súper grupo.', 'error');
    }
  };

  const handleAddGroupMember = () => {
    const clean = newMemberName.trim().replace(/\s+/g, ' ');
    if (clean.length < 2) return;
    const rawDigits = newMemberPhone.replace(/\D/g, '');
    let cleanPhone: string | null = null;
    if (rawDigits.length >= 7 && rawDigits.length <= 15) {
      if (rawDigits.length === 10 && rawDigits.startsWith('3')) {
        cleanPhone = `+57${rawDigits}`;
      } else if (newMemberPhone.includes('+') || rawDigits.startsWith('57')) {
        cleanPhone = `+${rawDigits}`;
      } else {
        cleanPhone = rawDigits;
      }
    }
    const next = [
      ...groupMembers,
      {
        name: clean,
        role: newMemberRole,
        ...(cleanPhone ? { phone: cleanPhone, familySide: newMemberSide } : {}),
      },
    ];
    setGroupMembers(next);
    const currentSeats = parseInt(groupSeats, 10) || 0;
    if (!groupIsOpen && currentSeats < next.length) {
      setGroupSeats(String(next.length));
    }
    setNewMemberName('');
    setNewMemberPhone('');
  };

  const handleAddInviteeToGroupMembers = (inv: InviteeRecord) => {
    const invDigits = normalizePhoneDigits(inv.phoneNormalized || inv.phone);
    setGroupMembers((prev) => {
      const exists = prev.some(
        (m) =>
          m.inviteeId === inv.id ||
          (invDigits.length >= 7 && m.phone && normalizePhoneDigits(m.phone) === invDigits),
      );
      if (exists) return prev;
      const next = [
        ...prev,
        {
          name: inv.fullName,
          role: 'adult' as GroupMemberRole,
          phone: inv.phone,
          familySide: inv.familySide,
          inviteeId: inv.id,
        },
      ];
      if (!groupIsOpen) {
        setGroupSeats((curr) => String(Math.max(parseInt(curr, 10) || 0, next.length)));
      }
      return next;
    });
  };

  const handleAddManyInviteesToGroupMembers = (list: InviteeRecord[]) => {
    if (list.length === 0) return;
    setGroupMembers((prev) => {
      const next = [...prev];
      const existingIds = new Set(
        next.map((m) => m.inviteeId).filter((id): id is string => Boolean(id)),
      );
      const existingPhones = new Set(
        next
          .map((m) => (m.phone ? normalizePhoneDigits(m.phone) : ''))
          .filter((d) => d.length >= 7),
      );

      for (const inv of list) {
        const d = normalizePhoneDigits(inv.phoneNormalized || inv.phone);
        if (existingIds.has(inv.id) || (d.length >= 7 && existingPhones.has(d))) {
          continue;
        }
        next.push({
          name: inv.fullName,
          role: 'adult' as GroupMemberRole,
          phone: inv.phone,
          familySide: inv.familySide,
          inviteeId: inv.id,
        });
        existingIds.add(inv.id);
        if (d.length >= 7) existingPhones.add(d);
      }

      if (!groupIsOpen) {
        setGroupSeats((curr) => String(Math.max(parseInt(curr, 10) || 0, next.length)));
      }
      return next;
    });
  };

  const applyMemberRemoval = (index: number, alsoDeleteInvitee: boolean) => {
    const target = groupMembers[index];
    if (alsoDeleteInvitee && target?.inviteeId) {
      setDeleteRemovedInviteeIds((prev) =>
        prev.includes(target.inviteeId!) ? prev : [...prev, target.inviteeId!],
      );
    }
    const next = groupMembers.filter((_, idx) => idx !== index);
    setGroupMembers(next);
    if (!groupIsOpen) {
      setGroupSeats(String(Math.max(1, next.length)));
    }
    setPendingRemoveMember(null);
  };

  const handleRemoveGroupMember = (index: number) => {
    const target = groupMembers[index];
    if (target?.inviteeId) {
      setPendingRemoveMember({
        index,
        name: target.name,
        inviteeId: target.inviteeId,
      });
      return;
    }
    applyMemberRemoval(index, false);
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = (groupSlug || groupName)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const seatsNum = Math.max(
      1,
      parseInt(groupSeats, 10) || 2,
      groupIsOpen ? 1 : groupMembers.length,
    );
    const maxPerRsvpNum = Math.max(1, Math.min(20, parseInt(groupMaxPerRsvp, 10) || 2));

    const res = await fetch(
      editingGroupId ? `/api/admin/groups/${editingGroupId}` : '/api/admin/groups',
      {
        method: editingGroupId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingGroupId
            ? {
                groupName,
                customMessage: groupMessage,
                reservedSeats: seatsNum,
                isOpenGroup: groupIsOpen,
                maxSeatsPerRsvp: maxPerRsvpNum,
                showGroupAttendees: groupShowAttendees,
                showGroupGiftActivity: groupShowGiftActivity,
                superGroupId: groupSuperGroupId || null,
                members: groupMembers,
                ...(deleteRemovedInviteeIds.length > 0
                  ? { deleteRemovedInviteeIds }
                  : {}),
              }
            : {
                slug: cleanSlug,
                groupName,
                customMessage: groupMessage,
                reservedSeats: seatsNum,
                isOpenGroup: groupIsOpen,
                maxSeatsPerRsvp: maxPerRsvpNum,
                showGroupAttendees: groupShowAttendees,
                showGroupGiftActivity: groupShowGiftActivity,
                superGroupId: groupSuperGroupId || null,
                members: groupMembers,
              },
        ),
      },
    );

    if (res.ok) {
      const wasEditing = Boolean(editingGroupId);
      resetGroupForm();
      await refreshDashboard();
      showToast(
        wasEditing
          ? 'Grupo familiar actualizado y sincronizado con Lista de Invitados.'
          : 'Grupo familiar creado y sincronizado con Lista de Invitados.',
      );
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'No se pudo guardar el grupo.', 'error');
    }
  };

  const handleDeleteGroup = async (id: string) => {
    if (!window.confirm('¿Eliminar este grupo de invitación?')) return;
    const res = await fetch(`/api/admin/groups/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshDashboard();
      showToast('Grupo eliminado.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const isoDate = eventDateLocal ? new Date(eventDateLocal).toISOString() : null;
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        babyName,
        parentsNames,
        themeVariant,
        balloonStyle,
        fontPreset,
        giftGratitudeNote,
        eventDate: isoDate,
        eventTimeLabel,
        locationName,
        locationAddress,
        mapsUrl,
        invitationPhrase,
        nequiNumber,
        nequiQrUrl: nequiQrUrl.trim(),
        llaveBreB: nequiNumber,
        whatsappContact,
        communalShortfallNote: shortfallNote,
      }),
    });

    if (res.ok) {
      await refreshDashboard();
      showToast('Configuración y apariencia guardadas.');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'No se pudo actualizar la configuración.');
    }
  };

  const handleTogglePoolPledgeStatus = async (
    poolId: string,
    pledgeId: string,
    currentStatus: 'pending' | 'confirmed',
  ) => {
    const nextStatus = currentStatus === 'confirmed' ? 'pending' : 'confirmed';
    const res = await fetch(`/api/admin/group-pools/${poolId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pledgeId, pledgeStatus: nextStatus }),
    });
    if (res.ok) {
      await refreshDashboard();
      showToast(nextStatus === 'confirmed' ? 'Aporte en vaquita confirmado.' : 'Aporte devuelto a pendiente.');
    }
  };

  const handleDeleteGroupPool = async (poolId: string) => {
    if (!window.confirm('¿Eliminar esta vaquita grupal y sus aportes?')) return;
    const res = await fetch(`/api/admin/group-pools/${poolId}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshDashboard();
      showToast('Vaquita grupal eliminada.');
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    const headers = [
      'Nombre',
      'Telefono',
      'Asiste',
      'CupoYaContado',
      'Adultos',
      'Ninos',
      'Acompanantes',
      'Grupo',
      'ModoRegalo',
      'NotaRegalo',
      'Dedicatoria',
      'Fecha',
    ];
    const escapeCell = (val: string | number | boolean | null) => {
      const raw = String(val ?? '');
      const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };

    const rows = data.rsvps.map((r) =>
      [
        r.guestName,
        r.guestPhone,
        r.attending ? 'Si' : 'No',
        r.alreadyRegisteredByFamily ||
        (r.attending && r.adultsCount === 0 && r.childrenCount === 0)
          ? 'Si'
          : 'No',
        r.adultsCount,
        r.childrenCount,
        r.companionsNotes,
        r.groupSlug,
        r.giftMode,
        r.customGiftNote,
        r.dedicationMessage,
        r.createdAt,
      ]
        .map(escapeCell)
        .join(','),
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'confirmaciones-baby-shower.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPeopleCsv = () => {
    if (!data) return;
    const headers = [
      'Nombre',
      'Tipo',
      'Rol',
      'Grupo',
      'Lado',
      'Origen',
      'TelefonoContacto',
      'RegistradoPor',
    ];
    const escapeCell = (val: string | number | boolean | null) => {
      const raw = String(val ?? '');
      const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const sideLabel = (side: FamilySide) =>
      side === 'dad'
        ? 'Papá'
        : side === 'mom'
          ? 'Mamá'
          : side === 'both'
            ? 'Ambos'
            : 'Sin asignar';

    const rows = attendanceReport.confirmedPeopleRows.map((p) =>
      [
        p.name,
        p.isCompanion ? 'Acompañante' : 'Titular',
        p.role === 'child' ? 'Niño/a' : 'Adulto',
        p.groupName || 'Enlace general',
        sideLabel(p.familySide),
        p.isNewViaLink ? 'Nuevo por enlace' : 'En lista / grupo',
        p.phone,
        p.registeredByName,
      ]
        .map(escapeCell)
        .join(','),
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'asistentes-persona-por-persona.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const getGroupShareUrl = (slug: string) => {
    if (typeof window === 'undefined') return `/invitacion/${slug}`;
    return `${window.location.origin}/invitacion/${slug}`;
  };

  const copyGroupLink = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(getGroupShareUrl(slug));
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      setCopiedSlug(null);
    }
  };

  const activeTheme = data?.settings.themeVariant ?? 'boy';
  const browserOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');

  React.useEffect(() => {
    if (!data?.settings) return;
    document.documentElement.dataset.theme = themeVariant;
    document.documentElement.dataset.font = fontPreset;
  }, [data?.settings, themeVariant, fontPreset]);

  return {
    authenticated,
    setAuthenticated,
    data,
    setData,
    password,
    setPassword,
    loginError,
    setLoginError,
    loggingIn,
    setLoggingIn,
    activeTab,
    setActiveTab,
    feedback,
    setFeedback,
    copiedSlug,
    setCopiedSlug,
    editingGiftId,
    setEditingGiftId,
    giftTitle,
    setGiftTitle,
    giftDescription,
    setGiftDescription,
    giftCategory,
    setGiftCategory,
    giftTargetAmount,
    setGiftTargetAmount,
    giftMaxUnits,
    setGiftMaxUnits,
    giftImageUrl,
    setGiftImageUrl,
    giftSortOrder,
    setGiftSortOrder,
    editingGroupId,
    setEditingGroupId,
    groupName,
    setGroupName,
    groupSlug,
    setGroupSlug,
    groupMessage,
    setGroupMessage,
    groupSeats,
    setGroupSeats,
    groupIsOpen,
    setGroupIsOpen,
    groupMaxPerRsvp,
    setGroupMaxPerRsvp,
    groupShowAttendees,
    setGroupShowAttendees,
    groupShowGiftActivity,
    setGroupShowGiftActivity,
    groupSuperGroupId,
    setGroupSuperGroupId,
    groupMembers,
    setGroupMembers,
    newMemberName,
    setNewMemberName,
    newMemberPhone,
    setNewMemberPhone,
    newMemberSide,
    setNewMemberSide,
    newMemberRole,
    setNewMemberRole,
    pendingRemoveMember,
    setPendingRemoveMember,
    deleteRemovedInviteeIds,
    setDeleteRemovedInviteeIds,
    editingSuperGroupId,
    setEditingSuperGroupId,
    sgName,
    setSgName,
    sgSlug,
    setSgSlug,
    sgMessage,
    setSgMessage,
    sgShareAttendees,
    setSgShareAttendees,
    sgShareGiftActivity,
    setSgShareGiftActivity,
    sgSelectedGroupIds,
    setSgSelectedGroupIds,
    savingSuperGroup,
    setSavingSuperGroup,
    groupsSuperGroupFilter,
    setGroupsSuperGroupFilter,
    guestsSuperGroupFilter,
    setGuestsSuperGroupFilter,
    guestsSubView,
    setGuestsSubView,
    rosterFilter,
    setRosterFilter,
    showOnlyDuplicates,
    setShowOnlyDuplicates,
    editingRsvpId,
    setEditingRsvpId,
    editRsvpAttending,
    setEditRsvpAttending,
    editRsvpAlreadyCounted,
    setEditRsvpAlreadyCounted,
    editRsvpAdults,
    setEditRsvpAdults,
    editRsvpChildren,
    setEditRsvpChildren,
    editRsvpGroupSlug,
    setEditRsvpGroupSlug,
    editRsvpCompanions,
    setEditRsvpCompanions,
    babyName,
    setBabyName,
    parentsNames,
    setParentsNames,
    themeVariant,
    setThemeVariant,
    balloonStyle,
    setBalloonStyle,
    fontPreset,
    setFontPreset,
    giftGratitudeNote,
    setGiftGratitudeNote,
    eventDateLocal,
    setEventDateLocal,
    eventTimeLabel,
    setEventTimeLabel,
    locationName,
    setLocationName,
    locationAddress,
    setLocationAddress,
    mapsUrl,
    setMapsUrl,
    invitationPhrase,
    setInvitationPhrase,
    nequiNumber,
    setNequiNumber,
    nequiQrUrl,
    setNequiQrUrl,
    whatsappContact,
    setWhatsappContact,
    shortfallNote,
    setShortfallNote,
    syncSettingsFields,
    refreshDashboard,
    handleLogin,
    handleLogout,
    metrics,
    duplicateReport,
    selectedGuestsSuperGroupSlugs,
    matchesGuestsSuperGroup,
    visibleRsvps,
    attendanceReport,
    filteredRoster,
    filteredConfirmedPeopleRows,
    rsvpsWithMessages,
    adminWishes,
    showToast,
    handleToggleDedicationVisibility,
    handleDeleteRsvp,
    handleMarkAlreadyCounted,
    startEditRsvp,
    handleSaveRsvpEdit,
    handleToggleContribution,
    handleDeleteContribution,
    resetGiftForm,
    startEditGift,
    handleSaveGift,
    handleDeleteGift,
    resetGroupForm,
    startEditGroup,
    resetSuperGroupForm,
    startEditSuperGroup,
    handleSaveSuperGroup,
    handleDeleteSuperGroup,
    handleAddGroupMember,
    handleAddInviteeToGroupMembers,
    handleAddManyInviteesToGroupMembers,
    applyMemberRemoval,
    handleRemoveGroupMember,
    handleSaveGroup,
    handleDeleteGroup,
    handleSaveSettings,
    handleTogglePoolPledgeStatus,
    handleDeleteGroupPool,
    handleExportCsv,
    handleExportPeopleCsv,
    getGroupShareUrl,
    copyGroupLink,
    activeTheme,
    browserOrigin,
    isLocalHost,
  };
}

export type AdminDashboardContextValue = ReturnType<typeof useAdminDashboardState>;
