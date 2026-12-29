'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock } from 'lucide-react';
import { useAdminDashboard } from './AdminDashboardContext';

export const AdminLoginView: React.FC = () => {
  const {
    password,
    setPassword,
    loginError,
    loggingIn,
    handleLogin,
  } = useAdminDashboard();

  return (
    <>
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
    </>
  );
};
