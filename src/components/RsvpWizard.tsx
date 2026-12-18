'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Baby,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  ExternalLink,
  Info,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  findClientNameOverlaps,
  namesLikelyMatch,
  normalizePersonName,
  normalizePhoneDigits,
} from '@/lib/family-dedup';
import { buildWhatsappUrl, formatCop } from '@/lib/format';
import { getShortBabyName, getThemeAsset, resolveThemedImageUrl } from '@/lib/theme-assets';
import type {
  CommunalAllocationResult,
  DeliveryMethod,
  FamilyConflictCode,
  GiftMode,
  PublicBootstrapPayload,
} from '@/lib/types';
import {
  ToyBlockIcon,
  ToyBottleIcon,
  ToyMoonStarIcon,
  ToyPacifierIcon,
  ToyRattleIcon,
  ToyRockingHorseIcon,
  ToyStackingRingsIcon,
} from './BabyToyIcons';
import { CalendarEventCard } from './CalendarEventCard';
import { GroupPoolSection } from './GroupPoolSection';
import { SandPaintedGiftCard } from './SandPaintedGiftCard';

interface RsvpWizardProps {
  initialData: PublicBootstrapPayload;
  isTransitioning: boolean;
  onCloudTransition: (onMidpoint: () => void) => void;
  onRefreshData: () => Promise<void>;
  onBackToIntro: () => void;
  onViewMural?: () => void;
}

const STEPS = [
  { id: 1, title: 'Tus datos' },
  { id: 2, title: 'Asistencia' },
  { id: 3, title: 'Regalo' },
  { id: 4, title: 'Dedicatoria' },
];

export const RsvpWizard: React.FC<RsvpWizardProps> = ({
  initialData,
  isTransitioning,
  onCloudTransition,
  onRefreshData,
  onBackToIntro,
  onViewMural,
}) => {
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

  const [giftMode, setGiftMode] = useState<GiftMode>('communal');
  const [selectedGiftId, setSelectedGiftId] = useState<string | null>(null);
  const [contributionAmount, setContributionAmount] = useState<number>(100000);
  const [overflowTarget, setOverflowTarget] = useState<string>('envelope');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('nequi_llave');
  const [customGiftNote, setCustomGiftNote] = useState('');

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

  const draftStorageKey = `gabriel_rsvp_draft_v1:${group?.slug || 'general'}`;

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(draftStorageKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as {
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
        giftMode?: GiftMode;
        selectedGiftId?: string | null;
        contributionAmount?: number;
        overflowTarget?: string;
        deliveryMethod?: DeliveryMethod;
        customGiftNote?: string;
        dedicationMessage?: string;
        publicDisplayAlias?: string;
      };

      const hasMeaningfulInput = Boolean(
        saved.guestName?.trim() ||
          saved.guestPhone?.trim() ||
          saved.dedicationMessage?.trim() ||
          saved.selectedGiftId ||
          (saved.step && saved.step > 1),
      );
      if (!hasMeaningfulInput) return;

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
      if (saved.giftMode) setGiftMode(saved.giftMode);
      if (saved.selectedGiftId !== undefined) setSelectedGiftId(saved.selectedGiftId);
      if (typeof saved.contributionAmount === 'number') {
        setContributionAmount(saved.contributionAmount);
      }
      if (typeof saved.overflowTarget === 'string') setOverflowTarget(saved.overflowTarget);
      if (saved.deliveryMethod) setDeliveryMethod(saved.deliveryMethod);
      if (typeof saved.customGiftNote === 'string') setCustomGiftNote(saved.customGiftNote);
      if (typeof saved.dedicationMessage === 'string') {
        setDedicationMessage(saved.dedicationMessage);
      }
      if (typeof saved.publicDisplayAlias === 'string') {
        setPublicDisplayAlias(saved.publicDisplayAlias);
      }
      setDraftRestored(true);
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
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
  } | null>(null);
  const [copiedNequi, setCopiedNequi] = useState(false);
  const [communalFilter, setCommunalFilter] = useState<
    'all' | 'available' | 'almost' | 'care' | 'travel'
  >('all');
  const [individualFilter, setIndividualFilter] = useState<
    'all' | 'available' | 'multi' | 'care' | 'play'
  >('all');

  useEffect(() => {
    if (submittedResult) return;
    try {
      const payload = {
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
        giftMode,
        selectedGiftId,
        contributionAmount,
        overflowTarget,
        deliveryMethod,
        customGiftNote,
        dedicationMessage,
        publicDisplayAlias,
      };
      window.sessionStorage.setItem(draftStorageKey, JSON.stringify(payload));
    } catch {
      // Ignorar
    }
  }, [
    submittedResult,
    draftStorageKey,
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
    giftMode,
    selectedGiftId,
    contributionAmount,
    overflowTarget,
    deliveryMethod,
    customGiftNote,
    dedicationMessage,
    publicDisplayAlias,
  ]);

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
    setGiftMode('communal');
    setSelectedGiftId(null);
    setContributionAmount(100000);
    setDeliveryMethod('nequi_llave');
    setCustomGiftNote('');
    setDedicationMessage('');
    setPublicDisplayAlias('');
    setErrorMsg(null);
    setGroupConflict(null);
    setPhoneDuplicate(null);
    setPhoneMatchedMemberId(null);
    setCheckingPhoneDuplicate(false);
    setDraftRestored(false);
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

  // Orden inteligente: primero los regalos disponibles y al final los completados al 100%
  const communalGifts = useMemo(
    () =>
      gifts
        .filter((g) => g.category === 'communal')
        .sort((a, b) => {
          const aFull = a.targetAmount > 0 && a.remainingAmount <= 0 ? 1 : 0;
          const bFull = b.targetAmount > 0 && b.remainingAmount <= 0 ? 1 : 0;
          if (aFull !== bFull) return aFull - bFull;
          return a.sortOrder - b.sortOrder;
        }),
    [gifts],
  );
  const individualGifts = useMemo(
    () =>
      gifts
        .filter((g) => g.category === 'individual')
        .sort((a, b) => {
          const aDone = a.isReserved ? 1 : 0;
          const bDone = b.isReserved ? 1 : 0;
          if (aDone !== bDone) return aDone - bDone;
          return a.sortOrder - b.sortOrder;
        }),
    [gifts],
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

  const selectedGift = useMemo(
    () => gifts.find((g) => g.id === selectedGiftId) ?? null,
    [gifts, selectedGiftId],
  );

  const otherAvailableCommunalGifts = useMemo(
    () =>
      communalGifts.filter(
        (g) => g.id !== selectedGiftId && g.remainingAmount > 0,
      ),
    [communalGifts, selectedGiftId],
  );

  // Ajustar objetivo por defecto para el sobrante cuando cambia el regalo principal
  useEffect(() => {
    if (
      overflowTarget !== 'envelope' &&
      !otherAvailableCommunalGifts.some((g) => g.id === overflowTarget)
    ) {
      setOverflowTarget(otherAvailableCommunalGifts[0]?.id ?? 'envelope');
    }
  }, [otherAvailableCommunalGifts, overflowTarget]);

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
    if (!attending || alreadyRegisteredByFamily || digits.length < 7 || submittedResult) {
      setPhoneDuplicate(null);
      setPhoneMatchedMemberId(null);
      setCheckingPhoneDuplicate(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setCheckingPhoneDuplicate(true);
      try {
        const res = await fetch('/api/public/rsvp/check-duplicate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            guestPhone: guestPhone.trim(),
            groupSlug: group?.slug || null,
          }),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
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
  }, [guestPhone, group?.slug, attending, alreadyRegisteredByFamily, submittedResult]);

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

  // Cálculo de distribución del aporte comunitario y cualquier sobrante
  const communalDistribution = useMemo(() => {
    if (!selectedGift || selectedGift.category !== 'communal') {
      return {
        primaryAmount: 0,
        overflowAllocations: [] as CommunalAllocationResult[],
        overflowToEnvelope: 0,
      };
    }

    const total = Math.max(0, contributionAmount);
    const primaryAmount = Math.min(total, selectedGift.remainingAmount);
    let remainingOverflow = Math.max(0, total - primaryAmount);
    const overflowAllocations: CommunalAllocationResult[] = [];
    let overflowToEnvelope = 0;

    if (remainingOverflow > 0) {
      if (overflowTarget === 'envelope' || otherAvailableCommunalGifts.length === 0) {
        overflowToEnvelope = remainingOverflow;
      } else {
        const preferred = otherAvailableCommunalGifts.find(
          (g) => g.id === overflowTarget,
        );
        const ordered = preferred
          ? [
              preferred,
              ...otherAvailableCommunalGifts.filter((g) => g.id !== preferred.id),
            ]
          : otherAvailableCommunalGifts;

        for (const candidate of ordered) {
          if (remainingOverflow <= 0) break;
          const allocAmount = Math.min(remainingOverflow, candidate.remainingAmount);
          if (allocAmount >= 1000) {
            overflowAllocations.push({
              giftId: candidate.id,
              giftTitle: candidate.title,
              amount: allocAmount,
            });
            remainingOverflow -= allocAmount;
          }
        }

        if (remainingOverflow > 0) {
          overflowToEnvelope = remainingOverflow;
        }
      }
    }

    return { primaryAmount, overflowAllocations, overflowToEnvelope };
  }, [selectedGift, contributionAmount, overflowTarget, otherAvailableCommunalGifts]);

  const babyProgressPercent = ((step - 1) / (STEPS.length - 1)) * 100;

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 1) {
      if (guestName.trim().length < 2) {
        return 'Por favor escribe tu nombre completo.';
      }
      const digits = guestPhone.replace(/[^\d+]/g, '');
      if (!/^\+?\d{7,15}$/.test(digits)) {
        return 'Escribe un número de WhatsApp o teléfono válido (ej: 3001234567).';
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
      if ((giftMode === 'communal' || giftMode === 'individual') && !selectedGiftId) {
        return 'Elige un regalo de la pestaña seleccionada o cambia a "Lluvia de Sobres" o "Otro / Solo ir".';
      }
      if (giftMode === 'communal') {
        if (!selectedGift || selectedGift.remainingAmount <= 0) {
          return 'Este regalo ya se completó al 100%. Por favor elige otro regalo disponible.';
        }
        if (contributionAmount < 10000) {
          return 'Para un regalo comunitario indica un aporte desde $10.000 COP.';
        }
        if (communalDistribution.primaryAmount < 1000) {
          return 'El regalo elegido ya no tiene saldo pendiente suficiente.';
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
    goToStepWithClouds(Math.max(1, step - 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isTransitioning || submitting) return;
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
          giftMode,
          selectedGiftId:
            giftMode === 'communal' || giftMode === 'individual'
              ? selectedGiftId
              : null,
          contributionAmount:
            giftMode === 'communal' ? communalDistribution.primaryAmount : 0,
          overflowAllocations:
            giftMode === 'communal'
              ? communalDistribution.overflowAllocations.map((a) => ({
                  giftId: a.giftId,
                  amount: a.amount,
                }))
              : [],
          overflowToEnvelope:
            giftMode === 'communal' ? communalDistribution.overflowToEnvelope : 0,
          deliveryMethod:
            giftMode === 'communal'
              ? deliveryMethod
              : giftMode === 'individual'
                ? 'in_person'
                : giftMode === 'envelope'
                  ? 'envelope'
                  : null,
          customGiftNote: customGiftNote.trim() || null,
          dedicationMessage: dedicationMessage.trim() || null,
          showDedicationPublicly: Boolean(dedicationMessage.trim()),
          publicDisplayAlias: publicDisplayAlias.trim() || null,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        code?: FamilyConflictCode;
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
          setSelectedGiftId(null);
          setStep(3);
        }
        setErrorMsg(
          data.error || 'No pudimos guardar tu confirmación. Intenta de nuevo.',
        );
        setSubmitting(false);
        return;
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

  const renderFamilyGroupStatusCard = () => {
    if (!group) return null;

    if (group.isOpenGroup && !group.showGroupAttendees) {
      return (
        <div className="p-4 rounded-2xl bg-sky-50/85 border border-sky-200/80 space-y-1.5 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs sm:text-sm font-bold text-[#23394d] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#5a9fd4]" />
              <span>Invitación especial · {group.groupName}</span>
            </p>
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-sky-200 text-xs font-bold text-[#3d7fb4] tabular-nums">
              Máximo {maxSeatsAllowed} {maxSeatsAllowed === 1 ? 'persona' : 'personas'} por registro
            </span>
          </div>
          <p className="text-xs text-[#4e677d] leading-snug">
            Esta es una invitación personal. Tu asistencia y cualquier detalle que elijas se mantienen privados frente a otros invitados.
          </p>
        </div>
      );
    }

    return (
      <div className="p-4 rounded-2xl bg-sky-50/85 border border-sky-200/80 space-y-2.5 text-left">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs sm:text-sm font-bold text-[#23394d] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#5a9fd4]" />
            <span>Grupo: {group.groupName}</span>
          </p>
          {group.isOpenGroup ? (
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-sky-200 text-xs font-bold text-[#3d7fb4] tabular-nums">
              Grupo libre · máx. {maxSeatsAllowed} por registro
            </span>
          ) : (
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-sky-200 text-xs font-bold text-[#3d7fb4] tabular-nums">
              {group.confirmedSeatsCount} de {group.reservedSeats} cupos anotados
              {group.remainingSeats > 0
                ? ` · quedan ${group.remainingSeats}`
                : ' · ¡completo!'}
            </span>
          )}
        </div>

        {!group.showGroupAttendees ? (
          <p className="text-xs text-[#4e677d] leading-snug">
            Tienes <strong>{group.reservedSeats} cupos reservados</strong> en este grupo. La lista de otros asistentes es privada.
          </p>
        ) : (
          <>
            {hasNominalMembers && group.members.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#3d7fb4]">
                  Integrantes de la invitación ({group.members.filter((m) => Boolean(m.confirmedByFirstName)).length}/{group.members.length} confirmados):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {group.members.map((member) => {
                    const confirmedBy = member.confirmedByFirstName;
                    return (
                      <span
                        key={member.id}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          confirmedBy
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-white text-[#4e677d] border-sky-200'
                        }`}
                      >
                        {confirmedBy ? (
                          <>
                            <Check className="w-3 h-3 text-[#5e9e88]" />
                            <span>
                              {member.name} (por {confirmedBy})
                            </span>
                          </>
                        ) : (
                          <span>○ {member.name}</span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {group.confirmedEntries.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#3d7fb4]">
                  Personas de tu grupo ya registradas con este enlace:
                </p>
                <ul className="space-y-1 text-xs text-[#23394d]">
                  {group.confirmedEntries.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center gap-1.5 bg-white/80 px-3 py-1.5 rounded-xl border border-sky-100"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-[#5e9e88] shrink-0" />
                      {!entry.attending ? (
                        <span>
                          <strong>{entry.primaryFirstName}</strong> indicó que no podrá asistir
                        </span>
                      ) : entry.alreadyRegisteredByFamily || entry.seatsCount === 0 ? (
                        <span>
                          <strong>{entry.primaryFirstName}</strong> confirmó aparte (cupo ya contado)
                        </span>
                      ) : (
                        <span>
                          <strong>{entry.primaryFirstName}</strong> anotó{' '}
                          <strong>
                            {entry.seatsCount} cupo{entry.seatsCount === 1 ? '' : 's'}
                          </strong>
                          {entry.companionNames.length > 0 && (
                            <span className="text-[#4e677d]">
                              {' '}
                              (con {entry.companionNames.join(', ')})
                            </span>
                          )}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                {!group.isOpenGroup && (
                  <p className="text-[11px] text-[#4e677d] leading-snug pt-0.5">
                    {isGroupFull
                      ? 'Todos los cupos de este grupo ya están cubiertos. Puedes continuar con "Ya me anotó un familiar" para dejar tu mensaje en las nubes o tu regalo sin duplicar personas.'
                      : '¿Ya apareces en la lista? Igual puedes llenar tus datos: en el paso 2 elige "Ya me anotó un familiar" para dejar tu mensaje en las nubes o tu regalo sin duplicar tu cupo.'}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#4e677d] leading-snug">
                {group.isOpenGroup
                  ? `Puedes confirmar hasta ${maxSeatsAllowed} persona(s). Quienes confirmen en este enlace aparecerán aquí para coordinar entre ustedes.`
                  : `Tienen ${group.reservedSeats} cupos sugeridos. Si anotas a varios familiares aquí, los demás verán sus nombres al abrir este mismo enlace.`}
              </p>
            )}
          </>
        )}
      </div>
    );
  };

  const renderDuplicateAlert = (mode: 'step1' | 'step2') => {
    if (!attending || alreadyRegisteredByFamily) return null;

    const nameMatches: string[] = [];
    if (group && !hasNominalMembers) {
      if (nameOverlaps.matchedSelf) {
        nameMatches.push(
          `${guestName.trim()} (ya aparece en el registro de ${nameOverlaps.matchedSelf.entryFirstName})`,
        );
      }
      if (mode === 'step2') {
        for (const comp of nameOverlaps.matchedCompanions) {
          nameMatches.push(
            `${comp.name} (ya aparece en el registro de ${comp.entryFirstName})`,
          );
        }
      }
    }

    const showPhoneMatch = Boolean(phoneDuplicate);
    if (nameMatches.length === 0 && !showPhoneMatch) return null;

    const phoneMessage = phoneDuplicate
      ? phoneDuplicate.scope === 'same_group' && phoneDuplicate.matchedByFirstName
        ? `El número de WhatsApp ingresado ya tiene una confirmación registrada en este grupo (por ${phoneDuplicate.matchedByFirstName}).`
        : 'El número de WhatsApp ingresado ya tiene una confirmación de asistencia registrada.'
      : null;

    return (
      <div className="p-4 rounded-2xl bg-amber-50/95 border border-amber-300 space-y-3 text-left">
        <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">
              {showPhoneMatch && nameMatches.length === 0
                ? '¡Este teléfono ya tiene una confirmación!'
                : '¡Posible cruce detectado!'}
            </p>
            {phoneMessage && (
              <p className="text-xs text-amber-900">{phoneMessage}</p>
            )}
            {nameMatches.length > 0 && (
              <p className="text-xs text-amber-900">
                Ya vemos anotado a: <strong>{nameMatches.join(' · ')}</strong>.
              </p>
            )}
            <p className="text-xs text-amber-900">
              ¿Ya estás incluido/a en esos cupos?
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAttending(true);
              setAlreadyRegisteredByFamily(true);
              setSelectedMemberIds([]);
              setConfirmDistinctGuests(false);
              setErrorMsg(null);
            }}
            className="btn-cloud-secondary !min-h-[40px] text-xs !px-3.5 bg-white border-emerald-300 text-emerald-800"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#5e9e88]" />
            <span>Sí, ya estoy incluido/a (0 cupos extra)</span>
          </button>

          {mode === 'step2' && (
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/80 border border-amber-200 text-xs font-semibold text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmDistinctGuests}
                onChange={(e) => {
                  setConfirmDistinctGuests(e.target.checked);
                  if (e.target.checked) setErrorMsg(null);
                }}
                className="w-4 h-4 accent-[#5a9fd4]"
              />
              <span>Confirmo que son personas distintas</span>
            </label>
          )}
        </div>
      </div>
    );
  };

  if (submittedResult) {
    const giftSummaryText =
      giftMode === 'communal' && submittedResult.allocations.length > 0
        ? submittedResult.allocations
            .map((a) => `${formatCop(a.amount)} para ${a.giftTitle}`)
            .join(' + ') +
          (submittedResult.overflowToEnvelope > 0
            ? ` + ${formatCop(submittedResult.overflowToEnvelope)} en Lluvia de Sobres`
            : '')
        : giftMode === 'individual' && submittedResult.giftTitle
          ? `Elegí el regalo: ${submittedResult.giftTitle}`
          : giftMode === 'envelope'
            ? 'Participaré con lluvia de sobres'
            : giftMode === 'other'
              ? `Llevaré un detalle especial${customGiftNote ? `: ${customGiftNote}` : ''}`
              : 'Solo confirmación de asistencia';

    const attendanceSummaryText = alreadyRegisteredByFamily
      ? 'Sí asistiré (mi cupo ya estaba contado por un familiar)'
      : attending
        ? `Sí asistiré (${adultsCount} adulto${adultsCount === 1 ? '' : 's'}${
            childrenCount > 0
              ? `, ${childrenCount} niño${childrenCount === 1 ? '' : 's'}`
              : ''
          })`
        : 'No podré asistir en persona';

    const waText = [
      `¡Hola ${settings.parentsNames}! Soy ${guestName.trim()}.`,
      alreadyRegisteredByFamily
        ? `Confirmo mi asistencia al Baby Shower de ${settings.babyName} (mi cupo ya fue anotado por mi familia).`
        : attending
          ? `Confirmo con mucha alegría mi asistencia al Baby Shower de ${settings.babyName} (${adultsCount} adulto(s)${childrenCount > 0 ? `, ${childrenCount} niño(s)` : ''}).`
          : `Lamentablemente no podré asistir en persona al Baby Shower de ${settings.babyName}, pero les envío todo mi cariño.`,
      compiledCompanionsNotes && !alreadyRegisteredByFamily
        ? `Acompañantes: ${compiledCompanionsNotes}`
        : '',
      `Detalle: ${giftSummaryText}`,
      dedicationMessage.trim() ? `Mensaje para ${shortBabyName}: "${dedicationMessage.trim()}"` : '',
    ]
      .filter(Boolean)
      .join('\n');

    return (
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
        className="watercolor-card p-6 sm:p-8 max-w-2xl mx-auto text-center"
      >
        <div className="w-32 h-32 mx-auto mb-3 animate-gentle-bob">
          <img
            src={getThemeAsset('baby-cloud.png', themeVariant)}
            alt={`Bebé ${shortBabyName} en su nube`}
            className="w-full h-full object-contain"
          />
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold mb-3">
          <CheckCircle2 className="w-4 h-4 text-[#5e9e88]" />
          <span>¡Confirmación guardada con éxito!</span>
        </div>

        <h2 className="font-storybook text-3xl sm:text-4xl font-bold text-[#23394d]">
          ¡Gracias por acompañarnos, {guestName.split(' ')[0]}!
        </h2>
        <p className="text-sm sm:text-base text-[#4e677d] mt-2 leading-relaxed">
          {attending || alreadyRegisteredByFamily
            ? `${settings.parentsNames} te esperan con el corazón abierto para celebrar la llegada de ${settings.babyName}.`
            : `Agradecemos de corazón tu cariño y buenos deseos para ${settings.babyName}.`}
        </p>

        <div className="mt-6 p-4 rounded-2xl bg-sky-50/75 border border-sky-100 text-left space-y-2 text-sm text-[#23394d]">
          <p>
            <strong>Asistencia:</strong> {attendanceSummaryText}
          </p>
          {compiledCompanionsNotes && !alreadyRegisteredByFamily && (
            <p>
              <strong>Acompañantes:</strong> {compiledCompanionsNotes}
            </p>
          )}
          <p>
            <strong>Detalle:</strong> {giftSummaryText}
          </p>
          {dedicationMessage.trim() && (
            <p>
              <strong>Tu mensaje en el Muro de Nubes:</strong> &ldquo;{dedicationMessage.trim()}&rdquo;
            </p>
          )}
        </div>

        {(attending || alreadyRegisteredByFamily) && (
          <CalendarEventCard
            settings={settings}
            groupSlug={group?.slug ?? null}
            variant="confirmation"
            className="mt-4 text-left"
          />
        )}

        {(giftMode === 'communal' || giftMode === 'envelope') && (
          <div className="mt-4 p-4 rounded-2xl bg-[#fbf5ea] border border-[#e9c68a]/80 text-left space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#8a5d22]">
                  Si deseas transferir por Nequi o Llave Bre-B:
                </p>
                <p className="text-lg font-bold text-[#23394d] tabular-nums">
                  {settings.nequiNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyNequi}
                className="btn-cloud-secondary !min-h-[42px] text-xs !px-4"
              >
                {copiedNequi ? (
                  <>
                    <Check className="w-4 h-4 text-[#5e9e88]" />
                    <span>¡Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#5a9fd4]" />
                    <span>Copiar Nequi / Llave</span>
                  </>
                )}
              </button>
            </div>

            {settings.nequiQrUrl && (
              <div className="pt-2.5 border-t border-[#e9c68a]/50 flex flex-wrap items-center gap-3">
                <img
                  src={settings.nequiQrUrl}
                  alt="Código QR Nequi / Bre-B de los papás"
                  className="w-24 h-24 rounded-xl bg-white p-1 border border-[#e9c68a] object-contain"
                />
                <div className="text-xs text-[#6f4b1d] space-y-1">
                  <p className="font-bold flex items-center gap-1">
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Escanea el código QR desde Nequi / Bre-B</span>
                  </p>
                  <a
                    href={settings.nequiQrUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#3d7fb4] hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Ver QR en tamaño grande</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col sm:flex-row flex-wrap gap-3 justify-center">
          <a
            href={buildWhatsappUrl(settings.whatsappContact, waText)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-cloud-primary text-sm sm:text-base"
          >
            <MessageCircle className="w-5 h-5" />
            <span>Enviar confirmación por WhatsApp a los papás</span>
          </a>

          {onViewMural && (
            <button
              type="button"
              onClick={onViewMural}
              className="btn-cloud-secondary text-sm"
            >
              <Cloud className="w-4 h-4 text-[#5a9fd4]" />
              <span>Ver mi nubecita en el Mural</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRegisterAnother}
            className="btn-cloud-secondary text-sm"
          >
            <UserPlus className="w-4 h-4 text-[#5e9e88]" />
            <span>Registrar otro aporte o familiar</span>
          </button>

          <button
            type="button"
            onClick={onBackToIntro}
            className="btn-cloud-secondary text-sm"
          >
            Volver a la invitación
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Encabezado viajero con el bebé sin fondo paseando entre las nubes */}
      <div className="watercolor-card p-4 sm:p-6 mb-5 relative overflow-hidden">
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            type="button"
            disabled={isTransitioning}
            onClick={onBackToIntro}
            className="min-h-[40px] px-3 py-1.5 rounded-full text-xs font-bold text-[#4e677d] hover:text-[#23394d] hover:bg-sky-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ver presentación</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-[#3d7fb4]">
            <img
              src={getThemeAsset('stork-frame-1.png', themeVariant)}
              alt=""
              aria-hidden="true"
              className="w-11 h-9 object-contain animate-cloud-slow"
            />
            <span>Paso {step} de 4</span>
          </div>
        </div>

        {/* Sendero de nubes por donde pasea el bebé */}
        <div className="relative pt-16 pb-2 px-4 sm:px-8">
          <motion.div
            animate={{ left: `calc(${babyProgressPercent}% - 38px)` }}
            transition={{ type: 'spring', stiffness: 75, damping: 22 }}
            className="absolute top-0 w-[76px] h-[60px] pointer-events-none z-10"
            style={{
              left: `calc(${babyProgressPercent}% - 38px)`,
            }}
          >
            <img
              src={getThemeAsset('baby-cloud.png', themeVariant)}
              alt={`Bebé ${shortBabyName} paseando por las nubes`}
              className="w-full h-full object-contain animate-gentle-bob"
            />
          </motion.div>

          <div className="relative h-2 rounded-full bg-sky-100 overflow-hidden">
            <motion.div
              animate={{ width: `${babyProgressPercent}%` }}
              transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
              className="h-full rounded-full bg-gradient-to-r from-[#85bbe6] via-[#5a9fd4] to-[#e9c68a]"
            />
          </div>

          <div className="grid grid-cols-4 gap-1 mt-3">
            {STEPS.map((item) => {
              const isCurrent = item.id === step;
              const isDone = item.id < step;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id < step && !isTransitioning) {
                      setErrorMsg(null);
                      goToStepWithClouds(item.id);
                    }
                  }}
                  disabled={item.id > step || isTransitioning}
                  className={`flex flex-col items-center text-center gap-1 py-1 rounded-xl transition-colors ${
                    item.id <= step ? 'cursor-pointer' : 'cursor-default opacity-60'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border transition-all ${
                      isCurrent
                        ? 'bg-[#5a9fd4] text-white border-[#5a9fd4] shadow-sm scale-105'
                        : isDone
                          ? 'bg-[#5e9e88] text-white border-[#5e9e88]'
                          : 'bg-white text-[#6c8499] border-sky-200'
                    }`}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5" /> : item.id}
                  </span>
                  <span
                    className={`text-[11px] sm:text-xs font-bold ${
                      isCurrent ? 'text-[#23394d]' : 'text-[#4e677d]'
                    }`}
                  >
                    {item.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Formulario principal paso a paso */}
      <form onSubmit={handleSubmit} className="watercolor-card p-5 sm:p-8 relative">
        <input
          type="text"
          name="website"
          value={websiteTrap}
          onChange={(e) => setWebsiteTrap(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        {draftRestored && (
          <div className="mb-4 p-3 rounded-2xl bg-sky-50/90 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs text-[#23394d]">
            <span className="font-semibold">
              Recuperamos tu progreso guardado automáticamente.
            </span>
            <button
              type="button"
              onClick={clearDraftAndReset}
              className="font-bold text-[#3d7fb4] hover:underline cursor-pointer"
            >
              Empezar en blanco
            </button>
          </div>
        )}
        <Cloud
          aria-hidden="true"
          className="hidden sm:block absolute top-5 right-6 w-8 h-8 text-sky-200/70 animate-cloud-slow"
        />

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                ¿Quién nos acompaña hoy?
              </h2>
              <p className="text-sm text-[#4e677d] mt-1">
                Déjanos tu nombre y tu WhatsApp para enviarte el recordatorio cuando definamos la fecha y el lugar.
              </p>
            </div>

            {renderFamilyGroupStatusCard()}

            <div>
              <label
                htmlFor="guestName"
                className="block text-sm font-bold text-[#23394d] mb-1.5"
              >
                Tu nombre completo *
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                  <ToyBlockIcon className="w-5 h-5" />
                </span>
                <input
                  id="guestName"
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => {
                    setGuestName(e.target.value);
                    setConfirmDistinctGuests(false);
                  }}
                  placeholder="Ej: Laura Camila Benítez"
                  className="cloud-input cloud-input-toy"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="guestPhone"
                className="block text-sm font-bold text-[#23394d] mb-1.5"
              >
                Teléfono / WhatsApp *
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                  <ToyRattleIcon className="w-5 h-5" />
                </span>
                <input
                  id="guestPhone"
                  type="tel"
                  inputMode="tel"
                  required
                  value={guestPhone}
                  onChange={(e) => {
                    setGuestPhone(e.target.value);
                    setConfirmDistinctGuests(false);
                  }}
                  placeholder="Ej: 310 555 1234"
                  className="cloud-input cloud-input-toy tabular-nums"
                />
              </div>
              {checkingPhoneDuplicate && (
                <p className="text-[11px] text-[#6c8499] mt-1">
                  Verificando si este número ya tiene una confirmación registrada…
                </p>
              )}
            </div>

            {renderDuplicateAlert('step1')}

            <div className="p-3.5 rounded-2xl bg-[#f5faf7] border border-[#5e9e88]/25 flex items-start gap-2.5 text-xs text-[#3b6657]">
              <Lock className="w-4 h-4 text-[#5e9e88] shrink-0 mt-0.5" />
              <span>
                <strong>Privacidad garantizada:</strong> Tu teléfono y datos personales nunca se muestran en la página pública; solo {settings.parentsNames} pueden verlos en su panel privado.
              </span>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                Tu asistencia al Baby Shower
              </h2>
              <p className="text-sm text-[#4e677d] mt-1">
                Cuéntanos si podrás acompañarnos presencialmente y quiénes irán contigo.
              </p>
            </div>

            {renderFamilyGroupStatusCard()}

            <div
              className={`grid grid-cols-1 gap-3 ${
                (group && !isOpenGroup && group.confirmedSeatsCount > 0) ||
                hasPhoneDuplicate ||
                alreadyRegisteredByFamily
                  ? 'sm:grid-cols-3'
                  : 'sm:grid-cols-2'
              }`}
            >
              <button
                type="button"
                disabled={isGroupFull}
                onClick={() => {
                  if (isGroupFull) return;
                  setAttending(true);
                  setAlreadyRegisteredByFamily(false);
                  setErrorMsg(null);
                }}
                className={`min-h-[68px] p-4 rounded-2xl border text-left transition-all ${
                  isGroupFull
                    ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                    : attending && !alreadyRegisteredByFamily
                      ? 'bg-sky-50 border-[#5a9fd4] ring-2 ring-[#5a9fd4]/25 cursor-pointer active:scale-[0.98]'
                      : 'bg-white border-sky-100 hover:border-sky-300 cursor-pointer active:scale-[0.98]'
                }`}
              >
                <p className="text-base font-bold text-[#23394d] flex items-center gap-2">
                  <ToyRattleIcon className="w-5 h-5 shrink-0" />
                  <span>{isGroupFull ? 'Cupos completos' : '¡Sí, allí estaremos!'}</span>
                </p>
                <p className="text-xs text-[#4e677d] mt-1">
                  {isGroupFull
                    ? `Los ${group?.reservedSeats ?? 0} cupos de tu grupo ya fueron anotados.`
                    : 'Anotar mi asistencia (y la de mis acompañantes si aplica).'}
                </p>
              </button>

              {((group && !isOpenGroup && group.confirmedSeatsCount > 0) ||
                hasPhoneDuplicate ||
                alreadyRegisteredByFamily) && (
                <button
                  type="button"
                  onClick={() => {
                    setAttending(true);
                    setAlreadyRegisteredByFamily(true);
                    setErrorMsg(null);
                  }}
                  className={`min-h-[68px] p-4 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                    alreadyRegisteredByFamily
                      ? 'bg-[#f5faf7] border-[#5e9e88] ring-2 ring-[#5e9e88]/25'
                      : 'bg-white border-sky-100 hover:border-sky-300'
                  }`}
                >
                  <p className="text-base font-bold text-[#23394d] flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-[#5e9e88] shrink-0" />
                    <span>Ya me anotó un familiar</span>
                  </p>
                  <p className="text-xs text-[#4e677d] mt-1">
                    No suma cupos extra; ideal para dejar tu mensaje o regalo propio.
                  </p>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setAttending(false);
                  setAlreadyRegisteredByFamily(false);
                  setErrorMsg(null);
                }}
                className={`min-h-[68px] p-4 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                  !attending
                    ? 'bg-[#fbf5ea] border-[#d8a35d] ring-2 ring-[#d8a35d]/25'
                    : 'bg-white border-sky-100 hover:border-sky-300'
                }`}
              >
                <p className="text-base font-bold text-[#23394d] flex items-center gap-2">
                  <ToyMoonStarIcon className="w-5 h-5 shrink-0" />
                  <span>No podré asistir</span>
                </p>
                <p className="text-xs text-[#4e677d] mt-1">
                  Pero igual quiero enviar un mensaje o un detalle.
                </p>
              </button>
            </div>

            {attending && !alreadyRegisteredByFamily && hasNominalMembers && group && (
              <div className="space-y-4 pt-2">
                <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 space-y-3">
                  <div>
                    <p className="text-sm font-bold text-[#23394d]">
                      Marca quiénes asisten de {group.groupName}
                    </p>
                    <p className="text-xs text-[#4e677d]">
                      Quienes ya confirmó otro familiar aparecen bloqueados para evitar registros duplicados.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {group.members.map((member) => {
                      const confirmedBy = member.confirmedByFirstName;
                      const isChecked = Boolean(confirmedBy) || selectedMemberIds.includes(member.id);
                      return (
                        <button
                          key={member.id}
                          type="button"
                          disabled={Boolean(confirmedBy)}
                          onClick={() => {
                            if (confirmedBy) return;
                            setSelectedMemberIds((prev) =>
                              prev.includes(member.id)
                                ? prev.filter((id) => id !== member.id)
                                : [...prev, member.id],
                            );
                            setErrorMsg(null);
                          }}
                          className={`min-h-[54px] px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all ${
                            confirmedBy
                              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 opacity-85 cursor-not-allowed'
                              : isChecked
                                ? 'bg-white border-[#5a9fd4] ring-2 ring-[#5a9fd4]/20 text-[#23394d] cursor-pointer active:scale-[0.98]'
                                : 'bg-white/85 border-sky-100 hover:border-sky-300 text-[#23394d] cursor-pointer active:scale-[0.98]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                                confirmedBy
                                  ? 'bg-[#5e9e88] border-[#5e9e88] text-white'
                                  : isChecked
                                    ? 'bg-[#5a9fd4] border-[#5a9fd4] text-white'
                                    : 'bg-white border-sky-300'
                              }`}
                            >
                              {isChecked && <Check className="w-3.5 h-3.5" />}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate">{member.name}</p>
                              <p className="text-[11px] text-[#4e677d]">
                                {confirmedBy
                                  ? `Ya confirmado por ${confirmedBy}`
                                  : member.role === 'child'
                                    ? 'Niño/a'
                                    : 'Adulto'}
                              </p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {renderDuplicateAlert('step2')}

                <div>
                  <label
                    htmlFor="extraCompanionsNote"
                    className="block text-sm font-bold text-[#23394d] mb-1.5"
                  >
                    Nota adicional sobre tu asistencia (opcional)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                      <ToyStackingRingsIcon className="w-5 h-5" />
                    </span>
                    <input
                      id="extraCompanionsNote"
                      type="text"
                      value={extraCompanionsNote}
                      onChange={(e) => setExtraCompanionsNote(e.target.value)}
                      placeholder="Ej: Llegamos tipo 4pm"
                      className="cloud-input cloud-input-toy"
                    />
                  </div>
                </div>
              </div>
            )}

            {attending && !alreadyRegisteredByFamily && !hasNominalMembers && (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl bg-white border border-sky-100 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#23394d] flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-[#5a9fd4]" />
                        <span>Adultos</span>
                      </p>
                      <p className="text-xs text-[#4e677d]">Incluyéndote a ti</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAdultsCount((c) => Math.max(1, c - 1))}
                        aria-label="Restar un adulto"
                        className="w-11 h-11 rounded-full border border-sky-200 bg-sky-50/70 flex items-center justify-center text-[#23394d] active:scale-95 cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-7 text-center text-lg font-bold tabular-nums text-[#23394d]">
                        {adultsCount}
                      </span>
                      <button
                        type="button"
                        disabled={
                          Boolean(group && adultsCount + childrenCount >= maxSeatsAllowed) ||
                          adultsCount >= 15
                        }
                        onClick={() =>
                          setAdultsCount((c) => {
                            const maxTotal = group ? maxSeatsAllowed : 15;
                            if (c + childrenCount >= maxTotal) return c;
                            return Math.min(15, c + 1);
                          })
                        }
                        aria-label="Sumar un adulto"
                        className="w-11 h-11 rounded-full border border-sky-200 bg-sky-50/70 flex items-center justify-center text-[#23394d] active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-sky-100 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#23394d] flex items-center gap-1.5">
                        <Baby className="w-4 h-4 text-[#d8a35d]" />
                        <span>Niños</span>
                      </p>
                      <p className="text-xs text-[#4e677d]">Pequeños acompañantes</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setChildrenCount((c) => Math.max(0, c - 1))}
                        aria-label="Restar un niño"
                        className="w-11 h-11 rounded-full border border-sky-200 bg-sky-50/70 flex items-center justify-center text-[#23394d] active:scale-95 cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-7 text-center text-lg font-bold tabular-nums text-[#23394d]">
                        {childrenCount}
                      </span>
                      <button
                        type="button"
                        disabled={
                          Boolean(group && adultsCount + childrenCount >= maxSeatsAllowed) ||
                          childrenCount >= 15
                        }
                        onClick={() =>
                          setChildrenCount((c) => {
                            const maxTotal = group ? maxSeatsAllowed : 15;
                            if (adultsCount + c >= maxTotal) return c;
                            return Math.min(15, c + 1);
                          })
                        }
                        aria-label="Sumar un niño"
                        className="w-11 h-11 rounded-full border border-sky-200 bg-sky-50/70 flex items-center justify-center text-[#23394d] active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {group && adultsCount + childrenCount >= maxSeatsAllowed && (
                  <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-[#23394d] flex items-start gap-2">
                    <Info className="w-4 h-4 text-[#5a9fd4] shrink-0 mt-0.5" />
                    <span>
                      {isOpenGroup ? (
                        <>
                          Este enlace permite confirmar máximo{' '}
                          <strong>
                            {maxSeatsAllowed} {maxSeatsAllowed === 1 ? 'persona' : 'personas'}
                          </strong>{' '}
                          por registro.
                        </>
                      ) : (
                        <>
                          Alcanzaste el máximo de{' '}
                          <strong>
                            {maxSeatsAllowed} cupo{maxSeatsAllowed === 1 ? '' : 's'} restante{maxSeatsAllowed === 1 ? '' : 's'}
                          </strong>{' '}
                          disponible{maxSeatsAllowed === 1 ? '' : 's'} para {group.groupName}.
                        </>
                      )}
                    </span>
                  </div>
                )}

                {companionsNeeded > 0 && (
                  <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-200/75 space-y-3">
                    <div>
                      <p className="text-sm font-bold text-[#23394d]">
                        Nombres de las {companionsNeeded} persona{companionsNeeded === 1 ? '' : 's'} que anotaste contigo
                      </p>
                      <p className="text-xs text-[#4e677d]">
                        Así los demás de tu familia sabrán exactamente quiénes ya quedaron anotados en este enlace.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {companionNames.map((name, idx) => {
                        const isAdult = idx < adultsCount - 1;
                        return (
                          <div key={idx} className="relative">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                              <ToyStackingRingsIcon className="w-4 h-4" />
                            </span>
                            <input
                              type="text"
                              value={name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCompanionNames((prev) =>
                                  prev.map((item, i) => (i === idx ? val : item)),
                                );
                                setConfirmDistinctGuests(false);
                              }}
                              placeholder={
                                isAdult
                                  ? `Nombre acompañante adulto ${idx + 1}`
                                  : `Nombre niño/a ${idx - (adultsCount - 1) + 1}`
                              }
                              className="cloud-input cloud-input-toy !min-h-[44px] text-sm"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {renderDuplicateAlert('step2')}

                <div>
                  <label
                    htmlFor="extraCompanionsNote"
                    className="block text-sm font-bold text-[#23394d] mb-1.5"
                  >
                    Nota adicional sobre tu asistencia (opcional)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                      <ToyStackingRingsIcon className="w-5 h-5" />
                    </span>
                    <input
                      id="extraCompanionsNote"
                      type="text"
                      value={extraCompanionsNote}
                      onChange={(e) => setExtraCompanionsNote(e.target.value)}
                      placeholder="Ej: Llegamos tipo 4pm"
                      className="cloud-input cloud-input-toy"
                    />
                  </div>
                </div>
              </div>
            )}

            {alreadyRegisteredByFamily && (
              <div className="p-4 rounded-2xl bg-[#f5faf7] border border-[#5e9e88]/30 text-xs sm:text-sm text-[#3b6657]">
                ¡Perfecto! Tu cupo no se duplicará. En los siguientes pasos puedes elegir un regalo aparte si lo deseas y dejar tu propio mensaje en una nubecita del muro.
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                Mesa de Regalos (100% opcional)
              </h2>
              <p className="text-sm text-[#4e677d] mt-1 leading-relaxed">
                {settings.giftGratitudeNote ||
                  `Tu presencia y tu cariño son el regalo más grande para ${shortBabyName}. Si deseas sumar un granito de arena —sea cual sea el monto o detalle— lo recibimos con el corazón agradecido; cada gesto es una enorme bendición para nuestra familia.`}
              </p>
            </div>

            {group?.showGroupGiftActivity && (
              <GroupPoolSection
                group={group}
                settings={settings}
                availableCommunalGifts={communalGifts.filter((g) => g.remainingAmount > 0)}
                defaultMemberName={guestName}
                defaultMemberPhone={guestPhone}
                onRefreshData={onRefreshData}
              />
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                {
                  id: 'communal' as GiftMode,
                  label: 'Regalo Comunitario',
                  sub: 'Granito de arena',
                  Icon: ToyStackingRingsIcon,
                },
                {
                  id: 'individual' as GiftMode,
                  label: 'Regalo Individual',
                  sub: 'Lista sugerida',
                  Icon: ToyBlockIcon,
                },
                {
                  id: 'envelope' as GiftMode,
                  label: 'Lluvia de Sobres',
                  sub: 'Aporte libre',
                  Icon: ToyBottleIcon,
                },
                {
                  id: 'other' as GiftMode,
                  label: 'Otro / Solo ir',
                  sub: 'Detalle propio',
                  Icon: ToyRockingHorseIcon,
                },
              ].map((tab) => {
                const active =
                  giftMode === tab.id || (tab.id === 'other' && giftMode === 'none');
                const Icon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setGiftMode(tab.id);
                      setSelectedGiftId(null);
                    }}
                    className={`min-h-[58px] p-2.5 rounded-2xl border text-center transition-all cursor-pointer active:scale-[0.97] flex flex-col items-center justify-center ${
                      active
                        ? 'bg-[#5a9fd4] text-white border-[#5a9fd4] shadow-sm'
                        : 'bg-white text-[#23394d] border-sky-200 hover:border-[#5a9fd4]'
                    }`}
                  >
                    <p className="text-xs sm:text-sm font-bold leading-tight inline-flex items-center justify-center gap-1.5">
                      <Icon tone={active ? 'light' : 'pastel'} className="w-4 h-4 shrink-0" />
                      <span>{tab.label}</span>
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        active ? 'text-sky-50' : 'text-[#6c8499]'
                      }`}
                    >
                      {tab.sub}
                    </p>
                  </button>
                );
              })}
            </div>

            {giftMode === 'communal' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as const, label: 'Todos' },
                    { id: 'available' as const, label: 'Disponibles' },
                    { id: 'almost' as const, label: 'Casi completos' },
                    { id: 'care' as const, label: 'Lactancia y Cuidado' },
                    { id: 'travel' as const, label: 'Paseo y Sueño' },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setCommunalFilter(pill.id)}
                      className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        communalFilter === pill.id
                          ? 'bg-[#23394d] text-white border-[#23394d]'
                          : 'bg-white text-[#4e677d] border-sky-200 hover:border-[#5a9fd4]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {filteredCommunalGifts.length === 0 ? (
                  <div className="py-6 text-center space-y-2">
                    <p className="text-sm text-[#4e677d]">
                      {communalGifts.length === 0
                        ? 'Pronto agregaremos más regalos comunitarios aquí.'
                        : 'No hay regalos en este filtro ahora mismo.'}
                    </p>
                    {communalGifts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCommunalFilter('all')}
                        className="btn-cloud-secondary !min-h-[38px] text-xs"
                      >
                        Ver todos los regalos
                      </button>
                    )}
                  </div>
                ) : (
                  filteredCommunalGifts.map((gift) => (
                    <SandPaintedGiftCard
                      key={gift.id}
                      gift={gift}
                      themeVariant={themeVariant}
                      babyName={shortBabyName}
                      parentsNames={settings.parentsNames}
                      groupContributors={
                        group?.showGroupGiftActivity
                          ? group.groupGiftActivity[gift.id] ?? []
                          : []
                      }
                      isSelected={selectedGiftId === gift.id}
                      contributionAmount={contributionAmount}
                      deliveryMethod={deliveryMethod}
                      nequiNumber={settings.nequiNumber}
                      nequiQrUrl={settings.nequiQrUrl}
                      whatsappContact={settings.whatsappContact}
                      shortfallNote={settings.communalShortfallNote}
                      otherAvailableCommunalGifts={otherAvailableCommunalGifts}
                      overflowAllocations={
                        selectedGiftId === gift.id
                          ? communalDistribution.overflowAllocations
                          : []
                      }
                      overflowToEnvelope={
                        selectedGiftId === gift.id
                          ? communalDistribution.overflowToEnvelope
                          : 0
                      }
                      selectedOverflowTarget={overflowTarget}
                      onSelectGift={(id) => {
                        setErrorMsg(null);
                        setSelectedGiftId(id);
                      }}
                      onChangeAmount={setContributionAmount}
                      onChangeDeliveryMethod={setDeliveryMethod}
                      onSelectOverflowTarget={setOverflowTarget}
                    />
                  ))
                )}
              </div>
            )}

            {/* Regalos Individuales con cupos múltiples */}
            {giftMode === 'individual' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as const, label: 'Todos' },
                    { id: 'available' as const, label: 'Disponibles' },
                    { id: 'multi' as const, label: 'Varios cupos (consumibles)' },
                    { id: 'care' as const, label: 'Alimentación y Cuidado' },
                    { id: 'play' as const, label: 'Estimulación' },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setIndividualFilter(pill.id)}
                      className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        individualFilter === pill.id
                          ? 'bg-[#23394d] text-white border-[#23394d]'
                          : 'bg-white text-[#4e677d] border-sky-200 hover:border-[#5a9fd4]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {filteredIndividualGifts.length === 0 ? (
                  <div className="py-6 text-center space-y-2">
                    <p className="text-sm text-[#4e677d]">
                      No hay regalos en este filtro ahora mismo.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIndividualFilter('all')}
                      className="btn-cloud-secondary !min-h-[38px] text-xs"
                    >
                      Ver todos los regalos
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {filteredIndividualGifts.map((gift) => {
                      const isSelected = selectedGiftId === gift.id;

                      return (
                        <div
                          key={gift.id}
                          className={`watercolor-card p-5 flex flex-col justify-between transition-all ${
                            gift.isReserved
                              ? 'opacity-70 bg-slate-50/80'
                              : isSelected
                                ? 'border-[#5a9fd4] ring-2 ring-[#5a9fd4]/25'
                                : 'hover:border-[#5a9fd4]/50'
                          }`}
                        >
                          <div>
                            <div className="h-44 sm:h-48 w-full flex items-center justify-center mb-3">
                              <img
                                src={resolveThemedImageUrl(gift.imageUrl, themeVariant)}
                                alt={gift.title}
                                loading="lazy"
                                decoding="async"
                                className={`w-full h-full object-contain ${
                                  gift.isReserved ? 'grayscale opacity-45' : ''
                                }`}
                              />
                            </div>
                            <h4 className="font-storybook text-2xl font-bold text-[#23394d] leading-tight">
                              {gift.title}
                            </h4>
                            <p className="text-xs sm:text-sm text-[#4e677d] mt-1">
                              {gift.description}
                            </p>
                            {gift.targetAmount > 0 && (
                              <p className="text-xs font-bold text-[#3d7fb4] mt-2 tabular-nums">
                                Valor aprox.: {formatCop(gift.targetAmount)}
                              </p>
                            )}

                            {gift.maxUnits > 1 && (
                              <div className="mt-2.5 space-y-1">
                                <div className="flex items-center justify-between text-[11px] font-bold text-[#3d7fb4] tabular-nums">
                                  <span>
                                    {gift.isReserved
                                      ? `¡${gift.maxUnits} de ${gift.maxUnits} cupos elegidos!`
                                      : `Quedan ${gift.remainingUnits} de ${gift.maxUnits} cupos disponibles`}
                                  </span>
                                  <span>{gift.progressPercent}%</span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-sky-100 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#85bbe6] to-[#5e9e88] transition-[width] duration-400"
                                    style={{ width: `${gift.progressPercent}%` }}
                                  />
                                </div>
                              </div>
                            )}

                            {group?.showGroupGiftActivity &&
                              (group.groupGiftActivity[gift.id]?.length ?? 0) > 0 && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-1">
                                  <span className="text-[11px] font-bold text-[#4e677d]">
                                    En tu grupo:
                                  </span>
                                  {group.groupGiftActivity[gift.id].map((c, idx) => (
                                    <span
                                      key={`${c.firstName}-${idx}`}
                                      className="inline-flex items-center px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-[11px] font-bold text-[#23394d]"
                                    >
                                      {c.firstName}
                                    </span>
                                  ))}
                                </div>
                              )}
                          </div>

                          <div className="mt-3 pt-3 border-t border-sky-100 flex flex-wrap items-center gap-2">
                            {gift.isReserved ? (
                              <span className="w-full py-2.5 px-3 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#3b6657] text-center">
                                {gift.maxUnits > 1
                                  ? `¡Los ${gift.maxUnits} cupos ya fueron elegidos con cariño!`
                                  : '¡Ya fue elegido con mucho cariño!'}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setErrorMsg(null);
                                  setSelectedGiftId(gift.id);
                                }}
                                className={
                                  isSelected
                                    ? 'btn-cloud-primary !min-h-[44px] text-xs flex-1'
                                    : 'btn-cloud-secondary !min-h-[44px] text-xs flex-1'
                                }
                              >
                                {isSelected ? (
                                  <>
                                    <ToyBlockIcon tone="light" className="w-4 h-4 shrink-0" />
                                    <span>Elegido por ti</span>
                                    <Check className="w-4 h-4 shrink-0" />
                                  </>
                                ) : (
                                  <>
                                    <ToyBlockIcon className="w-4 h-4 shrink-0" />
                                    <span>
                                      {gift.maxUnits > 1 ? 'Apartar 1 cupo' : 'Elegir este regalo'}
                                    </span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {giftMode === 'envelope' && (
              <div className="p-5 rounded-2xl bg-[#fbf5ea] border border-[#e9c68a]/80 space-y-3">
                <h4 className="font-storybook text-2xl font-bold text-[#23394d]">
                  Lluvia de Sobres con Amor
                </h4>
                <p className="text-sm text-[#4e677d] leading-relaxed">
                  Si prefieres obsequiar un detalle libre, puedes llevar tu sobre el día del baby shower o enviarlo sin comisiones por Nequi / Llave Bre-B al{' '}
                  <strong className="text-[#23394d] tabular-nums">{settings.nequiNumber}</strong>.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyNequi}
                    className="btn-cloud-secondary !min-h-[44px] text-xs"
                  >
                    {copiedNequi ? (
                      <>
                        <Check className="w-4 h-4 text-[#5e9e88]" />
                        <span>¡Número copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-[#5a9fd4]" />
                        <span>Copiar Nequi / Llave ({settings.nequiNumber})</span>
                      </>
                    )}
                  </button>
                  {settings.whatsappContact && (
                    <a
                      href={buildWhatsappUrl(
                        settings.whatsappContact,
                        `Hola ${settings.parentsNames}, adjunto mi comprobante de Lluvia de Sobres para ${settings.babyName}.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-cloud-secondary !min-h-[44px] text-xs"
                    >
                      <MessageCircle className="w-4 h-4 text-[#5e9e88]" />
                      <span>Enviar comprobante</span>
                    </a>
                  )}
                </div>

                {settings.nequiQrUrl && (
                  <div className="pt-3 border-t border-[#e9c68a]/50 flex flex-wrap items-center gap-3">
                    <img
                      src={settings.nequiQrUrl}
                      alt="Código QR Nequi / Bre-B de los papás"
                      loading="lazy"
                      decoding="async"
                      className="w-28 h-28 rounded-xl bg-white p-1 border border-[#e9c68a] object-contain"
                    />
                    <div className="text-xs text-[#6f4b1d] space-y-1">
                      <p className="font-bold flex items-center gap-1">
                        <QrCode className="w-3.5 h-3.5" />
                        <span>También puedes escanear el código QR</span>
                      </p>
                      <a
                        href={settings.nequiQrUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#3d7fb4] hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Abrir QR en grande</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}

            {(giftMode === 'other' || giftMode === 'none') && (
              <div className="p-5 rounded-2xl bg-sky-50/75 border border-sky-200/70 space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setGiftMode('other')}
                    className={`min-h-[42px] px-4 rounded-full text-xs font-bold border cursor-pointer ${
                      giftMode === 'other'
                        ? 'bg-[#5a9fd4] text-white border-[#5a9fd4]'
                        : 'bg-white text-[#23394d] border-sky-200'
                    }`}
                  >
                    Llevaré otro detalle sorpresa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGiftMode('none');
                      setCustomGiftNote('');
                    }}
                    className={`min-h-[42px] px-4 rounded-full text-xs font-bold border cursor-pointer ${
                      giftMode === 'none'
                        ? 'bg-[#5a9fd4] text-white border-[#5a9fd4]'
                        : 'bg-white text-[#23394d] border-sky-200'
                    }`}
                  >
                    Solo confirmar mi asistencia
                  </button>
                </div>

                {giftMode === 'other' && (
                  <div>
                    <label
                      htmlFor="customGiftNote"
                      className="block text-sm font-bold text-[#23394d] mb-1.5"
                    >
                      ¿Qué detalle te gustaría llevar? (opcional, puedes dejarlo en blanco si es sorpresa)
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                        <ToyRockingHorseIcon className="w-5 h-5" />
                      </span>
                      <input
                        id="customGiftNote"
                        type="text"
                        value={customGiftNote}
                        onChange={(e) => setCustomGiftNote(e.target.value)}
                        placeholder="Ej: Pañales etapa RN, ropita o detalle sorpresa"
                        className="cloud-input cloud-input-toy"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                Un mensaje de amor para {shortBabyName}
              </h2>
              <p className="text-sm text-[#4e677d] mt-1">
                Escribe una bendición o unas palabras bonitas: tu mensaje aparecerá flotando en una nubecita del Mural de Deseos (y luego los papás podrán imprimirlo como recuerdo).
              </p>
            </div>

            <div>
              <label
                htmlFor="dedicationMessage"
                className="block text-sm font-bold text-[#23394d] mb-1.5"
              >
                Tu mensaje o bendición (opcional)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-3.5">
                  <ToyMoonStarIcon className="w-5 h-5" />
                </span>
                <textarea
                  id="dedicationMessage"
                  rows={4}
                  value={dedicationMessage}
                  onChange={(e) => setDedicationMessage(e.target.value)}
                  placeholder={`Ej: Bienvenido/a ${shortBabyName}, que Dios ilumine siempre cada uno de tus pasos...`}
                  className="cloud-input cloud-input-toy !min-h-[120px] resize-y"
                />
              </div>
            </div>

            {dedicationMessage.trim().length > 0 && (
              <div className="p-4 rounded-2xl bg-sky-50/75 border border-sky-200/80 space-y-3">
                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#23394d]">
                  <Cloud className="w-4 h-4 text-[#5a9fd4] shrink-0 mt-0.5" />
                  <span>
                    <strong>Tu mensaje brillará en el Muro de Deseos en las Nubes.</strong>{' '}
                    Tu teléfono nunca se muestra; si quieres, personaliza cómo quieres firmar tu nubecita:
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="publicDisplayAlias"
                    className="block text-xs font-bold text-[#23394d] mb-1"
                  >
                    Firma en tu nubecita (opcional)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                      <ToyPacifierIcon className="w-5 h-5" />
                    </span>
                    <input
                      id="publicDisplayAlias"
                      type="text"
                      value={publicDisplayAlias}
                      onChange={(e) => setPublicDisplayAlias(e.target.value)}
                      placeholder={`Ej: ${guestName.split(' ')[0] || 'Tía Laura'}`}
                      className="cloud-input cloud-input-toy"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-white border border-sky-100 text-xs sm:text-sm text-[#4e677d] space-y-1">
              <p className="font-bold text-[#23394d]">Resumen de tu confirmación:</p>
              <p>• Nombre: {guestName}</p>
              <p>
                • Asistencia:{' '}
                {alreadyRegisteredByFamily
                  ? 'Sí asistiré (cupo ya registrado por familiar)'
                  : attending
                    ? `Sí asistiré (${adultsCount} adulto${adultsCount === 1 ? '' : 's'}${
                        childrenCount > 0 ? `, ${childrenCount} niño(s)` : ''
                      })`
                    : 'No podré asistir'}
              </p>
              {hasNominalMembers && attending && !alreadyRegisteredByFamily && selectedMembersList.length > 0 && (
                <p>
                  • Integrantes seleccionados:{' '}
                  {selectedMembersList.map((m) => m.name).join(', ')}
                </p>
              )}
              {!hasNominalMembers && compiledCompanionsNotes && !alreadyRegisteredByFamily && (
                <p>• Acompañantes: {compiledCompanionsNotes}</p>
              )}
              <p>
                • Regalo:{' '}
                {selectedGift
                  ? giftMode === 'communal'
                    ? `${formatCop(communalDistribution.primaryAmount)} para ${selectedGift.title}` +
                      communalDistribution.overflowAllocations
                        .map((a) => ` + ${formatCop(a.amount)} para ${a.giftTitle}`)
                        .join('') +
                      (communalDistribution.overflowToEnvelope > 0
                        ? ` + ${formatCop(communalDistribution.overflowToEnvelope)} a Lluvia de Sobres`
                        : '')
                    : selectedGift.title
                  : giftMode === 'envelope'
                    ? 'Lluvia de sobres'
                    : giftMode === 'other'
                      ? customGiftNote || 'Otro detalle sorpresa'
                      : 'Solo confirmación de asistencia'}
              </p>
            </div>
          </div>
        )}

        {groupConflict && (
          <div
            role="alert"
            className="mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-3 text-left"
          >
            <div className="flex items-start gap-2.5 text-sm text-amber-950">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">
                  {group
                    ? 'Tu familia acaba de registrar cupos en este enlace'
                    : 'Ya encontramos una confirmación con este número'}
                </p>
                <p className="text-xs sm:text-sm text-amber-900">{groupConflict.message}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAttending(true);
                  setAlreadyRegisteredByFamily(true);
                  setSelectedMemberIds([]);
                  setGroupConflict(null);
                  setErrorMsg(null);
                }}
                className="btn-cloud-primary !min-h-[42px] text-xs !px-4"
              >
                <UserCheck className="w-4 h-4" />
                <span>Cambiar a &ldquo;Ya me anotó un familiar&rdquo; (0 cupos)</span>
              </button>

              {(groupConflict.code === 'GROUP_SEATS_EXCEEDED' ||
                groupConflict.code === 'MEMBERS_ALREADY_CONFIRMED') &&
                !isGroupFull && (
                  <button
                    type="button"
                    onClick={() => {
                      setGroupConflict(null);
                      setErrorMsg(null);
                      goToStepWithClouds(2);
                    }}
                    className="btn-cloud-secondary !min-h-[42px] text-xs !px-4"
                  >
                    <span>Ajustar cupos / integrantes</span>
                  </button>
                )}

              {(groupConflict.code === 'NAME_OVERLAP' ||
                groupConflict.code === 'DUPLICATE_PHONE') &&
                !isGroupFull && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDistinctGuests(true);
                      setGroupConflict(null);
                      setErrorMsg(null);
                    }}
                    className="btn-cloud-secondary !min-h-[42px] text-xs !px-4"
                  >
                    <span>Son personas distintas, confirmar igual</span>
                  </button>
                )}
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-sm font-semibold text-rose-800"
          >
            {errorMsg}
          </div>
        )}

        {/* Controles de navegación */}
        <div className="mt-6 pt-5 border-t border-sky-100 flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              disabled={isTransitioning}
              onClick={handlePrev}
              className="btn-cloud-secondary text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <ToyPacifierIcon className="w-4 h-4 shrink-0" />
              <span>Anterior</span>
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button
              type="button"
              disabled={isTransitioning}
              onClick={handleNext}
              className="btn-cloud-primary text-sm sm:text-base ml-auto"
            >
              <ToyBlockIcon tone="light" className="w-4 h-4 shrink-0" />
              <span>Siguiente nube</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting || isTransitioning}
              className="btn-cloud-primary text-sm sm:text-base ml-auto"
            >
              <ToyRattleIcon tone="light" className="w-4 h-4 shrink-0" />
              <span>{submitting ? 'Guardando...' : 'Confirmar mi asistencia'}</span>
              <Sparkles className="w-4 h-4" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
