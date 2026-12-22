'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  Lock,
  LogOut,
  MessageCircle,
  Palette,
  Plus,
  Send,
  Settings,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  buildUnifiedAttendanceReport,
  countConfirmedFamilies,
  detectAdminDuplicateWarnings,
  getEffectiveGroupSeats,
  isSeatBearingAttendance,
  matchRsvpToInvitee,
  namesLikelyMatch,
  normalizePhoneDigits,
  parseCompanionNamesList,
} from '@/lib/family-dedup';
import { buildWhatsappUrl, formatCop } from '@/lib/format';
import {
  buildPersonalizedInvitationMessage,
  buildReminderWhatsappMessage,
} from '@/lib/message-dispatcher';
import { resolveThemedImageUrl } from '@/lib/theme-assets';
import type {
  AdminDashboardPayload,
  BalloonStyle,
  FamilySide,
  FontPreset,
  GiftCategory,
  GiftRecord,
  GroupMemberRole,
  InvitationGroup,
  InviteeRecord,
  InviteStatus,
  PrivateRsvp,
  PublicWish,
  SuperGroup,
  ThemeVariant,
} from '@/lib/types';
import { AdminInviteesTab } from './AdminInviteesTab';
import { BalloonNameHeading } from './BalloonNameHeading';
import { CloudSelect } from './CloudSelect';
import { CloudWishesMural } from './CloudWishesMural';
import { getInviteeInitials, GroupInviteePicker } from './GroupInviteePicker';

interface AdminDashboardProps {
  initialAuthenticated: boolean;
  initialData: AdminDashboardPayload | null;
}

type AdminTab = 'guests' | 'invitees' | 'mural' | 'gifts' | 'groups' | 'settings';

const PRESET_ILLUSTRATIONS = [
  { label: 'Moisés / Coche', value: '/illustrations/gift-stroller.png' },
  { label: 'Colecho / Corral', value: '/illustrations/gift-crib.png' },
  { label: 'Silla de Carro', value: '/illustrations/gift-carseat.png' },
  { label: 'Extractor de Leche', value: '/illustrations/gift-breast-pump.png' },
  { label: 'Silla de Comer', value: '/illustrations/gift-highchair.png' },
  { label: 'Monitor de Bebé', value: '/illustrations/gift-baby-monitor.png' },
  { label: 'Esterilizador', value: '/illustrations/gift-sterilizer.png' },
  { label: 'Pañales', value: '/illustrations/gift-diapers.png' },
  { label: 'Pañitos Húmedos', value: '/illustrations/gift-wipes.png' },
  { label: 'Cuidado y Aseo', value: '/illustrations/gift-skincare.png' },
  { label: 'Bolsas de Leche', value: '/illustrations/gift-milk-bags.png' },
  { label: 'Ropita 3–12m', value: '/illustrations/gift-clothes-3m.png' },
  { label: 'Ropita 12–18m', value: '/illustrations/gift-clothes-12m.png' },
  { label: 'Cojín Lactancia', value: '/illustrations/gift-nursing-pillow.png' },
  { label: 'Termo + Dispensador', value: '/illustrations/gift-thermos-set.png' },
  { label: 'Canasta / Kit', value: '/illustrations/gift-nursery-kit.png' },
  { label: 'Sonajero Acuarela', value: '/illustrations/deco-rattle.png' },
  { label: 'Cubos Acuarela', value: '/illustrations/deco-blocks.png' },
  { label: 'Chupo Acuarela', value: '/illustrations/deco-pacifier.png' },
  { label: 'Boticas Acuarela', value: '/illustrations/deco-booties.png' },
  { label: 'Bebé en Nube', value: '/illustrations/baby-cloud.png' },
  { label: 'Cigüeña', value: '/illustrations/stork-frame-1.png' },
];

const DELIVERY_LABELS: Record<string, string> = {
  nequi_llave: 'Llave / Nequi',
  in_person: 'En persona',
  envelope: 'En sobre',
  buy_directly: 'Compra directa',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  initialAuthenticated,
  initialData,
}) => {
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

  if (!authenticated || !data) {
    return (
      <main className="min-h-[100dvh] flex items-center justify-center px-4 py-12 bg-gradient-to-b from-[#edf6fc] to-[#fbf9f4]">
        <div className="watercolor-card p-6 sm:p-8 w-full max-w-md space-y-5">
          <div className="text-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-sky-100 flex items-center justify-center mb-3">
              <Lock className="w-6 h-6 text-[#5a9fd4]" />
            </div>
            <h1 className="font-storybook text-3xl font-bold text-[#23394d]">
              Panel Privado de Papás
            </h1>
            <p className="text-sm text-[#4e677d] mt-1">
              Acceso exclusivo para Germán y Diana — aquí ven confirmaciones, teléfonos y aportes.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-bold text-[#23394d] mb-1.5"
              >
                Contraseña de acceso
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingresa la contraseña"
                className="cloud-input"
              />
            </div>

            {loginError && (
              <p className="text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="btn-cloud-primary w-full"
            >
              {loggingIn ? 'Verificando...' : 'Entrar al Panel'}
            </button>
          </form>

          <div className="text-center pt-2">
            <Link
              href="/"
              className="text-xs font-bold text-[#4e677d] hover:text-[#23394d] inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver a la invitación</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[100dvh] bg-gradient-to-b from-[#edf6fc] via-[#fbf9f4] to-[#eef6fc] px-4 py-6 sm:py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Cabecera */}
        <header className="watercolor-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-storybook text-3xl font-bold text-[#23394d]">
                Panel de Papás — {data.settings.babyName}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-[#3d7fb4]">
                {data.storageMode === 'supabase' ? 'Supabase Conectado' : 'Modo Local JSON'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#4e677d] mt-1">
              Germán & Diana · Control privado de asistentes, teléfonos, granitos de arena y grupos.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/" className="btn-cloud-secondary !min-h-[42px] text-xs">
              <ArrowLeft className="w-4 h-4" />
              <span>Ver invitación</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-cloud-secondary !min-h-[42px] text-xs"
            >
              <LogOut className="w-4 h-4 text-rose-600" />
              <span>Salir</span>
            </button>
          </div>
        </header>

        {data.migration006Pending && (
          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 flex items-start gap-3 text-xs sm:text-sm text-[#23394d]">
            <Sparkles className="w-5 h-5 text-[#5a9fd4] shrink-0 mt-0.5" />
            <div>
              <strong>Estilos guardados en respaldo local:</strong> Tu proyecto de Supabase aún no tiene las columnas de la migración <code>006</code>. Puedes cambiar tema y estilo de globos aquí sin problema (funcionarán de inmediato), y cuando subas a producción ejecuta <code>supabase/migrations/006_saas_themes_invitees_privacy_pools.sql</code> en el SQL Editor de Supabase.
            </div>
          </div>
        )}

        {data.usingDefaultPassword && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs sm:text-sm text-amber-900">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>Aviso de seguridad:</strong> Estás usando la contraseña por defecto de desarrollo (
              <code>gabriel2026</code>). Antes de publicar en Vercel, configura una contraseña propia en{' '}
              <code>ADMIN_PASSWORD</code> y un secreto largo en <code>SESSION_SECRET</code>.
            </div>
          </div>
        )}

        {feedback && (
          <div
            role={feedback.tone === 'error' ? 'alert' : 'status'}
            className={`fixed bottom-4 right-4 z-50 max-w-md p-3.5 rounded-2xl border shadow-xl text-sm font-bold flex items-center gap-2.5 ${
              feedback.tone === 'error'
                ? 'bg-rose-50 border-rose-300 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {feedback.tone === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#5e9e88] shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Métricas rápidas */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="watercolor-card p-4">
            <p className="text-xs font-bold text-[#6c8499]">Familias que asisten</p>
            <p className="text-2xl font-bold text-[#23394d] tabular-nums mt-1">
              {metrics.familiesAttending}
            </p>
          </div>
          <div className="watercolor-card p-4">
            <p className="text-xs font-bold text-[#6c8499]">Personas esperadas</p>
            <p className="text-2xl font-bold text-[#23394d] tabular-nums mt-1">
              {metrics.totalAdults + metrics.totalChildren}
              <span className="text-xs font-semibold text-[#4e677d] ml-1.5">
                ({metrics.totalAdults}A / {metrics.totalChildren}N)
              </span>
            </p>
          </div>
          <div className="watercolor-card p-4">
            <p className="text-xs font-bold text-[#6c8499]">Aportes comprometidos</p>
            <p className="text-xl sm:text-2xl font-bold text-[#3d7fb4] tabular-nums mt-1">
              {formatCop(metrics.totalCommitted)}
            </p>
          </div>
          <div className="watercolor-card p-4">
            <p className="text-xs font-bold text-[#6c8499]">Aportes confirmados</p>
            <p className="text-xl sm:text-2xl font-bold text-[#5e9e88] tabular-nums mt-1">
              {formatCop(metrics.totalConfirmed)}
            </p>
          </div>
        </div>

        {/* Navegación de pestañas */}
        <div className="flex flex-wrap gap-2">
          {[
            {
              id: 'guests' as AdminTab,
              label: `Asistentes (${attendanceReport.confirmedPeopleRows.length})`,
              icon: Users,
            },
            {
              id: 'invitees' as AdminTab,
              label: `Lista y Envíos (${data.invitees?.length ?? 0})`,
              icon: UserPlus,
            },
            {
              id: 'mural' as AdminTab,
              label: `Mural y PDF (${adminWishes.length})`,
              icon: Cloud,
            },
            { id: 'gifts' as AdminTab, label: 'Regalos y Aportes', icon: Gift },
            { id: 'groups' as AdminTab, label: 'Grupos y Vaquitas', icon: Send },
            { id: 'settings' as AdminTab, label: 'Datos y Apariencia', icon: Palette },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={
                  active
                    ? 'btn-cloud-primary !min-h-[44px] text-xs sm:text-sm'
                    : 'btn-cloud-secondary !min-h-[44px] text-xs sm:text-sm'
                }
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Invitados y Confirmaciones */}
        {activeTab === 'guests' && (
          <section className="watercolor-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-full bg-sky-50 border border-sky-200 p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setGuestsSubView('rsvps')}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      guestsSubView === 'rsvps'
                        ? 'bg-[#23394d] text-white'
                        : 'text-[#4e677d] hover:text-[#23394d]'
                    }`}
                  >
                    Confirmaciones recibidas ({data.rsvps.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuestsSubView('roster')}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      guestsSubView === 'roster'
                        ? 'bg-[#23394d] text-white'
                        : 'text-[#4e677d] hover:text-[#23394d]'
                    }`}
                  >
                    Listado de personas ({attendanceReport.rosterRows.length})
                  </button>
                </div>

                {duplicateReport.alerts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (guestsSubView !== 'rsvps') {
                        setGuestsSubView('rsvps');
                        setShowOnlyDuplicates(true);
                      } else {
                        setShowOnlyDuplicates((v) => !v);
                      }
                    }}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer ${
                      guestsSubView === 'rsvps' && showOnlyDuplicates
                        ? 'bg-amber-100 border-amber-400 text-amber-950'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      {guestsSubView === 'rsvps' && showOnlyDuplicates
                        ? 'Mostrando posibles cruces · Ver todos'
                        : `${duplicateReport.alerts.length} alerta${
                            duplicateReport.alerts.length === 1 ? '' : 's'
                          } de cruce · Filtrar`}
                    </span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportPeopleCsv}
                  className="btn-cloud-primary !min-h-[40px] text-xs !px-3.5"
                >
                  <Download className="w-4 h-4" />
                  <span>CSV Personas ({attendanceReport.confirmedPeopleRows.length})</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="btn-cloud-secondary !min-h-[40px] text-xs"
                >
                  <Download className="w-4 h-4 text-[#5a9fd4]" />
                  <span>CSV Registros</span>
                </button>
              </div>
            </div>

            {/* Resumen Papá vs Mamá */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(
                [
                  { id: 'dad' as const, label: 'Lado Papá', accent: 'border-sky-200 bg-sky-50/60' },
                  { id: 'mom' as const, label: 'Lado Mamá', accent: 'border-rose-200 bg-rose-50/50' },
                  { id: 'both' as const, label: 'Ambos lados', accent: 'border-indigo-200 bg-indigo-50/50' },
                  { id: 'unspecified' as const, label: 'Sin asignar / Enlace', accent: 'border-slate-200 bg-slate-50/70' },
                ]
              ).map((side) => {
                const counts = attendanceReport.sideSummary[side.id];
                return (
                  <div key={side.id} className={`p-3 rounded-2xl border ${side.accent}`}>
                    <p className="text-[11px] font-bold text-[#4e677d]">{side.label}</p>
                    <p className="text-lg font-bold text-[#23394d] tabular-nums mt-0.5">
                      {counts.confirmedPeopleCount} confirmadas
                    </p>
                    <p className="text-[11px] text-[#4e677d] tabular-nums">
                      {counts.invitedCount} en lista · {counts.pendingCount} pendientes
                      {side.id === 'unspecified' && attendanceReport.sideSummary.newViaLinkConfirmed > 0
                        ? ` · ${attendanceReport.sideSummary.newViaLinkConfirmed} por enlace`
                        : ''}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Filtro por Súper Grupo (Súper Familia) */}
            {(data.superGroups ?? []).length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-bold text-[#4e677d] mr-1">
                  Súper Grupo:
                </span>
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'none', label: 'Sin súper grupo' },
                  ...(data.superGroups ?? []).map((sg) => ({ id: sg.id, label: sg.name })),
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGuestsSuperGroupFilter(opt.id)}
                    className={`min-h-[32px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                      guestsSuperGroupFilter === opt.id
                        ? 'bg-[#23394d] text-white border-[#23394d]'
                        : 'bg-white text-[#4e677d] border-sky-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                {guestsSuperGroupFilter !== 'all' && (
                  <span className="text-[11px] font-semibold text-[#3d7fb4] ml-1 tabular-nums">
                    ({visibleRsvps.length} registros · {filteredConfirmedPeopleRows.length} personas confirmadas)
                  </span>
                )}
              </div>
            )}

            {guestsSubView === 'roster' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `Todos (${guestsSuperGroupFilter === 'all' ? attendanceReport.rosterRows.length : filteredRoster.length})` },
                        {
                          id: 'people',
                          label: `Confirmados persona a persona (${filteredConfirmedPeopleRows.length})`,
                        },
                        {
                          id: 'sent_pending',
                          label: `Enviados sin confirmar (${
                            attendanceReport.rosterRows.filter(
                              (i) =>
                                i.inviteStatus === 'sent' &&
                                i.rsvpStatus === 'pending' &&
                                i.hasPhone &&
                                matchesGuestsSuperGroup(i.group?.slug ?? i.rsvp?.groupSlug ?? null, i.group?.id ?? null),
                            ).length
                          })`,
                        },
                        {
                          id: 'pending',
                          label: `Sin confirmar (${
                            attendanceReport.rosterRows.filter(
                              (i) =>
                                i.rsvpStatus === 'pending' &&
                                matchesGuestsSuperGroup(i.group?.slug ?? i.rsvp?.groupSlug ?? null, i.group?.id ?? null),
                            ).length
                          })`,
                        },
                        {
                          id: 'declined',
                          label: `No asisten (${
                            attendanceReport.rosterRows.filter(
                              (i) =>
                                i.rsvpStatus === 'declined' &&
                                matchesGuestsSuperGroup(i.group?.slug ?? i.rsvp?.groupSlug ?? null, i.group?.id ?? null),
                            ).length
                          })`,
                        },
                        {
                          id: 'new_via_link',
                          label: `Nuevos por enlace (${
                            attendanceReport.rosterRows.filter(
                              (i) =>
                                i.isNewViaLink &&
                                matchesGuestsSuperGroup(i.group?.slug ?? i.rsvp?.groupSlug ?? null, i.group?.id ?? null),
                            ).length
                          })`,
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setRosterFilter(f.id)}
                        className={`min-h-[34px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                          rosterFilter === f.id
                            ? f.id === 'sent_pending'
                              ? 'bg-amber-600 text-white border-amber-600'
                              : f.id === 'people'
                                ? 'bg-[#5e9e88] text-white border-[#5e9e88]'
                                : 'bg-[#5a9fd4] text-white border-[#5a9fd4]'
                            : 'bg-white text-[#4e677d] border-sky-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('invitees')}
                    className="btn-cloud-secondary !min-h-[36px] text-xs !px-3"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#5a9fd4]" />
                    <span>Gestionar en Lista y Envíos</span>
                  </button>
                </div>

                {rosterFilter === 'people' ? (
                  filteredConfirmedPeopleRows.length === 0 ? (
                    <p className="text-sm text-[#4e677d] py-8 text-center">
                      Aún no hay asistentes confirmados para desglosar en este filtro.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {filteredConfirmedPeopleRows.map((person) => {
                        const rowWarnings =
                          duplicateReport.rsvpWarnings[person.rsvpId] ?? [];
                        return (
                          <div
                            key={person.key}
                            className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 ${
                              rowWarnings.length > 0
                                ? 'bg-amber-50/35 border-amber-300'
                                : 'bg-white border-sky-100'
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-bold text-sm text-[#23394d]">
                                {person.name}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800">
                                {person.role === 'child' ? 'Niño/a' : 'Adulto'}
                              </span>
                              {person.isCompanion && (
                                <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-semibold text-[#3d7fb4]">
                                  Acompañante de {person.registeredByName.split(' ')[0]}
                                </span>
                              )}
                              {person.groupName && (
                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-bold text-indigo-800">
                                  {person.groupName}
                                </span>
                              )}
                              {person.familySide !== 'unspecified' && (
                                <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-[#3d7fb4]">
                                  {person.familySide === 'dad'
                                    ? 'Papá'
                                    : person.familySide === 'mom'
                                      ? 'Mamá'
                                      : 'Ambos'}
                                </span>
                              )}
                              {person.isNewViaLink && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-[10px] font-bold text-amber-900">
                                  Nuevo por enlace
                                </span>
                              )}
                              {rowWarnings.length > 0 && (
                                <span
                                  title={rowWarnings.join(' · ')}
                                  className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-bold text-amber-950"
                                >
                                  Posible duplicado
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-[#4e677d] tabular-nums">
                              {person.phone}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : filteredRoster.length === 0 ? (
                  <p className="text-sm text-[#4e677d] py-8 text-center">
                    No hay invitados en este filtro todavía. Agrega contactos en &ldquo;Lista y Envíos&rdquo; o integra personas dentro de &ldquo;Grupos y Vaquitas&rdquo;.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {filteredRoster.map((item) => {
                      const inviteUrl = item.group
                        ? `${browserOrigin || ''}/invitacion/${encodeURIComponent(item.group.slug)}`
                        : browserOrigin || '';
                      const directWa =
                        item.hasPhone && item.phone && inviteUrl
                          ? buildWhatsappUrl(
                              item.phone,
                              buildPersonalizedInvitationMessage({
                                inviteeName: item.name,
                                group: item.group,
                                settings: data.settings,
                                inviteUrl,
                              }),
                            )
                          : null;
                      const reminderWa =
                        item.hasPhone &&
                        item.phone &&
                        inviteUrl &&
                        item.inviteStatus === 'sent' &&
                        item.rsvpStatus === 'pending'
                          ? buildWhatsappUrl(
                              item.phone,
                              buildReminderWhatsappMessage({
                                inviteeName: item.name,
                                group: item.group,
                                settings: data.settings,
                                inviteUrl,
                              }),
                            )
                          : null;

                      const itemWarnings = item.rsvp
                        ? duplicateReport.rsvpWarnings[item.rsvp.id] ?? []
                        : [];

                      return (
                        <div
                          key={item.key}
                          className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                            itemWarnings.length > 0
                              ? 'bg-amber-50/35 border-amber-300'
                              : 'bg-white border-sky-100'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-[#23394d]">
                                {item.name}
                              </span>
                              {item.hasPhone && item.phone ? (
                                <span className="text-xs text-[#4e677d] tabular-nums">
                                  {item.phone}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-600">
                                  Sin WhatsApp
                                </span>
                              )}
                              {item.familySide !== 'unspecified' && (
                                <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-[#3d7fb4]">
                                  {item.familySide === 'dad'
                                    ? 'Papá'
                                    : item.familySide === 'mom'
                                      ? 'Mamá'
                                      : 'Ambos'}
                                </span>
                              )}
                              {item.group && (
                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-bold text-indigo-800">
                                  Grupo: {item.group.groupName}
                                </span>
                              )}
                              {item.isNewViaLink && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-[10px] font-bold text-amber-900">
                                  Nuevo por enlace
                                </span>
                              )}
                              {item.inviteStatus && (
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-700">
                                  Envío:{' '}
                                  {item.inviteStatus === 'sent'
                                    ? 'Enviado'
                                    : item.inviteStatus === 'tested'
                                      ? 'Probado'
                                      : 'Pendiente'}
                                </span>
                              )}
                              {item.rsvpStatus === 'confirmed' && item.rsvp && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-[10px] font-bold text-emerald-800">
                                  ✓ Confirmó ({item.rsvp.adultsCount}A+{item.rsvp.childrenCount}N)
                                </span>
                              )}
                              {item.rsvpStatus === 'confirmed_by_family' && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                                  ✓ Confirmado por {item.confirmedByFirstName || 'familiar'}
                                </span>
                              )}
                              {item.rsvpStatus === 'declined' && (
                                <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[10px] font-bold text-rose-700">
                                  ✕ No asiste
                                </span>
                              )}
                              {item.rsvpStatus === 'pending' && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-800">
                                  ○ Pendiente por confirmar
                                </span>
                              )}
                              {itemWarnings.length > 0 && (
                                <span
                                  title={itemWarnings.join(' · ')}
                                  className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-bold text-amber-950"
                                >
                                  Posible duplicado
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {reminderWa && (
                              <a
                                href={reminderWa}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition-colors"
                              >
                                <Send className="w-3 h-3 text-amber-700" />
                                <span>Recordatorio WA</span>
                              </a>
                            )}
                            {directWa && (
                              <a
                                href={directWa}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                            {item.source === 'invitee' && (
                              <button
                                type="button"
                                onClick={() => setActiveTab('invitees')}
                                className="btn-cloud-secondary !min-h-[34px] text-xs !px-3"
                              >
                                Ir a envíos
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
            <>

            {duplicateReport.alerts.length > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200 space-y-2 text-xs text-amber-950">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Detector de posibles invitados duplicados o cruces</span>
                </p>
                <ul className="space-y-1.5 text-amber-900">
                  {duplicateReport.alerts.map((alert) => {
                    const badge =
                      alert.type === 'duplicate_phone'
                        ? {
                            label: 'Mismo teléfono',
                            cls: 'bg-rose-100 text-rose-800 border-rose-300',
                          }
                        : alert.type === 'cross_link'
                          ? {
                              label: 'Cruce entre enlaces',
                              cls: 'bg-amber-100 text-amber-950 border-amber-300',
                            }
                          : alert.type === 'over_capacity'
                            ? {
                                label: 'Sobrecupo',
                                cls: 'bg-rose-100 text-rose-800 border-rose-300',
                              }
                            : {
                                label: 'Nombre similar',
                                cls: 'bg-indigo-100 text-indigo-900 border-indigo-300',
                              };
                    return (
                      <li key={alert.id} className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        <span>{alert.message}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="text-[11px] text-amber-800">
                  Usa <strong>&ldquo;Ya contado (0 cupos)&rdquo;</strong> o <strong>&ldquo;Editar cupos&rdquo;</strong> en cualquier registro repetido para corregir los cupos sin borrar su regalo ni su mensaje en las nubes.
                </p>
              </div>
            )}

            {data.rsvps.length === 0 ? (
              <p className="text-sm text-[#4e677d] py-8 text-center">
                Aún no hay confirmaciones registradas. Cuando envíes el enlace, aparecerán aquí en tiempo real.
              </p>
            ) : visibleRsvps.length === 0 ? (
              <p className="text-sm text-[#4e677d] py-8 text-center">
                No hay registros con cruces pendientes.
              </p>
            ) : (
              <div className="space-y-3">
                {visibleRsvps.map((rsvp) => {
                  const warnings = duplicateReport.rsvpWarnings[rsvp.id] ?? [];
                  const seatBearing = isSeatBearingAttendance(rsvp);
                  const matchedGroupForRsvp = rsvp.groupSlug
                    ? data.groups.find(
                        (g) =>
                          g.slug.toLowerCase() === rsvp.groupSlug?.toLowerCase(),
                      )
                    : undefined;
                  const confirmedMemberNames = (rsvp.confirmedMemberIds ?? [])
                    .map(
                      (mid) =>
                        matchedGroupForRsvp?.members?.find((m) => m.id === mid)
                          ?.name,
                    )
                    .filter((n): n is string => Boolean(n));
                  const matchedInvitee = matchRsvpToInvitee(
                    rsvp,
                    data.invitees ?? [],
                    data.groups,
                  );
                  const isEditingThis = editingRsvpId === rsvp.id;

                  return (
                    <div
                      key={rsvp.id}
                      className={`p-4 rounded-2xl bg-white border space-y-3 ${
                        warnings.length > 0
                          ? 'border-amber-300 bg-amber-50/20'
                          : 'border-sky-100'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#23394d]">
                              {rsvp.guestName}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                rsvp.attending
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {rsvp.attending
                                ? !seatBearing
                                  ? 'Asiste (cupo contado por familiar)'
                                  : `Asiste (${rsvp.adultsCount}A + ${rsvp.childrenCount}N)`
                                : 'No asiste'}
                            </span>
                            {rsvp.groupSlug && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-[#3d7fb4]">
                                {matchedGroupForRsvp?.groupName ?? rsvp.groupSlug}
                              </span>
                            )}
                            {matchedInvitee ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                En lista:{' '}
                                {matchedInvitee.familySide === 'dad'
                                  ? 'Papá'
                                  : matchedInvitee.familySide === 'mom'
                                    ? 'Mamá'
                                    : matchedInvitee.familySide === 'both'
                                      ? 'Ambos'
                                      : 'Sin asignar'}
                              </span>
                            ) : (
                              !(matchedGroupForRsvp?.members ?? []).some(
                                (m) =>
                                  (rsvp.confirmedMemberIds ?? []).includes(m.id) ||
                                  (Boolean(m.phone) &&
                                    normalizePhoneDigits(m.phone!).length >= 7 &&
                                    normalizePhoneDigits(m.phone!) ===
                                      normalizePhoneDigits(rsvp.guestPhone)) ||
                                  namesLikelyMatch(m.name, rsvp.guestName),
                              ) && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-300">
                                  Nuevo por enlace
                                </span>
                              )
                            )}
                            {warnings.map((w) => (
                              <span
                                key={w}
                                className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300"
                              >
                                {w}
                              </span>
                            ))}
                          </div>
                          <p className="text-xs font-semibold text-[#4e677d] tabular-nums">
                            WhatsApp: {rsvp.guestPhone}
                            {rsvp.companionsNotes
                              ? ` · Acompañantes: ${rsvp.companionsNotes}`
                              : ''}
                          </p>
                          {confirmedMemberNames.length > 0 && (
                            <p className="text-xs text-[#3d7fb4] font-semibold">
                              Integrantes marcados: {confirmedMemberNames.join(', ')}
                            </p>
                          )}
                          {(() => {
                            const rsvpContribs = data.contributions.filter(
                              (c) => c.rsvpId === rsvp.id,
                            );
                            if (rsvpContribs.length === 0) return null;
                            const grouped = new Map<
                              string,
                              {
                                giftTitle: string;
                                category: GiftCategory;
                                count: number;
                                totalAmount: number;
                                deliveryMethod: string;
                              }
                            >();
                            for (const c of rsvpContribs) {
                              const giftObj = data.gifts.find((g) => g.id === c.giftId);
                              const category: GiftCategory = giftObj?.category ?? 'communal';
                              const key = `${c.giftId}:${c.deliveryMethod}`;
                              const existing = grouped.get(key);
                              if (existing) {
                                existing.count += 1;
                                existing.totalAmount += c.amount;
                              } else {
                                grouped.set(key, {
                                  giftTitle: giftObj?.title ?? 'Regalo',
                                  category,
                                  count: 1,
                                  totalAmount: c.amount,
                                  deliveryMethod: c.deliveryMethod,
                                });
                              }
                            }
                            return (
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {Array.from(grouped.entries()).map(([key, item]) => (
                                  <span
                                    key={key}
                                    className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 border border-sky-200 text-[#23394d] tabular-nums"
                                  >
                                    {item.category === 'individual'
                                      ? `${item.giftTitle}${item.count > 1 ? ` ×${item.count}` : ''} (${DELIVERY_LABELS[item.deliveryMethod] ?? item.deliveryMethod})`
                                      : `${item.giftTitle}: ${formatCop(item.totalAmount)} (${DELIVERY_LABELS[item.deliveryMethod] ?? item.deliveryMethod})`}
                                  </span>
                                ))}
                              </div>
                            );
                          })()}
                          {rsvp.customGiftNote && (
                            <p className="text-xs text-[#4e677d]">
                              Detalle: {rsvp.customGiftNote}
                            </p>
                          )}
                          {rsvp.dedicationMessage && (
                            <p className="text-xs italic text-[#23394d]">
                              &ldquo;{rsvp.dedicationMessage}&rdquo;
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
                          {seatBearing && (
                            <button
                              type="button"
                              onClick={() => handleMarkAlreadyCounted(rsvp.id)}
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3 text-emerald-800"
                              title="Cambiar a 0 cupos conservando regalo y dedicatoria"
                            >
                              <UserCheck className="w-3.5 h-3.5 text-[#5e9e88]" />
                              <span>Ya contado (0 cupos)</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              isEditingThis
                                ? setEditingRsvpId(null)
                                : startEditRsvp(rsvp)
                            }
                            className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#5a9fd4]" />
                            <span>{isEditingThis ? 'Cerrar' : 'Editar cupos'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRsvp(rsvp.id)}
                            className="btn-cloud-secondary !min-h-[38px] text-xs !px-3 text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </div>

                      {isEditingThis && (
                        <div className="pt-3 border-t border-sky-100 grid grid-cols-1 sm:grid-cols-4 gap-3 bg-sky-50/45 p-3 rounded-xl">
                          <div className="sm:col-span-2 flex flex-wrap items-center gap-3 text-xs">
                            <label className="inline-flex items-center gap-1.5 font-bold text-[#23394d]">
                              <input
                                type="checkbox"
                                checked={editRsvpAttending}
                                onChange={(e) => {
                                  setEditRsvpAttending(e.target.checked);
                                  if (!e.target.checked) setEditRsvpAlreadyCounted(false);
                                }}
                                className="w-4 h-4 accent-[#5a9fd4]"
                              />
                              <span>Asiste</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 font-bold text-[#3b6657]">
                              <input
                                type="checkbox"
                                checked={editRsvpAlreadyCounted}
                                onChange={(e) => {
                                  setEditRsvpAlreadyCounted(e.target.checked);
                                  if (e.target.checked) setEditRsvpAttending(true);
                                }}
                                className="w-4 h-4 accent-[#5e9e88]"
                              />
                              <span>Cupo ya contado por familiar (0 cupos)</span>
                            </label>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                              Adultos
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={15}
                              disabled={!editRsvpAttending || editRsvpAlreadyCounted}
                              value={editRsvpAlreadyCounted || !editRsvpAttending ? '0' : editRsvpAdults}
                              onChange={(e) => setEditRsvpAdults(e.target.value)}
                              className="cloud-input !min-h-[38px] text-xs tabular-nums"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                              Niños
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={15}
                              disabled={!editRsvpAttending || editRsvpAlreadyCounted}
                              value={editRsvpAlreadyCounted || !editRsvpAttending ? '0' : editRsvpChildren}
                              onChange={(e) => setEditRsvpChildren(e.target.value)}
                              className="cloud-input !min-h-[38px] text-xs tabular-nums"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                              Grupo (slug opcional)
                            </label>
                            <CloudSelect
                              size="sm"
                              value={editRsvpGroupSlug}
                              onChange={(val) => setEditRsvpGroupSlug(val)}
                              searchable={data.groups.length > 5}
                              searchPlaceholder="Buscar grupo…"
                              options={[
                                { value: '', label: 'Sin grupo (enlace general)' },
                                ...data.groups.map((g) => ({
                                  value: g.slug,
                                  label: g.groupName,
                                  description: `/invitacion/${g.slug}`,
                                })),
                              ]}
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold text-[#23394d] mb-1">
                              Acompañantes / nota
                            </label>
                            <input
                              type="text"
                              value={editRsvpCompanions}
                              onChange={(e) => setEditRsvpCompanions(e.target.value)}
                              className="cloud-input !min-h-[38px] text-xs"
                            />
                          </div>

                          <div className="sm:col-span-4 flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingRsvpId(null)}
                              className="btn-cloud-secondary !min-h-[36px] text-xs !px-3"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveRsvpEdit(rsvp.id)}
                              className="btn-cloud-primary !min-h-[36px] text-xs !px-4"
                            >
                              Guardar cupos
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            </>
            )}
          </section>
        )}

        {/* Tab 1B: Lista Preliminar Unificada y Envíos por Lotes */}
        {activeTab === 'invitees' && (
          <AdminInviteesTab
            invitees={data.invitees ?? []}
            groups={data.groups}
            superGroups={data.superGroups ?? []}
            rsvps={data.rsvps}
            settings={data.settings}
            origin={browserOrigin}
            onRefresh={refreshDashboard}
            onInviteeAdded={(created) =>
              setData((prev) =>
                prev
                  ? {
                      ...prev,
                      invitees: [
                        created,
                        ...(prev.invitees ?? []).filter((i) => i.id !== created.id),
                      ],
                    }
                  : prev,
              )
            }
            onNotice={(msg) => showToast(msg, 'success')}
            onError={(msg) => showToast(msg, 'error')}
          />
        )}

        {/* Tab 2: Mural y Descarga Exclusiva de PDF */}
        {activeTab === 'mural' && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-sky-50/90 border border-sky-200/80 text-xs sm:text-sm text-[#23394d] flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-[#5a9fd4]" />
                  <span>Descarga exclusiva para Germán y Diana</span>
                </p>
                <p className="text-[#4e677d] mt-0.5">
                  Los invitados pueden ver y mover las nubes en la página, pero solo ustedes desde este Panel de Papás pueden descargar el PDF listo para imprimir.
                </p>
              </div>
            </div>

            <CloudWishesMural
              wishes={adminWishes}
              babyName={data.settings.babyName}
              parentsNames={data.settings.parentsNames}
              themeVariant={activeTheme}
              allowPdfDownload={true}
              embedded={true}
            />

            <section className="watercolor-card p-5 space-y-3">
              <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                Detalle privado de dedicatorias ({rsvpsWithMessages.length})
              </h2>
              {rsvpsWithMessages.length === 0 ? (
                <p className="text-sm text-[#4e677d] py-4">
                  Todavía no hay mensajes escritos para Gabriel Eduardo.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {rsvpsWithMessages.map((rsvp) => {
                    const isVisible = rsvp.showDedicationPublicly !== false;
                    return (
                      <div
                        key={rsvp.id}
                        className={`p-3.5 rounded-2xl border space-y-2 ${
                          isVisible
                            ? 'bg-white border-sky-100'
                            : 'bg-slate-50/90 border-slate-200 opacity-85'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#23394d]">
                              {rsvp.guestName}
                              {rsvp.publicDisplayAlias
                                ? ` (en nube: "${rsvp.publicDisplayAlias}")`
                                : ''}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                isVisible
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {isVisible ? 'Visible en mural' : 'Oculto del mural'}
                            </span>
                          </div>
                          <span className="text-[#6c8499] tabular-nums">
                            WhatsApp: {rsvp.guestPhone}
                            {rsvp.groupSlug ? ` · ${rsvp.groupSlug}` : ''}
                          </span>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <p className="text-sm italic text-[#23394d]">
                            &ldquo;{rsvp.dedicationMessage}&rdquo;
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleDedicationVisibility(rsvp.id, isVisible)
                            }
                            className="btn-cloud-secondary !min-h-[36px] text-xs !px-3 shrink-0 self-end sm:self-center"
                          >
                            {isVisible ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5 text-amber-700" />
                                <span>Ocultar del mural</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5 text-[#5e9e88]" />
                                <span>Mostrar en mural</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Tab 3: Regalos y Aportes */}
        {activeTab === 'gifts' && (
          <div className="space-y-5">
            <section className="watercolor-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                  {editingGiftId ? 'Editar regalo' : 'Agregar nuevo regalo'}
                </h2>
                {editingGiftId && (
                  <button
                    type="button"
                    onClick={resetGiftForm}
                    className="text-xs font-bold text-[#3d7fb4] cursor-pointer"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveGift} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombre del regalo *
                  </label>
                  <input
                    type="text"
                    required
                    value={giftTitle}
                    onChange={(e) => setGiftTitle(e.target.value)}
                    placeholder="Ej: Esterilizador de Teteros"
                    className="cloud-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Tipo de regalo
                  </label>
                  <CloudSelect
                    value={giftCategory}
                    onChange={(val) => setGiftCategory(val as GiftCategory)}
                    options={[
                      { value: 'communal', label: 'Comunitario (Granitos de arena)' },
                      { value: 'individual', label: 'Individual (1 o varios cupos)' },
                    ]}
                  />
                </div>

                {giftCategory === 'individual' && (
                  <div>
                    <label className="block text-xs font-bold text-[#23394d] mb-1">
                      Cupos / unidades disponibles (ej: 6 packs de pañales)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={giftMaxUnits}
                      onChange={(e) => setGiftMaxUnits(e.target.value)}
                      className="cloud-input tabular-nums"
                    />
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Descripción tierna *
                  </label>
                  <input
                    type="text"
                    required
                    value={giftDescription}
                    onChange={(e) => setGiftDescription(e.target.value)}
                    placeholder="Para cuidar cada momento de Gabriel Eduardo..."
                    className="cloud-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Meta o precio aproximado (COP)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={giftTargetAmount}
                    onChange={(e) => setGiftTargetAmount(e.target.value)}
                    className="cloud-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Ilustración acuarela o URL
                  </label>
                  <CloudSelect
                    value={giftImageUrl}
                    onChange={(val) => setGiftImageUrl(val)}
                    searchable
                    searchPlaceholder="Buscar ilustración…"
                    options={PRESET_ILLUSTRATIONS.map((img) => ({
                      value: img.value,
                      label: img.label,
                    }))}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Orden en lista
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={giftSortOrder}
                    onChange={(e) => setGiftSortOrder(e.target.value)}
                    className="cloud-input tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2 pt-1">
                  <button type="submit" className="btn-cloud-primary text-sm">
                    <Plus className="w-4 h-4" />
                    <span>{editingGiftId ? 'Guardar cambios' : 'Agregar a la mesa de regalos'}</span>
                  </button>
                </div>
              </form>
            </section>

            {/* Lista de regalos + aportes detallados privados */}
            <section className="watercolor-card p-5 space-y-4">
              <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                Regalos y quién aportó (solo visible para papás)
              </h2>

              <div className="space-y-4">
                {data.gifts.map((gift) => {
                  const giftContributions = data.contributions.filter(
                    (c) => c.giftId === gift.id,
                  );
                  const total = giftContributions.reduce((s, c) => s + c.amount, 0);
                  return (
                    <div
                      key={gift.id}
                      className="p-4 rounded-2xl bg-white border border-sky-100 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveThemedImageUrl(gift.imageUrl, activeTheme)}
                            alt={gift.title}
                            className="w-14 h-14 object-contain rounded-xl border border-sky-100 bg-white"
                          />
                          <div>
                            <h3 className="font-bold text-[#23394d]">{gift.title}</h3>
                            <p className="text-xs text-[#4e677d] tabular-nums">
                              {gift.category === 'communal'
                                ? 'Comunitario'
                                : (gift.maxUnits ?? 1) > 1
                                  ? `Individual (${giftContributions.length}/${gift.maxUnits} cupos)`
                                  : 'Individual'}{' '}
                              · Meta: {formatCop(gift.targetAmount)} · Recaudado/Comprometido:{' '}
                              <strong>{formatCop(total)}</strong>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditGift(gift)}
                            className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGift(gift.id)}
                            className="btn-cloud-secondary !min-h-[38px] text-xs !px-3 text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </div>

                      {giftContributions.length > 0 ? (
                        <div className="space-y-2 pt-2 border-t border-sky-50">
                          {giftContributions.map((c) => (
                            <div
                              key={c.id}
                              className="p-3 rounded-xl bg-sky-50/60 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <p className="font-bold text-[#23394d]">
                                  {c.contributorName} ({c.contributorPhone})
                                </p>
                                <p className="text-[#4e677d] tabular-nums">
                                  {formatCop(c.amount)} ·{' '}
                                  {DELIVERY_LABELS[c.deliveryMethod] || c.deliveryMethod}
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleToggleContribution(c.id, c.status)}
                                  className={`min-h-[36px] px-3 rounded-full font-bold inline-flex items-center gap-1 cursor-pointer ${
                                    c.status === 'confirmed'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  {c.status === 'confirmed' ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Confirmado</span>
                                    </>
                                  ) : (
                                    <>
                                      <Clock className="w-3.5 h-3.5" />
                                      <span>Pendiente · Marcar recibido</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteContribution(c.id)}
                                  aria-label="Eliminar aporte"
                                  className="min-h-[36px] px-2.5 rounded-full bg-white border border-sky-200 text-rose-700 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[#6c8499]">
                          Sin aportes o reservas todavía.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* Tab 3: Grupos e Invitaciones Personalizadas */}
        {activeTab === 'groups' && (
          <div className="space-y-5">
            {/* Sección de Súper Grupos (Súper Familias) */}
            <section className="watercolor-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                    {editingSuperGroupId
                      ? 'Editar Súper Grupo (Súper Familia)'
                      : 'Súper Grupos (Súper Familias)'}
                  </h2>
                  <p className="text-xs text-[#4e677d]">
                    Reúne varias familias nucleares bajo un enlace único con selector de familia, vaquitas compartidas y visibilidad opcional de asistentes.
                  </p>
                </div>
                {editingSuperGroupId && (
                  <button
                    type="button"
                    onClick={resetSuperGroupForm}
                    className="text-xs font-bold text-[#3d7fb4] cursor-pointer"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveSuperGroup} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombre del súper grupo *
                  </label>
                  <input
                    type="text"
                    required
                    value={sgName}
                    onChange={(e) => setSgName(e.target.value)}
                    placeholder="Ej: Familia Reyes Grande"
                    className="cloud-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Identificador URL {editingSuperGroupId ? '(fijo)' : '(opcional, ej: familia-reyes)'}
                  </label>
                  <input
                    type="text"
                    disabled={Boolean(editingSuperGroupId)}
                    value={sgSlug}
                    onChange={(e) => setSgSlug(e.target.value)}
                    placeholder="familia-reyes"
                    className="cloud-input disabled:opacity-60"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Mensaje de bienvenida del súper grupo
                  </label>
                  <input
                    type="text"
                    value={sgMessage}
                    onChange={(e) => setSgMessage(e.target.value)}
                    placeholder="Ej: ¡Qué alegría reunir a toda la familia para celebrar juntos!"
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/80">
                  <label className="flex items-start gap-2.5 text-xs text-[#23394d] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sgShareAttendees}
                      onChange={(e) => setSgShareAttendees(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#5a9fd4]"
                    />
                    <span>
                      <strong className="block">Compartir nombres confirmados entre familias</strong>
                      <span className="text-[11px] text-[#4e677d]">
                        Solo primeros nombres y cupos, nunca teléfonos ni datos privados.
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 text-xs text-[#23394d] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sgShareGiftActivity}
                      onChange={(e) => setSgShareGiftActivity(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#5e9e88]"
                    />
                    <span>
                      <strong className="block">Compartir vaquitas y actividad de regalos</strong>
                      <span className="text-[11px] text-[#4e677d]">
                        Todas las familias hermanas ven y pueden sumarse a las mismas vaquitas.
                      </span>
                    </span>
                  </label>
                </div>

                {data.groups.length > 0 && (
                  <div className="sm:col-span-2 p-3.5 rounded-2xl bg-white border border-sky-200/80 space-y-2">
                    <p className="text-xs font-bold text-[#23394d]">
                      Familias nucleares incluidas ({sgSelectedGroupIds.length} seleccionadas):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                      {data.groups.map((grp) => {
                        const checked = sgSelectedGroupIds.includes(grp.id);
                        const otherSg =
                          grp.superGroupId && grp.superGroupId !== editingSuperGroupId
                            ? (data.superGroups ?? []).find((s) => s.id === grp.superGroupId)
                            : null;
                        return (
                          <label
                            key={grp.id}
                            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'bg-sky-50 border-[#5a9fd4] text-[#23394d] font-bold'
                                : 'bg-white border-sky-100 text-[#4e677d] hover:border-sky-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSgSelectedGroupIds((prev) =>
                                  prev.includes(grp.id)
                                    ? prev.filter((id) => id !== grp.id)
                                    : [...prev, grp.id],
                                )
                              }
                              className="w-4 h-4 accent-[#5a9fd4] shrink-0"
                            />
                            <span className="min-w-0 truncate">
                              {grp.groupName}
                              {otherSg ? ` (${otherSg.name})` : ''}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={savingSuperGroup}
                    className="btn-cloud-primary text-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {savingSuperGroup
                        ? 'Guardando…'
                        : editingSuperGroupId
                          ? 'Guardar cambios del súper grupo'
                          : 'Crear súper grupo'}
                    </span>
                  </button>
                </div>
              </form>

              {(data.superGroups ?? []).length > 0 && (
                <div className="space-y-3 pt-2 border-t border-sky-100">
                  {(data.superGroups ?? []).map((sg) => {
                    const memberGroups = data.groups.filter((g) => g.superGroupId === sg.id);
                    const memberSlugs = new Set(memberGroups.map((g) => g.slug.toLowerCase()));
                    const memberRsvps = data.rsvps.filter(
                      (r) => r.groupSlug && memberSlugs.has(r.groupSlug.toLowerCase()),
                    );
                    const memberRsvpIds = new Set(memberRsvps.map((r) => r.id));
                    const totalReserved = memberGroups.reduce(
                      (s, g) => s + (g.isOpenGroup ? 0 : getEffectiveGroupSeats(g)),
                      0,
                    );
                    const totalConfirmedSeats = memberRsvps
                      .filter(isSeatBearingAttendance)
                      .reduce((s, r) => s + r.adultsCount + r.childrenCount, 0);
                    const sgContribs = data.contributions.filter(
                      (c) => c.rsvpId && memberRsvpIds.has(c.rsvpId),
                    );
                    const totalCommitted = sgContribs.reduce((s, c) => s + c.amount, 0);
                    const totalConfirmedAmount = sgContribs
                      .filter((c) => c.status === 'confirmed')
                      .reduce((s, c) => s + c.amount, 0);
                    const url = getGroupShareUrl(sg.slug);
                    const waText = `Hola ${sg.name} 🩵☁️\n${sg.customMessage || '¡Qué alegría reunir a toda la familia!'}\n\nEntra al enlace de nuestra familia, elige tu grupo y confirma asistencia para el Baby Shower de ${data.settings.babyName}:\n${url}`;

                    return (
                      <div
                        key={sg.id}
                        className="p-4 rounded-2xl bg-sky-50/55 border border-sky-200 space-y-3"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-storybook text-xl font-bold text-[#23394d]">
                                {sg.name}
                              </p>
                              <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[10px] font-bold text-[#3d7fb4] tabular-nums">
                                {memberGroups.length} familia{memberGroups.length === 1 ? '' : 's'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[10px] font-bold text-[#23394d] tabular-nums">
                                {totalConfirmedSeats}
                                {totalReserved > 0 ? ` / ${totalReserved}` : ''} cupos conf.
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800 tabular-nums">
                                Aportes: {formatCop(totalCommitted)} ({formatCop(totalConfirmedAmount)} conf.)
                              </span>
                            </div>
                            {sg.customMessage && (
                              <p className="text-xs text-[#4e677d]">{sg.customMessage}</p>
                            )}
                            <p className="text-[11px] font-semibold text-[#3d7fb4] break-all">
                              /invitacion/{sg.slug} · /supergrupo/{sg.slug}
                            </p>
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-[#3d7fb4] border border-sky-200">
                                {sg.shareAttendees ? 'Asistentes compartidos' : 'Asistentes privados'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-[#3b6657] border border-emerald-200">
                                {sg.shareGiftActivity ? 'Vaquitas compartidas' : 'Vaquitas separadas'}
                              </span>
                              {memberGroups.map((mg) => (
                                <span
                                  key={mg.id}
                                  className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fbf5ea] text-[#6f4b1d] border border-[#e9c68a]"
                                >
                                  {mg.groupName}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditSuperGroup(sg)}
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#5a9fd4]" />
                              <span>Editar</span>
                            </button>
                            <a
                              href={`/api/og/invitacion?grupo=${encodeURIComponent(sg.slug)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-[#d8a35d]" />
                              <span>OG 1200×630</span>
                            </a>
                            <a
                              href={`/api/invitacion/tarjeta?grupo=${encodeURIComponent(sg.slug)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                            >
                              <Download className="w-3.5 h-3.5 text-[#5a9fd4]" />
                              <span>Tarjeta QR</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => copyGroupLink(sg.slug)}
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3"
                            >
                              {copiedSlug === sg.slug ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#5e9e88]" />
                                  <span>¡Copiado!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-[#5a9fd4]" />
                                  <span>Copiar link</span>
                                </>
                              )}
                            </button>
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-cloud-primary !min-h-[38px] text-xs !px-3.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Enviar WhatsApp</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteSuperGroup(sg.id)}
                              aria-label={`Eliminar súper grupo ${sg.name}`}
                              className="btn-cloud-secondary !min-h-[38px] text-xs !px-3 text-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="watercolor-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                  {editingGroupId
                    ? 'Editar grupo familiar e integrantes'
                    : 'Crear enlace personalizado por grupo o familia'}
                </h2>
                {editingGroupId && (
                  <button
                    type="button"
                    onClick={resetGroupForm}
                    className="text-xs font-bold text-[#3d7fb4] cursor-pointer"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveGroup} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombre del grupo / familia *
                  </label>
                  <input
                    type="text"
                    required
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Ej: Familia Gómez Benítez"
                    className="cloud-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Identificador URL {editingGroupId ? '(fijo)' : '(opcional, ej: familia-gomez)'}
                  </label>
                  <input
                    type="text"
                    disabled={Boolean(editingGroupId)}
                    value={groupSlug}
                    onChange={(e) => setGroupSlug(e.target.value)}
                    placeholder="familia-gomez"
                    className="cloud-input disabled:opacity-60"
                  />
                </div>
                {(data.superGroups ?? []).length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#23394d] mb-1">
                      Pertenece a Súper Grupo (opcional)
                    </label>
                    <CloudSelect
                      value={groupSuperGroupId}
                      onChange={setGroupSuperGroupId}
                      ariaLabel="Pertenece a Súper Grupo"
                      options={[
                        { value: '', label: 'Ninguno (familia independiente)' },
                        ...(data.superGroups ?? []).map((sg) => ({
                          value: sg.id,
                          label: sg.name,
                        })),
                      ]}
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Tipo de grupo / cupos
                  </label>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-[#23394d] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={groupIsOpen}
                        onChange={(e) => setGroupIsOpen(e.target.checked)}
                        className="w-4 h-4 accent-[#5a9fd4]"
                      />
                      <span>Grupo libre (sin cupos globales)</span>
                    </label>
                  </div>
                </div>

                {groupIsOpen ? (
                  <div>
                    <label className="block text-xs font-bold text-[#23394d] mb-1">
                      Máximo de personas por registro (ej: 2)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={groupMaxPerRsvp}
                      onChange={(e) => setGroupMaxPerRsvp(e.target.value)}
                      className="cloud-input tabular-nums"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-[#23394d] mb-1">
                      Cupos sugeridos (máximo estricto del grupo)
                    </label>
                    <input
                      type="number"
                      min={Math.max(1, groupMembers.length)}
                      max={20}
                      value={groupSeats}
                      onChange={(e) => setGroupSeats(e.target.value)}
                      className="cloud-input tabular-nums"
                    />
                  </div>
                )}

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80">
                  <label className="flex items-start gap-2.5 text-xs text-[#23394d] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={groupShowAttendees}
                      onChange={(e) => setGroupShowAttendees(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#5a9fd4]"
                    />
                    <span>
                      <strong className="block">Mostrar asistentes de este grupo</strong>
                      <span className="text-[11px] text-[#4e677d]">
                        Desactívalo para amigos independientes que no se conocen entre sí.
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 text-xs text-[#23394d] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={groupShowGiftActivity}
                      onChange={(e) => setGroupShowGiftActivity(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#5e9e88]"
                    />
                    <span>
                      <strong className="block">Mostrar aportes y activar Vaquita Grupal</strong>
                      <span className="text-[11px] text-[#4e677d]">
                        Actívalo para grupos que se conocen (ej. Hockey Ravens) y quieren coordinar un regalo entre varios.
                      </span>
                    </span>
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Mensaje de cariño personalizado *
                  </label>
                  <input
                    type="text"
                    required
                    value={groupMessage}
                    onChange={(e) => setGroupMessage(e.target.value)}
                    placeholder={`Ej: Qué alegría invitarlos a celebrar la llegada de ${data.settings.babyName}...`}
                    className="cloud-input"
                  />
                </div>

                {/* Integrantes con nombre + teléfono sincronizados bidireccionalmente con Lista y Envíos */}
                <div className="sm:col-span-2 p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 space-y-3">
                  <div>
                    <p className="text-xs font-bold text-[#23394d]">
                      Integrantes del grupo (sincronizados con Lista y Envíos)
                    </p>
                    <p className="text-[11px] text-[#4e677d]">
                      {groupIsOpen
                        ? 'En grupo libre, estos nombres/teléfonos NO se muestran públicamente al abrir el enlace, pero se crean automáticamente en "Lista y Envíos" para enviarles WhatsApp y ver si ya confirmaron.'
                        : 'Si agregas cada persona con su WhatsApp, aparecerán en el enlace familiar como checkboxes sin duplicarse y se sincronizarán automáticamente con "Lista y Envíos" y "Confirmaciones".'}
                    </p>
                  </div>

                  <GroupInviteePicker
                    invitees={data.invitees ?? []}
                    groups={data.groups}
                    currentGroupId={editingGroupId}
                    selectedMembers={groupMembers}
                    onAddInvitee={handleAddInviteeToGroupMembers}
                    onAddManyInvitees={handleAddManyInviteesToGroupMembers}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddGroupMember();
                        }
                      }}
                      placeholder="Nombre completo (ej: Sofía Gómez)"
                      className="cloud-input !min-h-[42px] text-xs sm:col-span-4"
                    />
                    <input
                      type="tel"
                      value={newMemberPhone}
                      onChange={(e) => setNewMemberPhone(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddGroupMember();
                        }
                      }}
                      placeholder="WhatsApp opcional (ej: 3001234567)"
                      className="cloud-input !min-h-[42px] text-xs tabular-nums sm:col-span-3"
                    />
                    <CloudSelect
                      size="sm"
                      value={newMemberSide}
                      onChange={(val) => setNewMemberSide(val as FamilySide)}
                      ariaLabel="Lado del integrante"
                      className="sm:col-span-2"
                      options={[
                        { value: 'dad', label: 'Papá' },
                        { value: 'mom', label: 'Mamá' },
                        { value: 'both', label: 'Ambos' },
                        { value: 'unspecified', label: 'Sin lado' },
                      ]}
                    />
                    <CloudSelect
                      size="sm"
                      value={newMemberRole}
                      onChange={(val) => setNewMemberRole(val as GroupMemberRole)}
                      ariaLabel="Rol del integrante"
                      className="sm:col-span-1"
                      options={[
                        { value: 'adult', label: 'Adulto' },
                        { value: 'child', label: 'Niño' },
                      ]}
                    />
                    <button
                      type="button"
                      onClick={handleAddGroupMember}
                      className="btn-cloud-secondary !min-h-[42px] text-xs !px-3 sm:col-span-2"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#5a9fd4]" />
                      <span>Agregar</span>
                    </button>
                  </div>

                  {groupMembers.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {groupMembers.map((member, idx) => {
                        const avatarTone =
                          member.familySide === 'mom'
                            ? 'bg-rose-100 text-[#a53f6a] border-rose-200'
                            : member.familySide === 'both'
                              ? 'bg-indigo-100 text-indigo-700 border-indigo-200'
                              : member.familySide === 'unspecified'
                                ? 'bg-amber-50 text-[#8a5d22] border-amber-200'
                                : 'bg-sky-100 text-[#2e6b9c] border-sky-200';
                        return (
                          <div
                            key={member.id || `${member.name}-${idx}`}
                            className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white border border-sky-200 text-xs text-[#23394d] shadow-xs transition-colors hover:border-sky-300"
                          >
                            <span
                              className={`w-6 h-6 rounded-full border text-[10px] font-bold flex items-center justify-center shrink-0 ${avatarTone}`}
                              aria-hidden="true"
                            >
                              {getInviteeInitials(member.name)}
                            </span>
                            <span className="font-bold">{member.name}</span>
                            {member.phone && (
                              <span className="text-[11px] text-[#4e677d] tabular-nums">
                                · {member.phone}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setGroupMembers((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          role: item.role === 'adult' ? 'child' : 'adult',
                                        }
                                      : item,
                                  ),
                                )
                              }
                              className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-[#3d7fb4] cursor-pointer hover:bg-sky-100"
                              title="Cambiar entre Adulto y Niño/a"
                            >
                              {member.role === 'child' ? 'Niño/a' : 'Adulto'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveGroupMember(idx)}
                              aria-label={`Quitar a ${member.name}`}
                              className="text-rose-600 hover:text-rose-800 font-bold cursor-pointer leading-none"
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {pendingRemoveMember && (
                    <div
                      role="alertdialog"
                      aria-label="Opciones para quitar integrante"
                      className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2 text-xs text-amber-950"
                    >
                      <p className="font-bold">
                        ¿Cómo deseas quitar a &ldquo;{pendingRemoveMember.name}&rdquo;?
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => applyMemberRemoval(pendingRemoveMember.index, false)}
                          className="px-3 py-1.5 rounded-full bg-white border border-amber-300 text-[#23394d] font-bold hover:bg-sky-50 cursor-pointer"
                        >
                          Solo quitar del grupo (queda en lista general)
                        </button>
                        <button
                          type="button"
                          onClick={() => applyMemberRemoval(pendingRemoveMember.index, true)}
                          className="px-3 py-1.5 rounded-full bg-rose-600 text-white font-bold hover:bg-rose-700 cursor-pointer"
                        >
                          Eliminar totalmente de la lista
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingRemoveMember(null)}
                          className="px-2.5 py-1.5 text-[#4e677d] font-semibold hover:text-[#23394d] cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <button type="submit" className="btn-cloud-primary text-sm">
                    <Plus className="w-4 h-4" />
                    <span>
                      {editingGroupId ? 'Guardar cambios del grupo' : 'Crear invitación grupal'}
                    </span>
                  </button>
                </div>
              </form>
            </section>

            <section className="watercolor-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                    Enlaces listos para enviar por WhatsApp
                  </h2>
                  <p className="text-xs text-[#4e677d]">
                    Al pegar cualquier enlace en WhatsApp, se mostrará automáticamente la tarjeta de invitación en imagen.
                  </p>
                </div>
                <a
                  href="/api/og/invitacion"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-cloud-secondary !min-h-[40px] text-xs !px-3.5"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#5a9fd4]" />
                  <span>Ver imagen general</span>
                </a>
              </div>
              {(data.superGroups ?? []).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pb-1">
                  <span className="text-[11px] font-bold text-[#4e677d] mr-1">
                    Filtrar por Súper Grupo:
                  </span>
                  {[
                    { id: 'all', label: `Todos (${data.groups.length})` },
                    {
                      id: 'none',
                      label: `Sin súper grupo (${data.groups.filter((g) => !g.superGroupId).length})`,
                    },
                    ...(data.superGroups ?? []).map((sg) => ({
                      id: sg.id,
                      label: `${sg.name} (${data.groups.filter((g) => g.superGroupId === sg.id).length})`,
                    })),
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setGroupsSuperGroupFilter(opt.id)}
                      className={`min-h-[32px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                        groupsSuperGroupFilter === opt.id
                          ? 'bg-[#23394d] text-white border-[#23394d]'
                          : 'bg-white text-[#4e677d] border-sky-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {data.groups
                .filter((grp) => {
                  if (groupsSuperGroupFilter === 'all') return true;
                  if (groupsSuperGroupFilter === 'none') return !grp.superGroupId;
                  return grp.superGroupId === groupsSuperGroupFilter;
                })
                .map((grp) => {
                const parentSuperGroup = grp.superGroupId
                  ? (data.superGroups ?? []).find((sg) => sg.id === grp.superGroupId) ?? null
                  : null;
                const url = getGroupShareUrl(grp.slug);
                const waInviteText = `Hola ${grp.groupName} 🩵☁️\n${grp.customMessage}\n\nTe invitamos al Baby Shower de nuestro bebé ${data.settings.babyName}.\nConfirma tu asistencia aquí:\n${url}`;
                const groupSeatRsvps = data.rsvps.filter(
                  (r) =>
                    isSeatBearingAttendance(r) &&
                    r.groupSlug?.toLowerCase() === grp.slug.toLowerCase(),
                );
                const confirmedForGroup = groupSeatRsvps.reduce(
                  (sum, r) => sum + r.adultsCount + r.childrenCount,
                  0,
                );
                const effectiveSeats = getEffectiveGroupSeats(grp);
                const isOverCapacity = !grp.isOpenGroup && confirmedForGroup > effectiveSeats;

                return (
                  <div
                    key={grp.id}
                    className={`p-4 rounded-2xl bg-white border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isOverCapacity ? 'border-amber-300 bg-amber-50/20' : 'border-sky-100'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-[#23394d]">
                          {grp.groupName}{' '}
                          <span className="text-xs font-semibold text-[#6c8499]">
                            {grp.isOpenGroup
                              ? `(Grupo libre · ${confirmedForGroup} confirmados · máx. ${grp.maxSeatsPerRsvp ?? 2}/registro)`
                              : `(${confirmedForGroup} / ${effectiveSeats} cupos confirmados)`}
                          </span>
                        </p>
                        {parentSuperGroup && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fbf5ea] text-[#6f4b1d] border border-[#e9c68a]">
                            Súper Familia: {parentSuperGroup.name}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-[#3d7fb4] border border-sky-200">
                          {grp.showGroupAttendees ? 'Asistentes visibles' : 'Asistentes privados'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            grp.showGroupGiftActivity
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {grp.showGroupGiftActivity ? 'Vaquita grupal activa' : 'Regalos privados'}
                        </span>
                        {isOverCapacity && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            Sobrecupo detectado
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4e677d]">{grp.customMessage}</p>
                      <p className="text-[11px] font-semibold text-[#3d7fb4] break-all">
                        /invitacion/{grp.slug}
                      </p>

                      {grp.members && grp.members.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {grp.members.map((member) => {
                            const memberDigits = member.phone
                              ? normalizePhoneDigits(member.phone)
                              : '';
                            const matchedRsvp =
                              (memberDigits.length >= 7
                                ? groupSeatRsvps.find(
                                    (r) =>
                                      normalizePhoneDigits(r.guestPhone) === memberDigits,
                                  )
                                : undefined) ??
                              groupSeatRsvps.find((r) =>
                                (r.confirmedMemberIds ?? []).includes(member.id),
                              ) ??
                              groupSeatRsvps.find((r) => {
                                if ((r.confirmedMemberIds ?? []).length > 0) return false;
                                const people = [
                                  r.guestName,
                                  ...parseCompanionNamesList(r.companionsNotes),
                                ];
                                return people.some((p) =>
                                  namesLikelyMatch(p, member.name),
                                );
                              });
                            const byFirst =
                              matchedRsvp?.guestName.trim().split(/\s+/)[0] || null;
                            const memberHasPhone = memberDigits.length >= 7 && member.phone;
                            const memberWaHref = memberHasPhone
                              ? buildWhatsappUrl(
                                  member.phone!,
                                  buildPersonalizedInvitationMessage({
                                    inviteeName: member.name,
                                    group: grp,
                                    settings: data.settings,
                                    inviteUrl: url,
                                  }),
                                )
                              : null;

                            return (
                              <span
                                key={member.id}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  byFirst
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-sky-50/70 text-[#4e677d] border-sky-200'
                                }`}
                              >
                                <span>
                                  {byFirst
                                    ? `✓ ${member.name} (por ${byFirst})`
                                    : `○ ${member.name}`}
                                  {member.phone ? ` · ${member.phone}` : ''}
                                </span>
                                {memberWaHref && (
                                  <a
                                    href={memberWaHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={`Enviar WhatsApp personal a ${member.name}`}
                                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white"
                                  >
                                    <MessageCircle className="w-2.5 h-2.5" />
                                  </a>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditGroup(grp)}
                        className="btn-cloud-secondary !min-h-[40px] text-xs !px-3"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#5a9fd4]" />
                        <span>Editar</span>
                      </button>

                      <a
                        href={`/api/og/invitacion?grupo=${encodeURIComponent(grp.slug)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-cloud-secondary !min-h-[40px] text-xs !px-3"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#d8a35d]" />
                        <span>OG 1200×630</span>
                      </a>

                      <a
                        href={`/api/invitacion/tarjeta?grupo=${encodeURIComponent(grp.slug)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-cloud-secondary !min-h-[40px] text-xs !px-3"
                      >
                        <Download className="w-3.5 h-3.5 text-[#5a9fd4]" />
                        <span>Tarjeta QR</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => copyGroupLink(grp.slug)}
                        className="btn-cloud-secondary !min-h-[40px] text-xs !px-3"
                      >
                        {copiedSlug === grp.slug ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#5e9e88]" />
                            <span>¡Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#5a9fd4]" />
                            <span>Copiar link</span>
                          </>
                        )}
                      </button>

                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(waInviteText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-cloud-primary !min-h-[40px] text-xs !px-4"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Enviar WhatsApp</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleDeleteGroup(grp.id)}
                        aria-label={`Eliminar grupo ${grp.groupName}`}
                        className="btn-cloud-secondary !min-h-[40px] text-xs !px-3 text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Supervisión de Vaquitas Grupales */}
            <section className="watercolor-card p-5 space-y-3">
              <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                Vaquitas grupales creadas ({(data.groupPools ?? []).length})
              </h2>
              {(data.groupPools ?? []).length === 0 ? (
                <p className="text-xs text-[#6c8499]">
                  Cuando un grupo con Vaquita Grupal activa cree una colecta entre compañeros, aparecerá aquí para confirmar sus aportes.
                </p>
              ) : (
                <div className="space-y-3">
                  {(data.groupPools ?? []).map((pool) => {
                    const pledges = (data.groupPoolPledges ?? []).filter(
                      (pl) => pl.poolId === pool.id,
                    );
                    const total = pledges.reduce((s, pl) => s + pl.amount, 0);
                    return (
                      <div
                        key={pool.id}
                        className="p-4 rounded-2xl bg-white border border-sky-100 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#23394d]">
                              {pool.title}{' '}
                              <span className="text-xs font-semibold text-[#3d7fb4]">
                                ({pool.groupSlug})
                              </span>
                            </p>
                            <p className="text-xs text-[#4e677d] tabular-nums">
                              Creada por {pool.createdByName} · Reunido:{' '}
                              <strong>{formatCop(total)}</strong>
                              {pool.targetAmount ? ` / ${formatCop(pool.targetAmount)}` : ' (meta libre)'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteGroupPool(pool.id)}
                            className="btn-cloud-secondary !min-h-[36px] text-xs !px-3 text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar vaquita</span>
                          </button>
                        </div>
                        {pledges.length > 0 && (
                          <div className="space-y-1.5 pt-2 border-t border-sky-50">
                            {pledges.map((pl) => (
                              <div
                                key={pl.id}
                                className="p-2.5 rounded-xl bg-sky-50/60 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <span className="font-semibold text-[#23394d] tabular-nums">
                                  {pl.memberName} ({pl.memberPhone}) · {formatCop(pl.amount)} ·{' '}
                                  {DELIVERY_LABELS[pl.deliveryMethod] || pl.deliveryMethod}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleTogglePoolPledgeStatus(pool.id, pl.id, pl.status)
                                  }
                                  className={`min-h-[32px] px-3 rounded-full font-bold cursor-pointer ${
                                    pl.status === 'confirmed'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  {pl.status === 'confirmed' ? 'Confirmado' : 'Pendiente · Confirmar'}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Tab 4: Datos y Apariencia (Monetizable / Personalizable) */}
        {activeTab === 'settings' && (
          <div className="space-y-5">
            {isLocalHost && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs sm:text-sm text-amber-950">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Nota sobre vista previa en WhatsApp desde PC:</strong>{' '}
                  WhatsApp no puede acceder a enlaces <code>localhost</code>. Cuando compartas el enlace publicado en producción (Vercel) y tengas configurada <code>NEXT_PUBLIC_SITE_URL</code>, el preview grande 1200×630 cargará automáticamente; mientras tanto puedes descargar o copiar la tarjeta vertical 1080×1350 desde la pestaña <strong>Lista y Envíos</strong>.
                </div>
              </div>
            )}

            <section className="watercolor-card p-5 space-y-5">
              <h2 className="font-storybook text-2xl font-bold text-[#23394d] flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#d8a35d]" />
                <span>Personalización de Bebé, Papás, Tema y Globos</span>
              </h2>

              <form onSubmit={handleSaveSettings} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombre completo del bebé *
                  </label>
                  <input
                    type="text"
                    required
                    value={babyName}
                    onChange={(e) => setBabyName(e.target.value)}
                    placeholder="Ej: Gabriel Eduardo Reyes Ramírez"
                    className="cloud-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombres de los papás *
                  </label>
                  <input
                    type="text"
                    required
                    value={parentsNames}
                    onChange={(e) => setParentsNames(e.target.value)}
                    placeholder="Ej: Germán Eduardo & Diana Carolina"
                    className="cloud-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Tema visual (paleta e ilustraciones)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setThemeVariant('boy')}
                      className={`min-h-[48px] px-3 rounded-2xl border text-xs font-bold cursor-pointer ${
                        themeVariant === 'boy'
                          ? 'bg-[#edf6fc] border-[#5a9fd4] text-[#23394d] ring-2 ring-[#5a9fd4]/25'
                          : 'bg-white border-sky-100 text-[#4e677d]'
                      }`}
                    >
                      Niño (Celeste Acuarela)
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeVariant('girl')}
                      className={`min-h-[48px] px-3 rounded-2xl border text-xs font-bold cursor-pointer ${
                        themeVariant === 'girl'
                          ? 'bg-[#fcecf3] border-[#d96b98] text-[#3a1f2e] ring-2 ring-[#d96b98]/25'
                          : 'bg-white border-sky-100 text-[#4e677d]'
                      }`}
                    >
                      Niña (Rosa Acuarela)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Estilo de globos del nombre del bebé
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setBalloonStyle('watercolor_bubble')}
                      className={`p-3 rounded-2xl border text-left cursor-pointer transition-all flex items-center gap-3 ${
                        balloonStyle === 'watercolor_bubble'
                          ? 'bg-sky-50/90 border-[#5a9fd4] ring-2 ring-[#5a9fd4]/25'
                          : 'bg-white border-sky-100 hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center shrink-0">
                        <img
                          src="/alphabets/watercolor/A.png"
                          alt=""
                          className="h-9 w-auto -rotate-6"
                        />
                        <img
                          src="/alphabets/watercolor/B.png"
                          alt=""
                          className="h-9 w-auto rotate-6 -ml-1"
                        />
                        <img
                          src="/alphabets/watercolor/C.png"
                          alt=""
                          className="h-9 w-auto -rotate-3 -ml-1"
                        />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#23394d]">Acuarela Burbuja</p>
                        <p className="text-[11px] text-[#4e677d]">Suave y pastel</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setBalloonStyle('foil_3d')}
                      className={`p-3 rounded-2xl border text-left cursor-pointer transition-all flex items-center gap-3 ${
                        balloonStyle === 'foil_3d'
                          ? 'bg-[#fbf5ea] border-[#d8a35d] ring-2 ring-[#d8a35d]/25'
                          : 'bg-white border-sky-100 hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center shrink-0">
                        <img
                          src="/alphabets/foil/A.png"
                          alt=""
                          className="h-9 w-auto -rotate-6"
                        />
                        <img
                          src="/alphabets/foil/B.png"
                          alt=""
                          className="h-9 w-auto rotate-6 -ml-1"
                        />
                        <img
                          src="/alphabets/foil/C.png"
                          alt=""
                          className="h-9 w-auto -rotate-3 -ml-1"
                        />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#23394d]">Globos 3D Foil</p>
                        <p className="text-[11px] text-[#4e677d]">Metálico inflado</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Vista previa interactiva instantánea del nombre */}
                <div className="sm:col-span-2 p-4 rounded-2xl bg-sky-50/55 border border-sky-200/80 text-center space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3d7fb4]">
                    Vista previa en vivo del título ({balloonStyle === 'foil_3d' ? 'Globos 3D Foil' : 'Acuarela Burbuja'})
                  </p>
                  <BalloonNameHeading
                    key={`${balloonStyle}-${themeVariant}-${babyName}`}
                    name={babyName || data.settings.babyName}
                    themeVariant={themeVariant}
                    balloonStyle={balloonStyle}
                    baseDelay={0.05}
                    compact
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Tipografía burbuja para títulos
                  </label>
                  <CloudSelect
                    value={fontPreset}
                    onChange={(val) => setFontPreset(val as FontPreset)}
                    options={[
                      { value: 'fredoka', label: 'Fredoka (Redondeada, muy legible)' },
                      { value: 'baloo2', label: 'Baloo 2 (Burbuja juguetona)' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Fecha y hora del evento (dejar vacío si sigue por definir)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="datetime-local"
                      value={eventDateLocal}
                      onChange={(e) => setEventDateLocal(e.target.value)}
                      className="cloud-input"
                    />
                    {eventDateLocal && (
                      <button
                        type="button"
                        onClick={() => setEventDateLocal('')}
                        className="btn-cloud-secondary !min-h-[48px] text-xs shrink-0"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Etiqueta de hora (ej: 3:00 p. m.)
                  </label>
                  <input
                    type="text"
                    value={eventTimeLabel}
                    onChange={(e) => setEventTimeLabel(e.target.value)}
                    className="cloud-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nombre del lugar
                  </label>
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Dirección o detalle del lugar
                  </label>
                  <input
                    type="text"
                    value={locationAddress}
                    onChange={(e) => setLocationAddress(e.target.value)}
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Link de Google Maps (opcional)
                  </label>
                  <input
                    type="url"
                    value={mapsUrl}
                    onChange={(e) => setMapsUrl(e.target.value)}
                    placeholder="https://maps.google.com/..."
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Frase principal de la invitación
                  </label>
                  <input
                    type="text"
                    value={invitationPhrase}
                    onChange={(e) => setInvitationPhrase(e.target.value)}
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Mensaje cálido y humilde sobre regalos / vaquita (se ve en la tarjeta y en la web)
                  </label>
                  <textarea
                    rows={2}
                    value={giftGratitudeNote}
                    onChange={(e) => setGiftGratitudeNote(e.target.value)}
                    className="cloud-input !min-h-[72px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nequi / Llave Bre-B
                  </label>
                  <input
                    type="text"
                    value={nequiNumber}
                    onChange={(e) => setNequiNumber(e.target.value)}
                    className="cloud-input tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    WhatsApp para recibir confirmaciones (con 57)
                  </label>
                  <input
                    type="text"
                    value={whatsappContact}
                    onChange={(e) => setWhatsappContact(e.target.value)}
                    className="cloud-input tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Imagen de código QR Nequi / Bre-B (opcional — URL https:// o /illustrations/...)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="text"
                      value={nequiQrUrl}
                      onChange={(e) => setNequiQrUrl(e.target.value)}
                      placeholder="https://... o /illustrations/qr-nequi.png"
                      className="cloud-input flex-1 min-w-[220px]"
                    />
                    {nequiQrUrl.trim() && (
                      <img
                        src={nequiQrUrl.trim()}
                        alt="Vista previa QR Nequi"
                        className="w-14 h-14 rounded-xl border border-sky-200 bg-white object-contain p-1"
                      />
                    )}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Nota cálida si un regalo comunitario no completa el 100%
                  </label>
                  <input
                    type="text"
                    value={shortfallNote}
                    onChange={(e) => setShortfallNote(e.target.value)}
                    className="cloud-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <button type="submit" className="btn-cloud-primary text-sm">
                    <Check className="w-4 h-4" />
                    <span>Guardar configuración y apariencia</span>
                  </button>
                </div>
              </form>
            </section>

            {/* Vista previa en vivo de las tarjetas generadas */}
            <section className="watercolor-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-storybook text-2xl font-bold text-[#23394d] flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-[#5a9fd4]" />
                    <span>Vista previa de imágenes (sin puntos suspensivos)</span>
                  </h3>
                  <p className="text-xs text-[#4e677d]">
                    Guarda los cambios arriba para refrescar estas previsualizaciones en vivo.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#23394d]">
                    1. Vista previa de enlace Open Graph (1200×630)
                  </p>
                  <div className="rounded-2xl overflow-hidden border border-sky-200 bg-white shadow-sm">
                    <img
                      src={`/api/og/invitacion?theme=${encodeURIComponent(themeVariant)}&balloon=${encodeURIComponent(balloonStyle)}&font=${encodeURIComponent(fontPreset)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                      alt="Vista previa Open Graph 1200x630"
                      className="w-full h-auto block"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#23394d]">
                    2. Tarjeta completa adjuntable con QR (1080×1350)
                  </p>
                  <div className="max-w-[260px] rounded-2xl overflow-hidden border border-sky-200 bg-white shadow-sm">
                    <img
                      src={`/api/invitacion/tarjeta?theme=${encodeURIComponent(themeVariant)}&balloon=${encodeURIComponent(balloonStyle)}&font=${encodeURIComponent(fontPreset)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                      alt="Vista previa Tarjeta completa 1080x1350"
                      className="w-full h-auto block"
                    />
                  </div>
                  <a
                    href={`/api/invitacion/tarjeta?download=1&theme=${encodeURIComponent(themeVariant)}&balloon=${encodeURIComponent(balloonStyle)}&font=${encodeURIComponent(fontPreset)}&v=${encodeURIComponent(data.settings.updatedAt)}`}
                    className="btn-cloud-secondary !min-h-[38px] text-xs inline-flex"
                  >
                    <Download className="w-3.5 h-3.5 text-[#5a9fd4]" />
                    <span>Descargar tarjeta general PNG</span>
                  </a>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
};
