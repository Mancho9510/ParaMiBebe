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
  countConfirmedFamilies,
  detectAdminDuplicateWarnings,
  getEffectiveGroupSeats,
  isSeatBearingAttendance,
  namesLikelyMatch,
  parseCompanionNamesList,
} from '@/lib/family-dedup';
import { formatCop } from '@/lib/format';
import { resolveThemedImageUrl } from '@/lib/theme-assets';
import type {
  AdminDashboardPayload,
  BalloonStyle,
  FontPreset,
  GiftCategory,
  GiftRecord,
  GroupMemberRole,
  InvitationGroup,
  PrivateRsvp,
  PublicWish,
  ThemeVariant,
} from '@/lib/types';
import { AdminInviteesTab } from './AdminInviteesTab';
import { BalloonNameHeading } from './BalloonNameHeading';
import { CloudWishesMural } from './CloudWishesMural';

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
  const [groupMembers, setGroupMembers] = useState<
    Array<{ id?: string; name: string; role: GroupMemberRole }>
  >([]);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<GroupMemberRole>('adult');

  // Control y edición de invitados / cruces (Capa D)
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

  const visibleRsvps = useMemo(() => {
    if (!data) return [];
    if (!showOnlyDuplicates) return data.rsvps;
    return data.rsvps.filter(
      (r) => (duplicateReport.rsvpWarnings[r.id]?.length ?? 0) > 0,
    );
  }, [data, showOnlyDuplicates, duplicateReport]);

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
    setGroupMembers([]);
    setNewMemberName('');
    setNewMemberRole('adult');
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
    setGroupMembers((grp.members ?? []).map((m) => ({ ...m })));
    setNewMemberName('');
    setNewMemberRole('adult');
  };

  const handleAddGroupMember = () => {
    const clean = newMemberName.trim().replace(/\s+/g, ' ');
    if (clean.length < 2) return;
    const next = [...groupMembers, { name: clean, role: newMemberRole }];
    setGroupMembers(next);
    const currentSeats = parseInt(groupSeats, 10) || 0;
    if (currentSeats < next.length) {
      setGroupSeats(String(next.length));
    }
    setNewMemberName('');
  };

  const handleRemoveGroupMember = (index: number) => {
    const next = groupMembers.filter((_, idx) => idx !== index);
    setGroupMembers(next);
    if (next.length > 0) {
      setGroupSeats(String(next.length));
    }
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
                members: groupIsOpen ? [] : groupMembers,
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
                members: groupIsOpen ? [] : groupMembers,
              },
        ),
      },
    );

    if (res.ok) {
      const wasEditing = Boolean(editingGroupId);
      resetGroupForm();
      await refreshDashboard();
      showToast(wasEditing ? 'Grupo familiar actualizado.' : 'Grupo familiar creado.');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'No se pudo guardar el grupo.');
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
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'invitados-baby-shower-gabriel.csv';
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
            { id: 'guests' as AdminTab, label: 'Confirmados (RSVP)', icon: Users },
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

        {/* Tab 1: Invitados */}
        {activeTab === 'guests' && (
          <section className="watercolor-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                  Confirmaciones recibidas ({data.rsvps.length})
                </h2>
                {duplicateReport.alerts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowOnlyDuplicates((v) => !v)}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer ${
                      showOnlyDuplicates
                        ? 'bg-amber-100 border-amber-400 text-amber-950'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      {showOnlyDuplicates
                        ? 'Mostrando posibles cruces · Ver todos'
                        : `${duplicateReport.alerts.length} alerta${
                            duplicateReport.alerts.length === 1 ? '' : 's'
                          } de cruce · Filtrar`}
                    </span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                className="btn-cloud-secondary !min-h-[42px] text-xs"
              >
                <Download className="w-4 h-4 text-[#5a9fd4]" />
                <span>Exportar CSV</span>
              </button>
            </div>

            {duplicateReport.alerts.length > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200 space-y-2 text-xs text-amber-950">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Detector de posibles invitados duplicados o cruces</span>
                </p>
                <ul className="space-y-1 pl-5 list-disc text-amber-900">
                  {duplicateReport.alerts.map((alert) => (
                    <li key={alert.id}>{alert.message}</li>
                  ))}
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
                                {rsvp.groupSlug}
                              </span>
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
                            <select
                              value={editRsvpGroupSlug}
                              onChange={(e) => setEditRsvpGroupSlug(e.target.value)}
                              className="cloud-input !min-h-[38px] text-xs"
                            >
                              <option value="">Sin grupo (enlace general)</option>
                              {data.groups.map((g) => (
                                <option key={g.id} value={g.slug}>
                                  {g.groupName} ({g.slug})
                                </option>
                              ))}
                            </select>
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
          </section>
        )}

        {/* Tab 1B: Lista Preliminar Unificada y Envíos por Lotes */}
        {activeTab === 'invitees' && (
          <AdminInviteesTab
            invitees={data.invitees ?? []}
            groups={data.groups}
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
                  <select
                    value={giftCategory}
                    onChange={(e) => setGiftCategory(e.target.value as GiftCategory)}
                    className="cloud-input"
                  >
                    <option value="communal">Comunitario (Granitos de arena)</option>
                    <option value="individual">Individual (1 o varios cupos)</option>
                  </select>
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
                  <select
                    value={giftImageUrl}
                    onChange={(e) => setGiftImageUrl(e.target.value)}
                    className="cloud-input"
                  >
                    {PRESET_ILLUSTRATIONS.map((img) => (
                      <option key={img.value} value={img.value}>
                        {img.label}
                      </option>
                    ))}
                  </select>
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

                {/* Capa C: Lista nominal opcional de integrantes (solo grupos con cupos fijos) */}
                {!groupIsOpen && (
                <div className="sm:col-span-2 p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 space-y-3">
                  <div>
                    <p className="text-xs font-bold text-[#23394d]">
                      Integrantes con nombre (opcional — evita 100% los cruces)
                    </p>
                    <p className="text-[11px] text-[#4e677d]">
                      Si agregas a cada persona (ej: Papá, Mamá y niños), al abrir el enlace verán checkboxes con sus nombres y nadie podrá anotar dos veces a la misma persona.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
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
                      placeholder="Nombre del integrante (ej: Sofía Gómez)"
                      className="cloud-input !min-h-[42px] text-xs flex-1 min-w-[200px]"
                    />
                    <select
                      value={newMemberRole}
                      onChange={(e) =>
                        setNewMemberRole(e.target.value as GroupMemberRole)
                      }
                      className="cloud-input !min-h-[42px] text-xs w-32"
                    >
                      <option value="adult">Adulto</option>
                      <option value="child">Niño/a</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleAddGroupMember}
                      className="btn-cloud-secondary !min-h-[42px] text-xs !px-3.5"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#5a9fd4]" />
                      <span>Agregar</span>
                    </button>
                  </div>

                  {groupMembers.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {groupMembers.map((member, idx) => (
                        <div
                          key={member.id || `${member.name}-${idx}`}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-sky-200 text-xs text-[#23394d]"
                        >
                          <span className="font-bold">{member.name}</span>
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
                            className="px-2 py-0.5 rounded-full bg-sky-50 text-[10px] font-bold text-[#3d7fb4] cursor-pointer"
                            title="Cambiar entre Adulto y Niño/a"
                          >
                            {member.role === 'child' ? 'Niño/a' : 'Adulto'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveGroupMember(idx)}
                            aria-label={`Quitar a ${member.name}`}
                            className="text-rose-600 hover:text-rose-800 font-bold cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                )}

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
              {data.groups.map((grp) => {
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
                            const matchedRsvp =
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

                            return (
                              <span
                                key={member.id}
                                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  byFirst
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-sky-50/70 text-[#4e677d] border-sky-200'
                                }`}
                              >
                                {byFirst
                                  ? `✓ ${member.name} (por ${byFirst})`
                                  : `○ ${member.name}`}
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
                  <select
                    value={fontPreset}
                    onChange={(e) => setFontPreset(e.target.value as FontPreset)}
                    className="cloud-input text-sm"
                  >
                    <option value="fredoka">Fredoka (Redondeada, muy legible)</option>
                    <option value="baloo2">Baloo 2 (Burbuja juguetona)</option>
                  </select>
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
