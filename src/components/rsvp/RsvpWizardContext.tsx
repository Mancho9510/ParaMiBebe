'use client';

import React, { createContext, useContext } from 'react';
import type { RsvpWizardContextValue } from './useRsvpWizardState';

export const RsvpWizardContext = createContext<RsvpWizardContextValue | null>(null);

export function useRsvpWizard(): RsvpWizardContextValue {
  const ctx = useContext(RsvpWizardContext);
  if (!ctx) {
    throw new Error('useRsvpWizard debe usarse dentro de RsvpWizardContext.Provider');
  }
  return ctx;
}
