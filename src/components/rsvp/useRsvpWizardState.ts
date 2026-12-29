'use client';

import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  findClientNameOverlaps,
  namesLikelyMatch,
  normalizePersonName,
  normalizePhoneDigits,
} from '@/lib/family-dedup';
import { formatCop } from '@/lib/format';
import { getShortBabyName } from '@/lib/theme-assets';
import type {
  CommunalAllocationResult,
  DeliveryMethod,
  FamilyConflictCode,
  GiftMode,
  GuestEditableContribution,
  GuestEditableRsvp,
  PublicGift,
  RsvpLookupResult,
} from '@/lib/types';
import { MY_RSVP_STORAGE_KEY } from '../BabyShowerExperience';
import {
  MAX_BASKET_ITEMS,
  STEPS,
  type CommunalCartEntry,
  type GiftTab,
  type RsvpWizardProps,
} from './constants';
import { clearRsvpDraft, readRsvpDraft, useRsvpDraftSync } from './useRsvpDraft';

export function useRsvpWizardState({
  initialData,
  startInLookupMode = false,
  onGuestSessionSaved,
  isTransitioning,
  onCloudTransition,
  onRefreshData,
  onBackToIntro,
  onViewMural,
}: RsvpWizardProps) {
  const { settings, group, gifts } = initialData;
  const themeVariant = settings.themeVariant ?? 'boy';
  const shortBabyName = getShortBabyName(settings.babyName);

  const [step, setStep] = useState(1);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [attending, setAttending] = useState(true);
  const [alreadyRegisteredByFamily, setAlreadyRegisteredByFamily] = useState(false);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [confirmDistinctGuests, setConfirmDistinctGuests] = useState(false);
  const [adultsCount, setAdultsCount] = useState(1);
  const [childrenCount, setChildrenCount] = useState(0);
  const [companionNames, setCompanionNames] = useState<string[]>([]);
  const [extraCompanionsNote, setExtraCompanionsNote] = useState('');

  const [activeGiftTab, setActiveGiftTab] = useState<GiftTab>('communal');
  const [communalCart, setCommunalCart] = useState<Record<string, CommunalCartEntry>>({});
  const [individualCart, setIndividualCart] = useState<Record<string, number>>({});
  const [includeEnvelope, setIncludeEnvelope] = useState(false);
  const [customGiftNote, setCustomGiftNote] = useState('');
  const [onlyAttendingNoGift, setOnlyAttendingNoGift] = useState(false);

  const [dedicationMessage, setDedicationMessage] = useState('');
  const [publicDisplayAlias, setPublicDisplayAlias] = useState('');
  const [websiteTrap, setWebsiteTrap] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );
  const [draftRestored, setDraftRestored] = useState(false);
  const [phoneDuplicate, setPhoneDuplicate] = useState<{
    scope: 'same_group' | 'other_link';
    matchedByFirstName: string | null;
  } | null>(null);
  const [phoneMatchedMemberId, setPhoneMatchedMemberId] = useState<string | null>(null);
  const [checkingPhoneDuplicate, setCheckingPhoneDuplicate] = useState(false);

  // Estado para invitados que regresan ("Mi Inscripción") y auto-edición segura
  const [savedToken, setSavedToken] = useState<string | null>(null);
  const [recognizedRsvp, setRecognizedRsvp] = useState<GuestEditableRsvp | null>(null);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [editingRsvp, setEditingRsvp] = useState<GuestEditableRsvp | null>(null);
  const [showLookupPanel, setShowLookupPanel] = useState(false);
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupName, setLookupName] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupNotice, setLookupNotice] = useState<{
    type: 'confirmed_by_family' | 'not_found';
    message: string;
  } | null>(null);
  const [phoneLookupResult, setPhoneLookupResult] = useState<RsvpLookupResult | null>(null);

  const draftStorageKey = `gabriel_rsvp_draft_v1:${group?.slug || 'general'}`;


  useEffect(() => {
    const saved = readRsvpDraft(draftStorageKey);
    if (!saved) return;
    if (typeof saved.step === 'number' && saved.step >= 1 && saved.step <= 4) {
      setStep(saved.step);
    }
    if (typeof saved.guestName === 'string') setGuestName(saved.guestName);
    if (typeof saved.guestPhone === 'string') setGuestPhone(saved.guestPhone);
    if (typeof saved.attending === 'boolean') setAttending(saved.attending);
    if (typeof saved.alreadyRegisteredByFamily === 'boolean') {
      setAlreadyRegisteredByFamily(saved.alreadyRegisteredByFamily);
    }
    if (Array.isArray(saved.selectedMemberIds)) {
      setSelectedMemberIds(saved.selectedMemberIds);
    }
    if (typeof saved.confirmDistinctGuests === 'boolean') {
      setConfirmDistinctGuests(saved.confirmDistinctGuests);
    }
    if (typeof saved.adultsCount === 'number') setAdultsCount(saved.adultsCount);
    if (typeof saved.childrenCount === 'number') setChildrenCount(saved.childrenCount);
    if (Array.isArray(saved.companionNames)) setCompanionNames(saved.companionNames);
    if (typeof saved.extraCompanionsNote === 'string') {
      setExtraCompanionsNote(saved.extraCompanionsNote);
    }
    if (saved.activeGiftTab) {
      setActiveGiftTab(saved.activeGiftTab);
    } else if (saved.giftMode && saved.giftMode !== 'none') {
      setActiveGiftTab(saved.giftMode);
    }
    if (saved.communalCart && typeof saved.communalCart === 'object') {
      setCommunalCart(saved.communalCart);
    } else if (saved.giftMode === 'communal' && saved.selectedGiftId) {
      setCommunalCart({
        [saved.selectedGiftId]: {
          amount: typeof saved.contributionAmount === 'number' ? saved.contributionAmount : 100000,
          deliveryMethod: saved.deliveryMethod ?? 'nequi_llave',
          overflowTarget: typeof saved.overflowTarget === 'string' ? saved.overflowTarget : 'envelope',
        },
      });
    }
    if (saved.individualCart && typeof saved.individualCart === 'object') {
      setIndividualCart(saved.individualCart);
    } else if (saved.giftMode === 'individual' && saved.selectedGiftId) {
      setIndividualCart({ [saved.selectedGiftId]: 1 });
    }
    if (typeof saved.includeEnvelope === 'boolean') {
      setIncludeEnvelope(saved.includeEnvelope);
    } else if (saved.giftMode === 'envelope') {
      setIncludeEnvelope(true);
    }
    if (typeof saved.onlyAttendingNoGift === 'boolean') {
      setOnlyAttendingNoGift(saved.onlyAttendingNoGift);
    } else if (saved.giftMode === 'none') {
      setOnlyAttendingNoGift(true);
    }
    if (typeof saved.customGiftNote === 'string') setCustomGiftNote(saved.customGiftNote);
    if (typeof saved.dedicationMessage === 'string') {
      setDedicationMessage(saved.dedicationMessage);
    }
    if (typeof saved.publicDisplayAlias === 'string') {
      setPublicDisplayAlias(saved.publicDisplayAlias);
    }
    setDraftRestored(true);
  }, [draftStorageKey]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [groupConflict, setGroupConflict] = useState<{
    code: FamilyConflictCode;
    message: string;
    matchedNames?: string[];
    matchedByFirstName?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    giftTitle: string | null;
    allocations: CommunalAllocationResult[];
    overflowToEnvelope: number;
    includeEnvelope: boolean;
    customGiftNote: string;
    hasNequiPayment: boolean;
    isEditSuccess?: boolean;
    confirmedContributions?: GuestEditableContribution[];
  } | null>(null);
  const [copiedNequi, setCopiedNequi] = useState(false);
  const [communalFilter, setCommunalFilter] = useState<
    'all' | 'available' | 'almost' | 'care' | 'travel'
  >('all');
  const [individualFilter, setIndividualFilter] = useState<
    'all' | 'available' | 'multi' | 'care' | 'play'
  >('all');

  const persistGuestSession = (
    rsvpId: string,
    token: string,
    fullName: string,
    slug: string | null,
  ) => {
    const firstName = fullName.trim().split(/\s+/)[0] || fullName.trim() || 'Invitado';
    setSavedToken(token);
    try {
      window.localStorage.setItem(
        MY_RSVP_STORAGE_KEY,
        JSON.stringify({
          rsvpId,
          guestToken: token,
          firstName,
          groupSlug: slug,
          updatedAt: new Date().toISOString(),
        }),
      );
    } catch {
      // Ignorar si localStorage no está disponible
    }
    onGuestSessionSaved?.({ firstName });
  };

  const clearStoredGuestSession = () => {
    setSavedToken(null);
    setRecognizedRsvp(null);
    try {
      window.localStorage.removeItem(MY_RSVP_STORAGE_KEY);
    } catch {
      // Ignorar
    }
    onGuestSessionSaved?.(null);
  };

  const enterEditMode = (rsvp: GuestEditableRsvp, token: string) => {
    persistGuestSession(rsvp.id, token, rsvp.guestName, rsvp.groupSlug);
    setRecognizedRsvp(rsvp);
    setEditingRsvp(rsvp);
    setIsEditingExisting(true);
    setSubmittedResult(null);
    setShowLookupPanel(false);
    setLookupError(null);
    setLookupNotice(null);
    setErrorMsg(null);
    setGroupConflict(null);
    setDraftRestored(false);

    setGuestName(rsvp.guestName);
    setIncludeEnvelope(Boolean(rsvp.includeEnvelope));
    setCustomGiftNote(rsvp.customGiftNote ?? '');
    setDedicationMessage(rsvp.dedicationMessage ?? '');
    setPublicDisplayAlias(rsvp.publicDisplayAlias ?? '');
    setOnlyAttendingNoGift(false);

    const nextCommunal: Record<string, CommunalCartEntry> = {};
    const nextIndividual: Record<string, number> = {};
    for (const c of rsvp.pendingContributions) {
      if (c.category === 'individual') {
        nextIndividual[c.giftId] = (nextIndividual[c.giftId] ?? 0) + 1;
      } else {
        const existing = nextCommunal[c.giftId];
        nextCommunal[c.giftId] = {
          amount: (existing?.amount ?? 0) + Math.max(0, Number(c.amount) || 0),
          deliveryMethod: existing?.deliveryMethod ?? c.deliveryMethod ?? 'nequi_llave',
          overflowTarget: 'envelope',
        };
      }
    }
    setCommunalCart(nextCommunal);
    setIndividualCart(nextIndividual);
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const exitEditMode = () => {
    setIsEditingExisting(false);
    setEditingRsvp(null);
    setSubmittedResult(null);
    setErrorMsg(null);
    setGroupConflict(null);
    setStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Auto-reconocimiento silencioso del invitado en el mismo dispositivo via token HMAC
  useEffect(() => {
    let cancelled = false;
    let storedToken = '';
    try {
      const raw = window.localStorage.getItem(MY_RSVP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { guestToken?: string };
        if (parsed.guestToken) storedToken = parsed.guestToken;
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }

    if (!storedToken) {
      if (startInLookupMode) {
        setShowLookupPanel(true);
      }
      return;
    }

    (async () => {
      try {
        const res = await fetch('/api/public/rsvp/lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ guestToken: storedToken }),
        });
        if (!res.ok) {
          if (!cancelled && startInLookupMode) setShowLookupPanel(true);
          return;
        }
        const data = (await res.json()) as RsvpLookupResult;
        if (cancelled) return;
        if (data.found && data.matchType === 'own_rsvp' && data.rsvp && data.guestToken) {
          setRecognizedRsvp(data.rsvp);
          persistGuestSession(
            data.rsvp.id,
            data.guestToken,
            data.rsvp.guestName,
            data.rsvp.groupSlug,
          );
          if (startInLookupMode) {
            enterEditMode(data.rsvp, data.guestToken);
          }
        } else {
          clearStoredGuestSession();
          if (startInLookupMode) setShowLookupPanel(true);
        }
      } catch {
        if (!cancelled && startInLookupMode) setShowLookupPanel(true);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startInLookupMode]);

  const runRsvpLookup = async (phoneValue: string, nameValue: string) => {
    setLookupError(null);
    setLookupNotice(null);
    const digits = normalizePhoneDigits(phoneValue);
    if (digits.length < 7) {
      setLookupError('Escribe un número de WhatsApp válido (ej: 3001234567).');
      return;
    }
    setLookupLoading(true);
    try {
      const res = await fetch('/api/public/rsvp/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestPhone: phoneValue.trim(),
          guestName: nameValue.trim() || undefined,
          groupSlug: group?.slug ?? null,
        }),
      });
      const data = (await res.json()) as RsvpLookupResult & { error?: string };
      if (!res.ok) {
        setLookupError(data.error || 'No pudimos consultar tu inscripción. Intenta de nuevo.');
        return;
      }
      if (!data.found) {
        setLookupNotice({
          type: 'not_found',
          message:
            'No encontramos una inscripción registrada con ese número de WhatsApp. Puedes llenar tus datos normalmente.',
        });
        return;
      }
      if (data.matchType === 'confirmed_by_family') {
        setLookupNotice({
          type: 'confirmed_by_family',
          message: data.confirmedByFirstName
            ? `Tu cupo ya fue anotado por ${data.confirmedByFirstName}. Si deseas elegir un regalo aparte o dejar tu propio mensaje sin duplicar cupos, continúa como "Ya me anotó un familiar".`
            : 'Tu número aparece en una invitación ya confirmada por un familiar. Puedes dejar tu propio regalo o mensaje eligiendo "Ya me anotó un familiar" (0 cupos extra).',
        });
        return;
      }
      if (data.requiresNameVerification || !data.rsvp || !data.guestToken) {
        setLookupError(
          '¡Encontramos una inscripción con ese número! Por privacidad, escribe el nombre completo con el que te inscribiste para abrir y cambiar tus regalos.',
        );
        return;
      }
      enterEditMode(data.rsvp, data.guestToken);
    } catch {
      setLookupError('Error de conexión al buscar tu inscripción.');
    } finally {
      setLookupLoading(false);
    }
  };


  const draftPayload = useMemo(
    () => ({
      step,
      guestName,
      guestPhone,
      attending,
      alreadyRegisteredByFamily,
      selectedMemberIds,
      confirmDistinctGuests,
      adultsCount,
      childrenCount,
      companionNames,
      extraCompanionsNote,
      activeGiftTab,
      communalCart,
      individualCart,
      includeEnvelope,
      onlyAttendingNoGift,
      customGiftNote,
      dedicationMessage,
      publicDisplayAlias,
    }),
    [
      step,
      guestName,
      guestPhone,
      attending,
      alreadyRegisteredByFamily,
      selectedMemberIds,
      confirmDistinctGuests,
      adultsCount,
      childrenCount,
      companionNames,
      extraCompanionsNote,
      activeGiftTab,
      communalCart,
      individualCart,
      includeEnvelope,
      onlyAttendingNoGift,
      customGiftNote,
      dedicationMessage,
      publicDisplayAlias,
    ],
  );
  useRsvpDraftSync(draftStorageKey, Boolean(submittedResult || isEditingExisting), draftPayload);

  const clearDraftAndReset = () => {
    try {
      window.sessionStorage.removeItem(draftStorageKey);
    } catch {
      // Ignorar
    }
    setStep(1);
    setGuestName('');
    setGuestPhone('');
    setAttending(true);
    setAlreadyRegisteredByFamily(false);
    setSelectedMemberIds([]);
    setConfirmDistinctGuests(false);
    setAdultsCount(1);
    setChildrenCount(0);
    setCompanionNames([]);
    setExtraCompanionsNote('');
    setActiveGiftTab('communal');
    setCommunalCart({});
    setIndividualCart({});
    setIncludeEnvelope(false);
    setOnlyAttendingNoGift(false);
    setCustomGiftNote('');
    setDedicationMessage('');
    setPublicDisplayAlias('');
    setErrorMsg(null);
    setGroupConflict(null);
    setPhoneDuplicate(null);
    setPhoneLookupResult(null);
    setPhoneMatchedMemberId(null);
    setCheckingPhoneDuplicate(false);
    setDraftRestored(false);
    setIsEditingExisting(false);
    setEditingRsvp(null);
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      setIdempotencyKey(crypto.randomUUID());
    }
  };

  const handleRegisterAnother = async () => {
    onCloudTransition(() => {
      setSubmittedResult(null);
      clearDraftAndReset();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    await onRefreshData();
  };

  // En modo edición descontamos SOLO los aportes pendientes del propio invitado para permitir
  // ajustar o reducir regalos que estaban al 100% gracias a su propio registro pendiente.
  const effectiveGifts: PublicGift[] = useMemo(() => {
    if (!isEditingExisting || !editingRsvp || editingRsvp.pendingContributions.length === 0) {
      return gifts;
    }
    const ownPendingAmount = new Map<string, number>();
    const ownPendingUnits = new Map<string, number>();
    for (const c of editingRsvp.pendingContributions) {
      if (c.category === 'individual') {
        ownPendingUnits.set(c.giftId, (ownPendingUnits.get(c.giftId) ?? 0) + 1);
      } else {
        ownPendingAmount.set(
          c.giftId,
          (ownPendingAmount.get(c.giftId) ?? 0) + Math.max(0, Number(c.amount) || 0),
        );
      }
    }

    return gifts.map((g) => {
      if (g.category === 'individual') {
        const subtract = ownPendingUnits.get(g.id) ?? 0;
        if (subtract === 0) return g;
        const maxUnits = Math.max(1, g.maxUnits ?? 1);
        const reservedUnits = Math.max(0, g.reservedUnits - subtract);
        const remainingUnits = Math.max(0, maxUnits - reservedUnits);
        const clamped = Math.min(maxUnits, reservedUnits);
        return {
          ...g,
          reservedUnits,
          remainingUnits,
          collectedAmount: clamped * g.targetAmount,
          remainingAmount: remainingUnits * g.targetAmount,
          progressPercent: Math.min(100, Math.round((reservedUnits / maxUnits) * 100)),
          isReserved: reservedUnits >= maxUnits,
        };
      }
      const subtract = ownPendingAmount.get(g.id) ?? 0;
      if (subtract === 0) return g;
      const collectedAmount = Math.max(0, g.collectedAmount - subtract);
      const remainingAmount = Math.max(0, g.targetAmount - collectedAmount);
      const safeTarget = Math.max(1, g.targetAmount || 1);
      return {
        ...g,
        collectedAmount,
        remainingAmount,
        progressPercent: Math.min(100, Math.round((collectedAmount / safeTarget) * 100)),
        isReserved: g.targetAmount > 0 && collectedAmount >= g.targetAmount,
      };
    });
  }, [gifts, isEditingExisting, editingRsvp]);

  // Orden inteligente: primero los regalos disponibles y al final los completados al 100%
  const communalGifts = useMemo(
    () =>
      effectiveGifts
        .filter((g) => g.category === 'communal')
        .sort((a, b) => {
          const aFull = a.targetAmount > 0 && a.remainingAmount <= 0 ? 1 : 0;
          const bFull = b.targetAmount > 0 && b.remainingAmount <= 0 ? 1 : 0;
          if (aFull !== bFull) return aFull - bFull;
          return a.sortOrder - b.sortOrder;
        }),
    [effectiveGifts],
  );
  const individualGifts = useMemo(
    () =>
      effectiveGifts
        .filter((g) => g.category === 'individual')
        .sort((a, b) => {
          const aDone = a.isReserved ? 1 : 0;
          const bDone = b.isReserved ? 1 : 0;
          if (aDone !== bDone) return aDone - bDone;
          return a.sortOrder - b.sortOrder;
        }),
    [effectiveGifts],
  );

  const filteredCommunalGifts = useMemo(() => {
    return communalGifts.filter((g) => {
      const isFull = g.targetAmount > 0 && g.remainingAmount <= 0;
      if (communalFilter === 'available') return !isFull;
      if (communalFilter === 'almost') return !isFull && g.progressPercent >= 50;
      if (communalFilter === 'care') {
        return /extractor|esterilizador|monitor|portabeb|baño|salud/i.test(
          `${g.title} ${g.description}`,
        );
      }
      if (communalFilter === 'travel') {
        return /coche|cuna|silla|paseo|carro/i.test(`${g.title} ${g.description}`);
      }
      return true;
    });
  }, [communalGifts, communalFilter]);

  const filteredIndividualGifts = useMemo(() => {
    return individualGifts.filter((g) => {
      if (individualFilter === 'available') return !g.isReserved;
      if (individualFilter === 'multi') return g.maxUnits > 1;
      if (individualFilter === 'care') {
        return /tetero|pañal|pañito|leche|baño|salud|canasta|sábanas/i.test(
          `${g.title} ${g.description}`,
        );
      }
      if (individualFilter === 'play') {
        return /gimnasio|juguete|estimulaci/i.test(`${g.title} ${g.description}`);
      }
      return true;
    });
  }, [individualGifts, individualFilter]);

  const basketSummary = useMemo(() => {
    const giftById = new Map(effectiveGifts.map((g) => [g.id, g]));
    const selectedCommunalIds = new Set(Object.keys(communalCart));

    const communalItems: Array<{
      gift: (typeof gifts)[number];
      requestedAmount: number;
      primaryAmount: number;
      deliveryMethod: DeliveryMethod;
      overflowTarget: string;
      overflowAllocations: CommunalAllocationResult[];
      overflowToEnvelope: number;
    }> = [];

    const overflowByGiftId = new Map<string, { giftTitle: string; amount: number }>();
    let totalOverflowToEnvelope = 0;

    for (const [giftId, entry] of Object.entries(communalCart)) {
      const gift = giftById.get(giftId);
      if (!gift || gift.category !== 'communal' || gift.remainingAmount <= 0) continue;
      const requestedAmount = Math.max(0, entry.amount || 0);
      const primaryAmount = Math.min(requestedAmount, gift.remainingAmount);
      let remOverflow = Math.max(0, requestedAmount - primaryAmount);
      const overflowAllocations: CommunalAllocationResult[] = [];
      let itemOverflowToEnvelope = 0;

      if (remOverflow > 0) {
        const candidates = communalGifts.filter(
          (g) => g.id !== giftId && !selectedCommunalIds.has(g.id) && g.remainingAmount > 0,
        );
        if (entry.overflowTarget === 'envelope' || candidates.length === 0) {
          itemOverflowToEnvelope = remOverflow;
        } else {
          const preferred = candidates.find((g) => g.id === entry.overflowTarget);
          const ordered = preferred
            ? [preferred, ...candidates.filter((g) => g.id !== preferred.id)]
            : candidates;
          for (const candidate of ordered) {
            if (remOverflow <= 0) break;
            const allocAmt = Math.min(remOverflow, candidate.remainingAmount);
            if (allocAmt >= 1000) {
              overflowAllocations.push({
                giftId: candidate.id,
                giftTitle: candidate.title,
                amount: allocAmt,
                category: 'communal',
                deliveryMethod: entry.deliveryMethod,
              });
              const existing = overflowByGiftId.get(candidate.id);
              overflowByGiftId.set(candidate.id, {
                giftTitle: candidate.title,
                amount: (existing?.amount ?? 0) + allocAmt,
              });
              remOverflow -= allocAmt;
            }
          }
          if (remOverflow > 0) {
            itemOverflowToEnvelope = remOverflow;
          }
        }
      }

      totalOverflowToEnvelope += itemOverflowToEnvelope;
      communalItems.push({
        gift,
        requestedAmount,
        primaryAmount,
        deliveryMethod: entry.deliveryMethod,
        overflowTarget: entry.overflowTarget,
        overflowAllocations,
        overflowToEnvelope: itemOverflowToEnvelope,
      });
    }

    const individualItems: Array<{
      gift: (typeof gifts)[number];
      quantity: number;
    }> = [];
    for (const [giftId, rawQty] of Object.entries(individualCart)) {
      const gift = giftById.get(giftId);
      const qty = Math.max(0, Math.floor(rawQty || 0));
      if (!gift || gift.category !== 'individual' || qty <= 0) continue;
      individualItems.push({ gift, quantity: qty });
    }

    const individualUnitsCount = individualItems.reduce((sum, item) => sum + item.quantity, 0);
    const hasCustomNote = customGiftNote.trim().length > 0;
    const totalCount =
      communalItems.length +
      individualUnitsCount +
      (includeEnvelope ? 1 : 0) +
      (hasCustomNote ? 1 : 0);
    const totalCommunalAmount = communalItems.reduce(
      (sum, item) => sum + item.requestedAmount,
      0,
    );
    const hasNequiPayment =
      includeEnvelope ||
      totalOverflowToEnvelope > 0 ||
      communalItems.some((item) => item.deliveryMethod === 'nequi_llave');

    const mergedOverflowAllocations = Array.from(overflowByGiftId.entries()).map(
      ([giftId, data]) => ({
        giftId,
        giftTitle: data.giftTitle,
        amount: data.amount,
      }),
    );

    const derivedGiftMode: GiftMode =
      communalItems.length > 0
        ? 'communal'
        : individualItems.length > 0
          ? 'individual'
          : includeEnvelope
            ? 'envelope'
            : hasCustomNote
              ? 'other'
              : 'none';

    return {
      communalItems,
      individualItems,
      individualUnitsCount,
      hasCustomNote,
      totalCount,
      totalCommunalAmount,
      hasNequiPayment,
      totalOverflowToEnvelope,
      mergedOverflowAllocations,
      derivedGiftMode,
    };
  }, [effectiveGifts, communalGifts, communalCart, individualCart, includeEnvelope, customGiftNote]);

  const addCommunalGift = (giftId: string) => {
    setErrorMsg(null);
    if (communalCart[giftId]) return;
    if (basketSummary.totalCount >= MAX_BASKET_ITEMS) {
      setErrorMsg(`Puedes elegir máximo ${MAX_BASKET_ITEMS} regalos o cupos por confirmación.`);
      return;
    }
    const target = communalGifts.find((g) => g.id === giftId);
    if (!target || target.remainingAmount <= 0) return;
    const defaultAmount = Math.min(100000, target.remainingAmount);
    const fallbackOverflow =
      communalGifts.find((g) => g.id !== giftId && g.remainingAmount > 0 && !communalCart[g.id])
        ?.id ?? 'envelope';
    setOnlyAttendingNoGift(false);
    setCommunalCart((prev) => ({
      ...prev,
      [giftId]: {
        amount: defaultAmount,
        deliveryMethod: 'nequi_llave',
        overflowTarget: fallbackOverflow,
      },
    }));
  };

  const removeCommunalGift = (giftId: string) => {
    setCommunalCart((prev) => {
      const next = { ...prev };
      delete next[giftId];
      return next;
    });
  };

  const updateCommunalGiftEntry = (
    giftId: string,
    patch: Partial<CommunalCartEntry>,
  ) => {
    setCommunalCart((prev) => {
      const current = prev[giftId];
      if (!current) return prev;
      return { ...prev, [giftId]: { ...current, ...patch } };
    });
  };

  const setIndividualGiftQty = (giftId: string, nextQty: number) => {
    setErrorMsg(null);
    const cleanQty = Math.max(0, Math.floor(nextQty));
    if (cleanQty === 0) {
      setIndividualCart((prev) => {
        const next = { ...prev };
        delete next[giftId];
        return next;
      });
      return;
    }
    const currentQty = individualCart[giftId] ?? 0;
    const delta = cleanQty - currentQty;
    if (delta > 0 && basketSummary.totalCount + delta > MAX_BASKET_ITEMS) {
      setErrorMsg(`Puedes elegir máximo ${MAX_BASKET_ITEMS} regalos o cupos por confirmación.`);
      return;
    }
    const target = individualGifts.find((g) => g.id === giftId);
    const maxAllowed = target ? Math.max(1, target.remainingUnits) : cleanQty;
    setOnlyAttendingNoGift(false);
    setIndividualCart((prev) => ({
      ...prev,
      [giftId]: Math.min(maxAllowed, cleanQty),
    }));
  };

  const hasNominalMembers = Boolean(group && !group.isOpenGroup && group.members.length > 0);
  const isOpenGroup = Boolean(group?.isOpenGroup);
  const showGroupAttendees = Boolean(group?.showGroupAttendees);
  const maxSeatsAllowed = group
    ? isOpenGroup
      ? Math.max(1, group.maxSeatsPerRsvp ?? 2)
      : group.remainingSeats
    : 15;
  const isGroupFull = Boolean(
    group &&
      !isOpenGroup &&
      (group.remainingSeats <= 0 ||
        (group.members.length > 0 &&
          group.members.every((m) => Boolean(m.confirmedByFirstName)))),
  );

  const selectedMembersList = useMemo(() => {
    if (!group || isOpenGroup || group.members.length === 0) return [];
    const idSet = new Set(selectedMemberIds);
    return group.members.filter((m) => idSet.has(m.id) && !m.confirmedByFirstName);
  }, [group, isOpenGroup, selectedMemberIds]);

  const nameOverlaps = useMemo(() => {
    if (!group || !showGroupAttendees || group.members.length > 0) {
      return { matchedSelf: null, matchedCompanions: [] };
    }
    return findClientNameOverlaps(guestName, companionNames, group.confirmedEntries);
  }, [group, showGroupAttendees, guestName, companionNames]);

  const hasNameOverlap = Boolean(
    attending &&
      !alreadyRegisteredByFamily &&
      group &&
      showGroupAttendees &&
      !hasNominalMembers &&
      (nameOverlaps.matchedSelf || nameOverlaps.matchedCompanions.length > 0),
  );

  // Verificación en tiempo real por teléfono normalizado (sin filtrar PII entre enlaces)
  useEffect(() => {
    const digits = normalizePhoneDigits(guestPhone);
    if (
      isEditingExisting ||
      !attending ||
      alreadyRegisteredByFamily ||
      digits.length < 7 ||
      submittedResult
    ) {
      setPhoneDuplicate(null);
      setPhoneLookupResult(null);
      setPhoneMatchedMemberId(null);
      setCheckingPhoneDuplicate(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setCheckingPhoneDuplicate(true);
      try {
        const [dupRes, lookupRes] = await Promise.all([
          fetch('/api/public/rsvp/check-duplicate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              guestPhone: guestPhone.trim(),
              groupSlug: group?.slug || null,
            }),
            signal: controller.signal,
          }),
          fetch('/api/public/rsvp/lookup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              guestPhone: guestPhone.trim(),
              guestName: guestName.trim() || undefined,
              groupSlug: group?.slug || null,
            }),
            signal: controller.signal,
          }),
        ]);
        if (dupRes.ok) {
          const data = (await dupRes.json()) as {
            duplicatePhone?: boolean;
            scope?: 'same_group' | 'other_link' | null;
            matchedByFirstName?: string | null;
            matchedMemberId?: string | null;
          };
          if (data.duplicatePhone && data.scope) {
            setPhoneDuplicate({
              scope: data.scope,
              matchedByFirstName: data.matchedByFirstName ?? null,
            });
          } else {
            setPhoneDuplicate(null);
          }
          setPhoneMatchedMemberId(data.matchedMemberId ?? null);
        }
        if (lookupRes.ok) {
          const lData = (await lookupRes.json()) as RsvpLookupResult;
          setPhoneLookupResult(lData);
        }
      } catch {
        // Ignorar errores de red o abort; el servidor valida nuevamente al enviar
      } finally {
        if (!controller.signal.aborted) {
          setCheckingPhoneDuplicate(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    guestPhone,
    guestName,
    group?.slug,
    attending,
    alreadyRegisteredByFamily,
    submittedResult,
    isEditingExisting,
  ]);

  const hasPhoneDuplicate = Boolean(
    attending && !alreadyRegisteredByFamily && phoneDuplicate,
  );

  // Capa A: si el grupo ya completó todos sus cupos, preseleccionar "Ya me anotó un familiar"
  useEffect(() => {
    if (isGroupFull && attending) {
      setAlreadyRegisteredByFamily(true);
      setSelectedMemberIds([]);
    }
  }, [isGroupFull, attending]);

  // Capa A: en modo numérico o grupo libre, mantener adultos + niños dentro del tope permitido
  useEffect(() => {
    if (
      !group ||
      hasNominalMembers ||
      !attending ||
      alreadyRegisteredByFamily ||
      maxSeatsAllowed <= 0
    ) {
      return;
    }
    if (adultsCount + childrenCount > maxSeatsAllowed) {
      const nextChildren = Math.min(childrenCount, Math.max(0, maxSeatsAllowed - 1));
      const nextAdults = Math.max(1, Math.min(adultsCount, maxSeatsAllowed - nextChildren));
      if (nextChildren !== childrenCount) setChildrenCount(nextChildren);
      if (nextAdults !== adultsCount) setAdultsCount(nextAdults);
    }
  }, [
    group,
    hasNominalMembers,
    attending,
    alreadyRegisteredByFamily,
    maxSeatsAllowed,
    adultsCount,
    childrenCount,
  ]);

  // Capa C: limpiar miembros que otro familiar ya haya confirmado y sincronizar contadores
  useEffect(() => {
    if (!group || !hasNominalMembers || !attending || alreadyRegisteredByFamily) {
      return;
    }
    const validIds = selectedMembersList.map((m) => m.id);
    if (validIds.length !== selectedMemberIds.length) {
      setSelectedMemberIds(validIds);
    }
    const nextAdults = selectedMembersList.filter((m) => m.role === 'adult').length;
    const nextChildren = selectedMembersList.filter((m) => m.role === 'child').length;
    if (nextAdults !== adultsCount) setAdultsCount(nextAdults);
    if (nextChildren !== childrenCount) setChildrenCount(nextChildren);
  }, [
    group,
    hasNominalMembers,
    attending,
    alreadyRegisteredByFamily,
    selectedMembersList,
    selectedMemberIds.length,
    adultsCount,
    childrenCount,
  ]);

  // Sincronizar tamaño del arreglo de nombres de acompañantes con adultos + niños - 1 (solo modo numérico)
  const companionsNeeded =
    attending && !alreadyRegisteredByFamily && !hasNominalMembers
      ? Math.max(0, adultsCount + childrenCount - 1)
      : 0;

  useEffect(() => {
    setCompanionNames((prev) => {
      if (prev.length === companionsNeeded) return prev;
      if (prev.length < companionsNeeded) {
        return [...prev, ...Array(companionsNeeded - prev.length).fill('')];
      }
      return prev.slice(0, companionsNeeded);
    });
  }, [companionsNeeded]);

  const compiledCompanionsNotes = useMemo(() => {
    if (alreadyRegisteredByFamily) {
      return 'Cupo ya contado por un familiar del grupo';
    }
    if (hasNominalMembers && attending) {
      const normalizedSelf = normalizePersonName(guestName);
      const selectedCompanions = selectedMembersList
        .filter((m) => normalizePersonName(m.name) !== normalizedSelf)
        .map((m) => m.name);
      const extra = extraCompanionsNote.trim();
      const parts = [...selectedCompanions];
      if (extra) parts.push(extra);
      return parts.join(', ');
    }
    const named = companionNames.map((n) => n.trim()).filter(Boolean);
    const extra = extraCompanionsNote.trim();
    const parts = [...named];
    if (extra) parts.push(extra);
    return parts.join(', ');
  }, [
    alreadyRegisteredByFamily,
    hasNominalMembers,
    attending,
    guestName,
    selectedMembersList,
    companionNames,
    extraCompanionsNote,
  ]);

  const babyProgressPercent = isEditingExisting
    ? step === 4
      ? 100
      : 0
    : ((step - 1) / (STEPS.length - 1)) * 100;

  const validateStep = (targetStep: number): string | null => {
    if (isEditingExisting && (targetStep === 1 || targetStep === 2)) {
      return null;
    }
    if (targetStep === 1) {
      if (guestName.trim().length < 2) {
        return 'Por favor escribe tu nombre completo.';
      }
      const digits = guestPhone.replace(/[^\d+]/g, '');
      if (!/^\+?\d{7,15}$/.test(digits)) {
        return 'Escribe un número de WhatsApp o teléfono válido (ej: 3001234567).';
      }
      if (
        attending &&
        !alreadyRegisteredByFamily &&
        phoneLookupResult?.found &&
        phoneLookupResult.matchType === 'own_rsvp' &&
        !confirmDistinctGuests
      ) {
        return '¡Ya tenemos una inscripción con este WhatsApp! Pulsa "Ver / cambiar o agregar más regalos" para editarla sin duplicar, o marca que registras a otra persona sin celular propio.';
      }
    }
    if (targetStep === 2 && attending && !alreadyRegisteredByFamily) {
      if (isGroupFull) {
        return 'Los cupos de este grupo ya están completos. Elige "Ya me anotó un familiar" o "No podré asistir".';
      }
      if (hasNominalMembers) {
        if (selectedMembersList.length === 0) {
          return 'Marca al menos un integrante pendiente de tu familia o elige "Ya me anotó un familiar".';
        }
        if (hasPhoneDuplicate && !confirmDistinctGuests) {
          return 'Ese número de WhatsApp ya tiene una confirmación registrada. Elige "Ya me anotó un familiar" o confirma que son personas distintas.';
        }
      } else {
        if (adultsCount < 1) {
          return 'Indica al menos 1 adulto si asistirás al baby shower.';
        }
        if (adultsCount + childrenCount > maxSeatsAllowed) {
          return isOpenGroup
            ? `En este enlace puedes confirmar máximo ${maxSeatsAllowed} persona(s) por registro.`
            : `Solo quedan ${maxSeatsAllowed} cupo(s) disponible(s) para ${group?.groupName}.`;
        }
        if ((hasNameOverlap || hasPhoneDuplicate) && !confirmDistinctGuests) {
          return hasPhoneDuplicate && !hasNameOverlap
            ? 'Ese número de WhatsApp ya tiene una confirmación registrada. Elige "Ya me anotó un familiar" o confirma que son personas distintas.'
            : 'Vemos coincidencias con un registro existente (nombre o teléfono). Elige "Ya me anotó un familiar" o confirma que son personas distintas.';
        }
      }
    }
    if (targetStep === 3) {
      if (basketSummary.totalCount > MAX_BASKET_ITEMS) {
        return `Puedes elegir máximo ${MAX_BASKET_ITEMS} regalos o cupos por confirmación.`;
      }
      if (!isEditingExisting && basketSummary.totalCount === 0 && !onlyAttendingNoGift) {
        return 'Elige al menos un regalo de las listas o pulsa "Solo confirmar mi asistencia sin regalo" para continuar.';
      }
      for (const item of basketSummary.communalItems) {
        const minRequired = item.gift.remainingAmount < 10000 ? 1000 : 10000;
        if (item.requestedAmount < minRequired) {
          return `Para "${item.gift.title}" indica un aporte desde ${formatCop(minRequired)}.`;
        }
        if (item.primaryAmount < 1000) {
          return `"${item.gift.title}" ya no tiene saldo pendiente suficiente. Quítalo de tu canastilla.`;
        }
      }
    }
    return null;
  };

  const goToStepWithClouds = (nextStep: number) => {
    if (isTransitioning || nextStep === step) return;
    onCloudTransition(() => {
      setStep(nextStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleNext = () => {
    if (isTransitioning) return;
    const err = validateStep(step);
    if (err) {
      setErrorMsg(err);
      return;
    }
    if (
      step === 1 &&
      hasNominalMembers &&
      !isGroupFull &&
      selectedMemberIds.length === 0 &&
      group
    ) {
      const selfMatch =
        (phoneMatchedMemberId
          ? group.members.find(
              (m) => !m.confirmedByFirstName && m.id === phoneMatchedMemberId,
            )
          : undefined) ??
        group.members.find(
          (m) => !m.confirmedByFirstName && namesLikelyMatch(guestName, m.name),
        );
      if (selfMatch) {
        setSelectedMemberIds([selfMatch.id]);
      }
    }
    setErrorMsg(null);
    setGroupConflict(null);
    goToStepWithClouds(Math.min(4, step + 1));
  };

  const handlePrev = () => {
    if (isTransitioning) return;
    setErrorMsg(null);
    goToStepWithClouds(Math.max(isEditingExisting ? 3 : 1, step - 1));
  };

  const handleEditSubmit = async () => {
    if (!editingRsvp || !savedToken) return;
    const err = validateStep(3);
    if (err) {
      setErrorMsg(err);
      setStep(3);
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const response = await fetch('/api/public/rsvp', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestToken: savedToken,
          giftSelections: [
            ...basketSummary.communalItems.map((item) => ({
              giftId: item.gift.id,
              category: 'communal' as const,
              amount: item.primaryAmount,
              quantity: 1,
              deliveryMethod: item.deliveryMethod,
            })),
            ...basketSummary.individualItems.map((item) => ({
              giftId: item.gift.id,
              category: 'individual' as const,
              amount: item.gift.targetAmount,
              quantity: item.quantity,
              deliveryMethod: 'in_person' as const,
            })),
          ],
          includeEnvelope,
          autoExpandExhaustedIndividual: true,
          overflowAllocations: basketSummary.mergedOverflowAllocations,
          overflowToEnvelope: basketSummary.totalOverflowToEnvelope,
          customGiftNote: customGiftNote.trim() || null,
          dedicationMessage: dedicationMessage.trim() || null,
          publicDisplayAlias: publicDisplayAlias.trim() || null,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        giftTitle?: string | null;
        allocations?: CommunalAllocationResult[];
        overflowToEnvelope?: number;
        rsvp?: GuestEditableRsvp;
      };

      if (response.status === 401) {
        clearStoredGuestSession();
        setIsEditingExisting(false);
        setEditingRsvp(null);
        setStep(1);
        setShowLookupPanel(true);
        setLookupError(
          data.error ||
            'Tu sesión de edición venció. Verifica tu WhatsApp y nombre nuevamente.',
        );
        return;
      }

      if (!response.ok) {
        if (response.status === 409) {
          await onRefreshData();
          setStep(3);
        }
        setErrorMsg(data.error || 'No pudimos guardar tus cambios. Intenta de nuevo.');
        return;
      }

      if (data.rsvp) {
        setEditingRsvp(data.rsvp);
        setRecognizedRsvp(data.rsvp);
      }

      onCloudTransition(() => {
        setSubmittedResult({
          giftTitle: data.giftTitle ?? null,
          allocations: data.allocations ?? [],
          overflowToEnvelope: data.overflowToEnvelope ?? 0,
          includeEnvelope,
          customGiftNote: customGiftNote.trim(),
          hasNequiPayment: basketSummary.hasNequiPayment,
          isEditSuccess: true,
          confirmedContributions: data.rsvp?.confirmedContributions ?? editingRsvp.confirmedContributions,
        });
      });
      await onRefreshData();
    } catch {
      setErrorMsg('Error de conexión. Revisa tu internet e intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isTransitioning || submitting) return;
    if (isEditingExisting && editingRsvp && savedToken) {
      await handleEditSubmit();
      return;
    }
    const err = validateStep(1) || validateStep(2) || validateStep(3);
    if (err) {
      setErrorMsg(err);
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestName: guestName.trim(),
          guestPhone: guestPhone.trim(),
          website: websiteTrap,
          idempotencyKey,
          attending: alreadyRegisteredByFamily ? true : attending,
          alreadyRegisteredByFamily,
          adultsCount: alreadyRegisteredByFamily
            ? 0
            : attending
              ? adultsCount
              : 0,
          childrenCount: alreadyRegisteredByFamily
            ? 0
            : attending
              ? childrenCount
              : 0,
          companionsNotes: compiledCompanionsNotes || null,
          groupSlug: group?.slug || null,
          selectedMemberIds:
            hasNominalMembers && attending && !alreadyRegisteredByFamily
              ? selectedMembersList.map((m) => m.id)
              : [],
          confirmDistinctGuests,
          giftMode: basketSummary.derivedGiftMode,
          giftSelections: [
            ...basketSummary.communalItems.map((item) => ({
              giftId: item.gift.id,
              category: 'communal' as const,
              amount: item.primaryAmount,
              quantity: 1,
              deliveryMethod: item.deliveryMethod,
            })),
            ...basketSummary.individualItems.map((item) => ({
              giftId: item.gift.id,
              category: 'individual' as const,
              amount: item.gift.targetAmount,
              quantity: item.quantity,
              deliveryMethod: 'in_person' as const,
            })),
          ],
          includeEnvelope,
          autoExpandExhaustedIndividual: true,
          overflowAllocations: basketSummary.mergedOverflowAllocations,
          overflowToEnvelope: basketSummary.totalOverflowToEnvelope,
          customGiftNote: customGiftNote.trim() || null,
          dedicationMessage: dedicationMessage.trim() || null,
          showDedicationPublicly: Boolean(dedicationMessage.trim()),
          publicDisplayAlias: publicDisplayAlias.trim() || null,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        code?: FamilyConflictCode;
        rsvpId?: string;
        guestToken?: string | null;
        details?: {
          matchedNames?: string[];
          matchedByFirstName?: string;
        };
        giftTitle?: string | null;
        allocations?: CommunalAllocationResult[];
        overflowToEnvelope?: number;
      };

      if (!response.ok) {
        if (response.status === 409) {
          await onRefreshData();
          if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            setIdempotencyKey(crypto.randomUUID());
          }
          const familyCodes: FamilyConflictCode[] = [
            'GROUP_FULL',
            'GROUP_SEATS_EXCEEDED',
            'OPEN_GROUP_LIMIT_EXCEEDED',
            'MEMBERS_ALREADY_CONFIRMED',
            'DUPLICATE_PHONE',
            'NAME_OVERLAP',
          ];
          if (data.code && familyCodes.includes(data.code)) {
            setGroupConflict({
              code: data.code,
              message:
                data.error ||
                'Hubo un cruce con otro registro reciente de tu familia.',
              matchedNames: data.details?.matchedNames,
              matchedByFirstName: data.details?.matchedByFirstName,
            });
            setErrorMsg(null);
            setSubmitting(false);
            return;
          }
          // Mantener el resto de la canastilla intacta para que solo ajuste el regalo afectado
          setStep(3);
        }
        setErrorMsg(
          data.error || 'No pudimos guardar tu confirmación. Intenta de nuevo.',
        );
        setSubmitting(false);
        return;
      }

      if (data.guestToken && data.rsvpId && data.rsvpId !== 'ignored') {
        persistGuestSession(
          data.rsvpId,
          data.guestToken,
          guestName.trim(),
          group?.slug ?? null,
        );
      }

      try {
        window.sessionStorage.removeItem(draftStorageKey);
      } catch {
        // Ignorar
      }
      setDraftRestored(false);

      onCloudTransition(() => {
        setSubmittedResult({
          giftTitle: data.giftTitle ?? null,
          allocations: data.allocations ?? [],
          overflowToEnvelope: data.overflowToEnvelope ?? 0,
          includeEnvelope,
          customGiftNote: customGiftNote.trim(),
          hasNequiPayment: basketSummary.hasNequiPayment,
        });
      });
      await onRefreshData();

      window.setTimeout(() => {
        confetti({
          particleCount: 65,
          spread: 70,
          origin: { y: 0.65 },
          colors: ['#85bbe6', '#e9c68a', '#ffffff', '#93c4e8', '#5e9e88'],
        });
      }, 520);
    } catch {
      setErrorMsg('Error de conexión. Revisa tu internet e intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyNequi = async () => {
    try {
      await navigator.clipboard.writeText(settings.nequiNumber);
      setCopiedNequi(true);
      window.setTimeout(() => setCopiedNequi(false), 2000);
    } catch {
      setCopiedNequi(false);
    }
  };

  return {
    initialData,
    settings,
    group,
    themeVariant,
    shortBabyName,
    isTransitioning,
    onRefreshData,
    onBackToIntro,
    onViewMural,
    step,
    setStep,
    guestName,
    setGuestName,
    guestPhone,
    setGuestPhone,
    attending,
    setAttending,
    alreadyRegisteredByFamily,
    setAlreadyRegisteredByFamily,
    selectedMemberIds,
    setSelectedMemberIds,
    confirmDistinctGuests,
    setConfirmDistinctGuests,
    adultsCount,
    setAdultsCount,
    childrenCount,
    setChildrenCount,
    companionNames,
    setCompanionNames,
    extraCompanionsNote,
    setExtraCompanionsNote,
    activeGiftTab,
    setActiveGiftTab,
    communalCart,
    setCommunalCart,
    individualCart,
    setIndividualCart,
    includeEnvelope,
    setIncludeEnvelope,
    customGiftNote,
    setCustomGiftNote,
    onlyAttendingNoGift,
    setOnlyAttendingNoGift,
    dedicationMessage,
    setDedicationMessage,
    publicDisplayAlias,
    setPublicDisplayAlias,
    websiteTrap,
    setWebsiteTrap,
    idempotencyKey,
    setIdempotencyKey,
    draftRestored,
    setDraftRestored,
    phoneDuplicate,
    setPhoneDuplicate,
    phoneMatchedMemberId,
    setPhoneMatchedMemberId,
    checkingPhoneDuplicate,
    savedToken,
    recognizedRsvp,
    isEditingExisting,
    editingRsvp,
    showLookupPanel,
    setShowLookupPanel,
    lookupPhone,
    setLookupPhone,
    lookupName,
    setLookupName,
    lookupLoading,
    lookupError,
    setLookupError,
    lookupNotice,
    setLookupNotice,
    phoneLookupResult,
    draftStorageKey,
    errorMsg,
    setErrorMsg,
    groupConflict,
    setGroupConflict,
    submitting,
    submittedResult,
    copiedNequi,
    communalFilter,
    setCommunalFilter,
    individualFilter,
    setIndividualFilter,
    enterEditMode,
    exitEditMode,
    runRsvpLookup,
    clearDraftAndReset,
    handleRegisterAnother,
    communalGifts,
    individualGifts,
    filteredCommunalGifts,
    filteredIndividualGifts,
    basketSummary,
    addCommunalGift,
    removeCommunalGift,
    updateCommunalGiftEntry,
    setIndividualGiftQty,
    hasNominalMembers,
    isOpenGroup,
    showGroupAttendees,
    maxSeatsAllowed,
    isGroupFull,
    selectedMembersList,
    nameOverlaps,
    hasNameOverlap,
    hasPhoneDuplicate,
    companionsNeeded,
    compiledCompanionsNotes,
    babyProgressPercent,
    validateStep,
    goToStepWithClouds,
    handleNext,
    handlePrev,
    handleEditSubmit,
    handleSubmit,
    handleCopyNequi,
  };
}

export type RsvpWizardContextValue = ReturnType<typeof useRsvpWizardState>;
