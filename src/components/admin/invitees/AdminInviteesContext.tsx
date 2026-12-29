'use client';

import React, { createContext, useContext } from 'react';
import type { AdminInviteesContextValue } from './useAdminInviteesState';

export const AdminInviteesContext = createContext<AdminInviteesContextValue | null>(null);

export function useAdminInvitees(): AdminInviteesContextValue {
  const ctx = useContext(AdminInviteesContext);
  if (!ctx) {
    throw new Error('useAdminInvitees debe usarse dentro de AdminInviteesContext.Provider');
  }
  return ctx;
}
