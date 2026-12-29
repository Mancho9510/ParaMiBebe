'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  ExternalLink,
  Gift,
  LogOut,
  Palette,
  RefreshCw,
  Send,
  Settings,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatCop } from '@/lib/format';
import { AdminDashboardContext } from './admin/AdminDashboardContext';
import { AdminGiftsTab } from './admin/AdminGiftsTab';
import { AdminGroupFormSection } from './admin/AdminGroupFormSection';
import { AdminGroupsListAndPoolsSection } from './admin/AdminGroupsListAndPoolsSection';
import { AdminGuestsTab } from './admin/AdminGuestsTab';
import { AdminLoginView } from './admin/AdminLoginView';
import { AdminMuralTab } from './admin/AdminMuralTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';
import { AdminSuperGroupsSection } from './admin/AdminSuperGroupsSection';
import type { AdminDashboardProps, AdminTab } from './admin/constants';
import { useAdminDashboardState } from './admin/useAdminDashboardState';
import { AdminInviteesTab } from './AdminInviteesTab';

export const AdminDashboard: React.FC<AdminDashboardProps> = (props) => {
  const ctx = useAdminDashboardState(props);
  const {
    authenticated,
    data,
    setData,
    activeTab,
    setActiveTab,
    feedback,
    refreshDashboard,
    handleLogout,
    metrics,
    duplicateReport,
    attendanceReport,
    adminWishes,
    showToast,
    browserOrigin,
  } = ctx;

  if (!authenticated || !data) {
    return (
      <AdminDashboardContext.Provider value={ctx}>
        <AdminLoginView />
      </AdminDashboardContext.Provider>
    );
  }

  return (
    <AdminDashboardContext.Provider value={ctx}>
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
        {activeTab === 'guests' && <AdminGuestsTab />}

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
        {activeTab === 'mural' && <AdminMuralTab allowPdfDownload={true} />}

        {/* Tab 3: Regalos y Aportes */}
        {activeTab === 'gifts' && <AdminGiftsTab />}

        {/* Tab 3: Grupos e Invitaciones Personalizadas */}
        {activeTab === 'groups' && (
          <div className="space-y-5">
            <AdminSuperGroupsSection />
            <AdminGroupFormSection />
            <AdminGroupsListAndPoolsSection />
          </div>
        )}

        {/* Tab 4: Datos y Apariencia (Monetizable / Personalizable) */}
        {activeTab === 'settings' && <AdminSettingsTab />}
      </div>
    </main>
    </AdminDashboardContext.Provider>
  );
};
