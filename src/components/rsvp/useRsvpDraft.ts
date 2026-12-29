'use client';

import { useEffect } from 'react';
import type { DeliveryMethod, GiftMode } from '@/lib/types';
import type { CommunalCartEntry, GiftTab } from './constants';

export interface RsvpDraftData {
  step?: number;
  guestName?: string;
  guestPhone?: string;
  attending?: boolean;
  alreadyRegisteredByFamily?: boolean;
  selectedMemberIds?: string[];
  confirmDistinctGuests?: boolean;
  adultsCount?: number;
  childrenCount?: number;
  companionNames?: string[];
  extraCompanionsNote?: string;
  activeGiftTab?: GiftTab;
  communalCart?: Record<string, CommunalCartEntry>;
  individualCart?: Record<string, number>;
  includeEnvelope?: boolean;
  onlyAttendingNoGift?: boolean;
  giftMode?: GiftMode;
  selectedGiftId?: string | null;
  contributionAmount?: number;
  overflowTarget?: string;
  deliveryMethod?: DeliveryMethod;
  customGiftNote?: string;
  dedicationMessage?: string;
  publicDisplayAlias?: string;
}

export function readRsvpDraft(storageKey: string): RsvpDraftData | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const saved = JSON.parse(raw) as RsvpDraftData;
    const hasMeaningfulInput = Boolean(
      saved.guestName?.trim() ||
        saved.guestPhone?.trim() ||
        saved.dedicationMessage?.trim() ||
        saved.selectedGiftId ||
        (saved.communalCart && Object.keys(saved.communalCart).length > 0) ||
        (saved.individualCart && Object.keys(saved.individualCart).length > 0) ||
        saved.includeEnvelope ||
        saved.onlyAttendingNoGift ||
        (saved.step && saved.step > 1),
    );
    return hasMeaningfulInput ? saved : null;
  } catch {
    return null;
  }
}

export function clearRsvpDraft(storageKey: string): void {
  try {
    window.sessionStorage.removeItem(storageKey);
  } catch {
    // Ignorar si sessionStorage no está disponible
  }
}

export function useRsvpDraftSync(
  storageKey: string,
  disabled: boolean,
  payload: RsvpDraftData,
): void {
  useEffect(() => {
    if (disabled) return;
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
  }, [storageKey, disabled, payload]);
}
