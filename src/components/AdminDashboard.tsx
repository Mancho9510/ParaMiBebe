'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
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
  Plus,
  Send,
  Settings,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { formatCop } from '@/lib/format';
import type {
  AdminDashboardPayload,
  GiftCategory,
  GiftRecord,
  PublicWish,
} from '@/lib/types';
import { CloudWishesMural } from './CloudWishesMural';

interface AdminDashboardProps {
  initialAuthenticated: boolean;
  initialData: AdminDashboardPayload | null;
}

type AdminTab = 'guests' | 'mural' | 'gifts' | 'groups' | 'settings';

const PRESET_ILLUSTRATIONS = [
  { label: 'Coche Clásico', value: '/illustrations/gift-stroller.png' },
  { label: 'Cuna Colecho', value: '/illustrations/gift-crib.png' },
  { label: 'Silla de Carro', value: '/illustrations/gift-carseat.png' },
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
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Formulario de regalo (crear / editar)
  const [editingGiftId, setEditingGiftId] = useState<string | null>(null);
  const [giftTitle, setGiftTitle] = useState('');
  const [giftDescription, setGiftDescription] = useState('');
  const [giftCategory, setGiftCategory] = useState<GiftCategory>('communal');
  const [giftTargetAmount, setGiftTargetAmount] = useState('500000');
  const [giftMaxUnits, setGiftMaxUnits] = useState('1');
  const [giftImageUrl, setGiftImageUrl] = useState('/illustrations/gift-stroller.png');
  const [giftReferenceUrl, setGiftReferenceUrl] = useState('');
  const [giftSortOrder, setGiftSortOrder] = useState('1');

  // Formulario de grupo
  const [groupName, setGroupName] = useState('');
  const [groupSlug, setGroupSlug] = useState('');
  const [groupMessage, setGroupMessage] = useState('');
  const [groupSeats, setGroupSeats] = useState('2');

  // Formulario de configuración del evento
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
    const attendingRsvps = data.rsvps.filter((r) => r.attending);
    const totalAdults = attendingRsvps.reduce((s, r) => s + r.adultsCount, 0);
    const totalChildren = attendingRsvps.reduce((s, r) => s + r.childrenCount, 0);
    const totalCommitted = data.contributions.reduce((s, c) => s + c.amount, 0);
    const totalConfirmed = data.contributions
      .filter((c) => c.status === 'confirmed')
      .reduce((s, c) => s + c.amount, 0);

    return {
      familiesAttending: attendingRsvps.length,
      totalAdults,
      totalChildren,
      totalCommitted,
      totalConfirmed,
    };
  }, [data]);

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

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3500);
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
    setGiftReferenceUrl('');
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
    setGiftReferenceUrl(gift.referenceUrl || '');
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
      referenceUrl: giftReferenceUrl.trim() || null,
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

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = (groupSlug || groupName)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const res = await fetch('/api/admin/groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: cleanSlug,
        groupName,
        customMessage: groupMessage,
        reservedSeats: Math.max(1, parseInt(groupSeats, 10) || 2),
      }),
    });

    if (res.ok) {
      setGroupName('');
      setGroupSlug('');
      setGroupMessage('');
      setGroupSeats('2');
      await refreshDashboard();
      showToast('Grupo familiar creado.');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'No se pudo crear el grupo.');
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
      showToast('Configuración del evento guardada.');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'No se pudo actualizar la configuración.');
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    const headers = [
      'Nombre',
      'Telefono',
      'Asiste',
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
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm font-bold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#5e9e88]" />
            <span>{feedback}</span>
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
            { id: 'guests' as AdminTab, label: 'Invitados', icon: Users },
            {
              id: 'mural' as AdminTab,
              label: `Mural y PDF (${adminWishes.length})`,
              icon: Cloud,
            },
            { id: 'gifts' as AdminTab, label: 'Regalos y Aportes', icon: Gift },
            { id: 'groups' as AdminTab, label: 'Grupos WhatsApp', icon: Send },
            { id: 'settings' as AdminTab, label: 'Fecha y Datos', icon: Settings },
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
              <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                Confirmaciones recibidas ({data.rsvps.length})
              </h2>
              <button
                type="button"
                onClick={handleExportCsv}
                className="btn-cloud-secondary !min-h-[42px] text-xs"
              >
                <Download className="w-4 h-4 text-[#5a9fd4]" />
                <span>Exportar CSV</span>
              </button>
            </div>

            {data.rsvps.length === 0 ? (
              <p className="text-sm text-[#4e677d] py-8 text-center">
                Aún no hay confirmaciones registradas. Cuando envíes el enlace, aparecerán aquí en tiempo real.
              </p>
            ) : (
              <div className="space-y-3">
                {data.rsvps.map((rsvp) => (
                  <div
                    key={rsvp.id}
                    className="p-4 rounded-2xl bg-white border border-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#23394d]">{rsvp.guestName}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            rsvp.attending
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {rsvp.attending
                            ? rsvp.adultsCount === 0 && rsvp.childrenCount === 0
                              ? 'Asiste (cupo contado por familiar)'
                              : `Asiste (${rsvp.adultsCount}A + ${rsvp.childrenCount}N)`
                            : 'No asiste'}
                        </span>
                        {rsvp.groupSlug && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-[#3d7fb4]">
                            {rsvp.groupSlug}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-[#4e677d] tabular-nums">
                        WhatsApp: {rsvp.guestPhone}
                        {rsvp.companionsNotes ? ` · Acompañantes: ${rsvp.companionsNotes}` : ''}
                      </p>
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

                    <button
                      type="button"
                      onClick={() => handleDeleteRsvp(rsvp.id)}
                      className="btn-cloud-secondary !min-h-[40px] text-xs text-rose-700 self-end sm:self-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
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
                    Link de referencia Amazon / tienda (opcional)
                  </label>
                  <input
                    type="url"
                    value={giftReferenceUrl}
                    onChange={(e) => setGiftReferenceUrl(e.target.value)}
                    placeholder="https://www.amazon.com/..."
                    className="cloud-input"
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
                            src={gift.imageUrl}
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
              <h2 className="font-storybook text-2xl font-bold text-[#23394d]">
                Crear enlace personalizado por grupo o familia
              </h2>
              <form onSubmit={handleCreateGroup} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    Identificador URL (opcional, ej: familia-gomez)
                  </label>
                  <input
                    type="text"
                    value={groupSlug}
                    onChange={(e) => setGroupSlug(e.target.value)}
                    placeholder="familia-gomez"
                    className="cloud-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#23394d] mb-1">
                    Cupos sugeridos
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={groupSeats}
                    onChange={(e) => setGroupSeats(e.target.value)}
                    className="cloud-input tabular-nums"
                  />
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
                    placeholder="Ej: Qué alegría invitarlos a celebrar la llegada de Gabriel..."
                    className="cloud-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" className="btn-cloud-primary text-sm">
                    <Plus className="w-4 h-4" />
                    <span>Crear invitación grupal</span>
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
                const confirmedForGroup = data.rsvps
                  .filter(
                    (r) =>
                      r.attending &&
                      r.groupSlug?.toLowerCase() === grp.slug.toLowerCase(),
                  )
                  .reduce((sum, r) => sum + r.adultsCount + r.childrenCount, 0);
                return (
                  <div
                    key={grp.id}
                    className="p-4 rounded-2xl bg-white border border-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-bold text-[#23394d]">
                        {grp.groupName}{' '}
                        <span className="text-xs font-semibold text-[#6c8499]">
                          ({confirmedForGroup} / {grp.reservedSeats} cupos confirmados)
                        </span>
                      </p>
                      <p className="text-xs text-[#4e677d] mt-0.5">{grp.customMessage}</p>
                      <p className="text-[11px] font-semibold text-[#3d7fb4] mt-1 break-all">
                        /invitacion/{grp.slug}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={`/api/og/invitacion?grupo=${encodeURIComponent(grp.slug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-cloud-secondary !min-h-[40px] text-xs !px-3"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#d8a35d]" />
                        <span>Imagen</span>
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
          </div>
        )}

        {/* Tab 4: Configuración de Fecha y Lugar */}
        {activeTab === 'settings' && (
          <section className="watercolor-card p-5 space-y-4">
            <h2 className="font-storybook text-2xl font-bold text-[#23394d] flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#5a9fd4]" />
              <span>Fecha, lugar y datos de contacto</span>
            </h2>

            <form onSubmit={handleSaveSettings} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

              <div>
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
                  <span>Guardar configuración del evento</span>
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </main>
  );
};
