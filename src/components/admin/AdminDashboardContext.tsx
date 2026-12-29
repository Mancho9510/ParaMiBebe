'use client';

import React, { createContext, useContext } from 'react';
import type { AdminDashboardContextValue } from './useAdminDashboardState';

export const AdminDashboardContext = createContext<AdminDashboardContextValue | null>(null);

export function useAdminDashboard(): AdminDashboardContextValue {
  const ctx = useContext(AdminDashboardContext);
  if (!ctx) {
    throw new Error('useAdminDashboard debe usarse dentro de AdminDashboardContext.Provider');
  }
  return ctx;
}
