'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  HandCoins,
  MessageCircle,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { formatCop } from '@/lib/format';
import type {
  DeliveryMethod,
  PublicEventSettings,
  PublicGift,
  PublicGroupGreeting,
  PublicGroupPool,
} from '@/lib/types';
import { CloudSelect } from './CloudSelect';

interface GroupPoolSectionProps {
  group: PublicGroupGreeting;
  settings: PublicEventSettings;
  availableCommunalGifts: PublicGift[];
  defaultMemberName: string;
  defaultMemberPhone: string;
  onRefreshData: () => Promise<void>;
}

export const GroupPoolSection: React.FC<GroupPoolSectionProps> = ({
  group,
  settings,
  availableCommunalGifts,
  defaultMemberName,
  defaultMemberPhone,
  onRefreshData,
}) => {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedPoolId, setSelectedPoolId] = useState<string | null>(
    group.groupPools[0]?.id ?? null,
  );

  // Estado creación nueva vaquita
  const [poolGiftId, setPoolGiftId] = useState<string>(
    availableCommunalGifts[0]?.id ?? 'free',
  );
  const [poolTitle, setPoolTitle] = useState('');
  const [poolTargetAmount, setPoolTargetAmount] = useState('');
  const [poolNote, setPoolNote] = useState('');
  const [creatorName, setCreatorName] = useState(defaultMemberName);
  const [creatorPhone, setCreatorPhone] = useState(defaultMemberPhone);
  const [initialAmount, setInitialAmount] = useState('50000');

  // Estado sumarse a vaquita existente
  const [pledgeName, setPledgeName] = useState(defaultMemberName);
  const [pledgePhone, setPledgePhone] = useState(defaultMemberPhone);
  const [pledgeAmount, setPledgeAmount] = useState('50000');
  const [pledgeDelivery, setPledgeDelivery] = useState<DeliveryMethod>('nequi_llave');

  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedPool: PublicGroupPool | null = useMemo(
    () => group.groupPools.find((p) => p.id === selectedPoolId) ?? group.groupPools[0] ?? null,
    [group.groupPools, selectedPoolId],
  );

  const resolvedCreateTitle = useMemo(() => {
    if (poolGiftId !== 'free') {
      const matched = availableCommunalGifts.find((g) => g.id === poolGiftId);
      if (matched && !poolTitle.trim()) {
        return `Vaquita ${group.groupName}: ${matched.title}`;
      }
    }
    return poolTitle.trim();
  }, [poolGiftId, availableCommunalGifts, poolTitle, group.groupName]);

  const handleCreatePool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setFeedbackMsg(null);

    const name = (creatorName || defaultMemberName).trim();
    if (name.length < 2) {
      setErrorMsg('Escribe tu nombre para crear la vaquita grupal.');
      return;
    }
    if (resolvedCreateTitle.length < 3) {
      setErrorMsg('Escribe un nombre para la vaquita grupal.');
      return;
    }

    const parsedInit = parseInt(initialAmount, 10);
    const cleanInit = Number.isFinite(parsedInit) && parsedInit >= 1000 ? parsedInit : 0;
    const phone = (creatorPhone || defaultMemberPhone).trim();
    if (cleanInit > 0 && !/^\+?\d{7,15}$/.test(phone.replace(/[^\d+]/g, ''))) {
      setErrorMsg('Para registrar tu aporte inicial ingresa un teléfono válido.');
      return;
    }

    const matchedGift =
      poolGiftId !== 'free'
        ? availableCommunalGifts.find((g) => g.id === poolGiftId) ?? null
        : null;
    const parsedTarget = parseInt(poolTargetAmount, 10);
    const targetAmount =
      matchedGift
        ? matchedGift.remainingAmount
        : Number.isFinite(parsedTarget) && parsedTarget > 0
          ? parsedTarget
          : null;

    const isSuperPoolMode = Boolean(group.superGroup?.shareGiftActivity);

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/group-pools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          groupSlug: group.slug,
          giftId: matchedGift ? matchedGift.id : null,
          title: resolvedCreateTitle,
          targetAmount,
          note: poolNote.trim() || null,
          createdByName: name,
          initialPhone: phone,
          initialAmount: cleanInit,
          deliveryMethod: pledgeDelivery,
          shareWithSuperGroup: isSuperPoolMode,
        }),
      });
      const json = (await res.json()) as { error?: string; pool?: PublicGroupPool };
      if (!res.ok) {
        setErrorMsg(json.error || 'No pudimos crear la vaquita grupal.');
        return;
      }
      setShowCreateForm(false);
      setPoolTitle('');
      setPoolNote('');
      if (json.pool) setSelectedPoolId(json.pool.id);
      setFeedbackMsg(
        isSuperPoolMode
          ? `¡Vaquita creada para ${group.superGroup!.name}! Ya pueden sumarse desde cualquier familia.`
          : '¡Vaquita grupal creada! Ya puedes compartirla en el chat de tu grupo.',
      );
      await onRefreshData();
    } catch {
      setErrorMsg('Error de conexión al crear la vaquita.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinPool = async (poolId: string) => {
    if (submitting) return;
    setErrorMsg(null);
    setFeedbackMsg(null);

    const name = (pledgeName || defaultMemberName).trim();
    const phone = (pledgePhone || defaultMemberPhone).trim();
    const amount = parseInt(pledgeAmount, 10);

    if (name.length < 2) {
      setErrorMsg('Escribe tu nombre para sumarte a la vaquita.');
      return;
    }
    if (!/^\+?\d{7,15}$/.test(phone.replace(/[^\d+]/g, ''))) {
      setErrorMsg('Escribe tu WhatsApp o teléfono válido.');
      return;
    }
    if (!Number.isFinite(amount) || amount < 1000) {
      setErrorMsg('El aporte mínimo es $1.000 COP.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/group-pools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pledge',
          groupSlug: group.slug,
          poolId,
          memberName: name,
          memberPhone: phone,
          amount,
          deliveryMethod: pledgeDelivery,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'No pudimos registrar tu aporte en la vaquita.');
        return;
      }
      setFeedbackMsg('¡Tu aporte quedó anotado en la vaquita del grupo! Gracias por tanto cariño.');
      await onRefreshData();
    } catch {
      setErrorMsg('Error de conexión al anotar tu aporte.');
    } finally {
      setSubmitting(false);
    }
  };

  const isSuperPoolMode = Boolean(group.superGroup?.shareGiftActivity);
  const scopeTitle = isSuperPoolMode
    ? `Vaquita de la Súper Familia · ${group.superGroup!.name}`
    : `Vaquita Grupal · ${group.groupName}`;

  const buildGroupShareWhatsappLink = (pool: PublicGroupPool) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const targetSlug = isSuperPoolMode ? group.superGroup!.slug : group.slug;
    const link = `${origin}/invitacion/${encodeURIComponent(targetSlug)}`;
    const participantsText =
      pool.pledges.length > 0
        ? pool.pledges.map((pl) => `• ${pl.firstName}: ${formatCop(pl.amount)}`).join('\n')
        : '• Aún nadie se anota, ¡sé el primero!';
    const targetLabel = pool.targetAmount
      ? `Meta sugerida: ${formatCop(pool.targetAmount)} (llevamos ${formatCop(pool.totalAmount)})`
      : `Llevamos reunido: ${formatCop(pool.totalAmount)} (aporte libre)`;

    const greetingLine = isSuperPoolMode
      ? `¡Hola ${group.superGroup!.name}!`
      : `¡Hola equipo ${group.groupName}!`;

    const text = [
      greetingLine,
      `Armamos una vaquita para el Baby Shower de ${settings.babyName}:`,
      `*${pool.title}*`,
      targetLabel,
      `Participantes hasta ahora:\n${participantsText}`,
      `Anótate aquí con el monto que desees: ${link}`,
    ].join('\n\n');

    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-sky-50/85 border border-sky-200/80 space-y-4 text-left">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs sm:text-sm font-bold text-[#23394d] flex items-center gap-1.5">
            <HandCoins className="w-4 h-4 text-[#d8a35d]" />
            <span>{scopeTitle}</span>
          </p>
          <p className="text-xs text-[#4e677d] mt-1 leading-relaxed">
            {isSuperPoolMode
              ? 'Todas las familias de este súper grupo comparten esta vaquita para coordinar juntas un regalo especial o una meta libre.'
              : 'Como son un grupo cercano, pueden coordinar entre ustedes un regalo especial o una vaquita libre con el monto que cada uno desee aportar.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCreateForm((prev) => !prev);
            setErrorMsg(null);
            setFeedbackMsg(null);
          }}
          className="btn-cloud-secondary !min-h-[40px] text-xs !px-3.5 shrink-0"
        >
          <Plus className="w-3.5 h-3.5 text-[#5a9fd4]" />
          <span>{showCreateForm ? 'Cerrar' : 'Armar nueva vaquita'}</span>
        </button>
      </div>

      {showCreateForm && (
        <div className="p-4 rounded-2xl bg-white/95 border border-sky-200 space-y-3">
          <p className="text-xs sm:text-sm font-bold text-[#23394d]">
            Crear vaquita para {group.groupName}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#23394d] mb-1">
                ¿Para qué es la vaquita?
              </label>
              <CloudSelect
                size="sm"
                value={poolGiftId}
                onChange={(val) => setPoolGiftId(val)}
                ariaLabel="Objetivo de la vaquita"
                searchable={availableCommunalGifts.length > 5}
                searchPlaceholder="Buscar regalo…"
                options={[
                  ...availableCommunalGifts.map((g) => ({
                    value: g.id,
                    label: g.title,
                    description: `Faltan ${formatCop(g.remainingAmount)}`,
                  })),
                  {
                    value: 'free',
                    label: 'Vaquita libre / Regalo elegido por el grupo',
                  },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#23394d] mb-1">
                Título visible para el grupo *
              </label>
              <input
                type="text"
                value={poolTitle}
                onChange={(e) => setPoolTitle(e.target.value)}
                placeholder={
                  poolGiftId === 'free'
                    ? 'Ej: Bono pañales / Silla entre Ravens'
                    : `Vaquita ${group.groupName}`
                }
                className="cloud-input text-xs !min-h-[42px]"
              />
            </div>

            {poolGiftId === 'free' && (
              <div>
                <label className="block text-xs font-bold text-[#23394d] mb-1">
                  Meta sugerida en COP (opcional, vacío = libre)
                </label>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={poolTargetAmount}
                  onChange={(e) => setPoolTargetAmount(e.target.value)}
                  placeholder="Ej: 400000 (o déjalo vacío)"
                  className="cloud-input text-xs !min-h-[42px] tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#23394d] mb-1">
                Tu nombre *
              </label>
              <input
                type="text"
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder="Ej: Camilo Pérez"
                className="cloud-input text-xs !min-h-[42px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#23394d] mb-1">
                Tu WhatsApp (privado, solo para papás)
              </label>
              <input
                type="tel"
                value={creatorPhone}
                onChange={(e) => setCreatorPhone(e.target.value)}
                placeholder="3001234567"
                className="cloud-input text-xs !min-h-[42px] tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#23394d] mb-1">
                Tu aporte inicial en COP (0 si solo creas)
              </label>
              <input
                type="number"
                min={0}
                step={5000}
                value={initialAmount}
                onChange={(e) => setInitialAmount(e.target.value)}
                className="cloud-input text-xs !min-h-[42px] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#23394d] mb-1">
              Nota para el grupo (opcional)
            </label>
            <input
              type="text"
              value={poolNote}
              onChange={(e) => setPoolNote(e.target.value)}
              placeholder="Ej: Cada uno aporta lo que le nazca, luego hacemos la transferencia juntos"
              className="cloud-input text-xs !min-h-[42px]"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={handleCreatePool}
              disabled={submitting}
              className="btn-cloud-primary !min-h-[42px] text-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{submitting ? 'Creando...' : 'Crear vaquita del grupo'}</span>
            </button>
          </div>
        </div>
      )}

      {group.groupPools.length > 0 ? (
        <div className="space-y-3">
          {group.groupPools.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {group.groupPools.map((pool) => (
                <button
                  key={pool.id}
                  type="button"
                  onClick={() => setSelectedPoolId(pool.id)}
                  className={`min-h-[34px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                    selectedPool?.id === pool.id
                      ? 'bg-[#5a9fd4] text-white border-[#5a9fd4]'
                      : 'bg-white text-[#23394d] border-sky-200'
                  }`}
                >
                  {pool.title}
                </button>
              ))}
            </div>
          )}

          {selectedPool && (
            <div className="p-4 rounded-2xl bg-white/95 border border-sky-200 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-storybook text-xl font-bold text-[#23394d]">
                      {selectedPool.title}
                    </h4>
                    {selectedPool.scopeLabel && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-[#3d7fb4]">
                        Súper Familia: {selectedPool.scopeLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#6c8499]">
                    Iniciada por {selectedPool.createdByFirstName}
                    {selectedPool.note ? ` · ${selectedPool.note}` : ''}
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#fbf5ea] border border-[#e9c68a] text-xs font-bold text-[#6f4b1d] tabular-nums">
                  {selectedPool.targetAmount
                    ? `${formatCop(selectedPool.totalAmount)} / ${formatCop(selectedPool.targetAmount)}`
                    : `Reunido: ${formatCop(selectedPool.totalAmount)}`}
                </span>
              </div>

              {selectedPool.targetAmount && selectedPool.targetAmount > 0 && (
                <div className="h-2.5 w-full rounded-full bg-sky-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#85bbe6] to-[#5e9e88]"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((selectedPool.totalAmount / selectedPool.targetAmount) * 100),
                      )}%`,
                    }}
                  />
                </div>
              )}

              {/* Lista de compañeros del mismo grupo anotados */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#3d7fb4] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    Participantes de {selectedPool.scopeLabel || group.groupName} ({selectedPool.pledges.length}):
                  </span>
                </p>
                {selectedPool.pledges.length === 0 ? (
                  <p className="text-xs text-[#6c8499]">
                    Aún no hay aportes registrados. ¡Sé el primero en anotarte con el valor que desees!
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedPool.pledges.map((pl) => (
                      <span
                        key={pl.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200/80 text-xs font-bold text-[#23394d] tabular-nums"
                      >
                        <CheckCircle2 className="w-3 h-3 text-[#5e9e88]" />
                        <span>
                          {pl.firstName}: {formatCop(pl.amount)}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Formulario rápido para anotarse en esta vaquita */}
              <div className="pt-3 border-t border-sky-100 space-y-2.5">
                <p className="text-xs font-bold text-[#23394d]">
                  Sumarme a esta vaquita con el monto que desee:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={pledgeName}
                    onChange={(e) => setPledgeName(e.target.value)}
                    placeholder="Tu nombre completo"
                    className="cloud-input text-xs !min-h-[42px]"
                  />
                  <input
                    type="tel"
                    value={pledgePhone}
                    onChange={(e) => setPledgePhone(e.target.value)}
                    placeholder="Tu WhatsApp"
                    className="cloud-input text-xs !min-h-[42px] tabular-nums"
                  />
                  <input
                    type="number"
                    min={1000}
                    step={5000}
                    value={pledgeAmount}
                    onChange={(e) => setPledgeAmount(e.target.value)}
                    placeholder="Monto COP"
                    className="cloud-input text-xs !min-h-[42px] tabular-nums"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CloudSelect
                    size="sm"
                    value={pledgeDelivery}
                    onChange={(val) => setPledgeDelivery(val as DeliveryMethod)}
                    ariaLabel="Método de entrega del aporte"
                    className="sm:w-[250px]"
                    options={[
                      { value: 'nequi_llave', label: 'Transferencia Nequi / Bre-B' },
                      { value: 'in_person', label: 'Entrega en persona' },
                      { value: 'envelope', label: 'En sobre el día del evento' },
                      { value: 'buy_directly', label: 'Compra directa del grupo' },
                    ]}
                  />

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={buildGroupShareWhatsappLink(selectedPool)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-cloud-secondary !min-h-[40px] text-xs !px-3.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#5e9e88]" />
                      <span>Compartir al chat del grupo</span>
                    </a>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleJoinPool(selectedPool.id)}
                      className="btn-cloud-primary !min-h-[40px] text-xs !px-4"
                    >
                      <span>{submitting ? 'Anotando...' : 'Anotar mi aporte'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        !showCreateForm && (
          <p className="text-xs text-[#4e677d] italic">
            Aún no han armado una vaquita grupal en {group.groupName}. Pulsa &ldquo;Armar nueva vaquita&rdquo; si quieren organizarse entre varios para un regalo especial o una meta libre.
          </p>
        )
      )}

      {feedbackMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
          {feedbackMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}
    </div>
  );
};
