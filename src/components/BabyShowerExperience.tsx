'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Lock, Moon, Search, Sun, UserCheck, Users } from 'lucide-react';
import { getShortBabyName, getThemeAsset } from '@/lib/theme-assets';
import type { PublicBootstrapPayload } from '@/lib/types';
import { CloudTransition, type CloudCurtainPhase } from './CloudTransition';
import { CloudWishesMural } from './CloudWishesMural';
import { LullabyPlayer } from './LullabyPlayer';
import { RsvpWizard } from './RsvpWizard';
import { StardustTrail } from './StardustTrail';
import { StarryNightBackdrop } from './StarryNightBackdrop';
import { StorybookIntro } from './StorybookIntro';
import { WatercolorCloudsBackdrop } from './WatercolorCloudsBackdrop';

interface BabyShowerExperienceProps {
  initialData: PublicBootstrapPayload;
}

const INTRO_SEEN_KEY = 'baby_shower_intro_seen_v1';
export const MY_RSVP_STORAGE_KEY = 'baby_shower_my_rsvp_v1';

export const BabyShowerExperience: React.FC<BabyShowerExperienceProps> = ({
  initialData,
}) => {
  const [data, setData] = useState<PublicBootstrapPayload>(initialData);
  const [phase, setPhase] = useState<'intro' | 'pick_family' | 'form' | 'mural'>('intro');
  const [curtainPhase, setCurtainPhase] = useState<CloudCurtainPhase>('idle');
  const [alreadySeen, setAlreadySeen] = useState(false);
  const [savedGuestHint, setSavedGuestHint] = useState<{ firstName: string } | null>(null);
  const [startInLookupMode, setStartInLookupMode] = useState(false);
  const [familySearch, setFamilySearch] = useState('');
  const [loadingFamilySlug, setLoadingFamilySlug] = useState<string | null>(null);
  const [familyPickError, setFamilyPickError] = useState<string | null>(null);
  // Arranca SIEMPRE en modo claro; el usuario puede activar el cielo nocturno estrellado manualmente
  const [colorMode, setColorMode] = useState<'light' | 'dark'>('light');

  const timersRef = useRef<number[]>([]);
  const muralSectionRef = useRef<HTMLDivElement | null>(null);

  const themeVariant = data.settings.themeVariant ?? 'boy';
  const fontPreset = data.settings.fontPreset ?? 'fredoka';
  const shortBabyName = getShortBabyName(data.settings.babyName);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = themeVariant;
    root.dataset.colorMode = colorMode;
    root.dataset.font = fontPreset;
  }, [themeVariant, colorMode, fontPreset]);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(INTRO_SEEN_KEY) === '1') {
        setAlreadySeen(true);
      }
      const rawRsvp = window.localStorage.getItem(MY_RSVP_STORAGE_KEY);
      if (rawRsvp) {
        const parsed = JSON.parse(rawRsvp) as { guestToken?: string; firstName?: string };
        if (parsed.guestToken && parsed.firstName) {
          setSavedGuestHint({ firstName: parsed.firstName });
        }
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const slug = data.group?.slug ?? data.superGroupLanding?.slug ?? '';
      const query = slug ? `?grupo=${encodeURIComponent(slug)}` : '';
      const res = await fetch(`/api/public/bootstrap${query}`, { cache: 'no-store' });
      if (res.ok) {
        const nextData = (await res.json()) as PublicBootstrapPayload;
        setData(nextData);
      }
    } catch {
      // Mantener datos actuales si falla el refresco
    }
  }, [data.group?.slug, data.superGroupLanding?.slug]);

  const markIntroSeen = () => {
    try {
      window.localStorage.setItem(INTRO_SEEN_KEY, '1');
      setAlreadySeen(true);
    } catch {
      // Ignorar
    }
  };

  const runCloudCurtain = useCallback(
    (onMidpoint: () => void) => {
      if (curtainPhase !== 'idle') return;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced) {
        onMidpoint();
        return;
      }

      setCurtainPhase('closing');

      const t1 = window.setTimeout(() => {
        onMidpoint();
      }, 560);

      const t2 = window.setTimeout(() => {
        setCurtainPhase('opening');
      }, 620);

      const t3 = window.setTimeout(() => {
        setCurtainPhase('idle');
      }, 1220);

      timersRef.current.push(t1, t2, t3);
    },
    [curtainPhase],
  );

  const openConfirmTarget = () => {
    markIntroSeen();
    setStartInLookupMode(false);
    const shouldPickFamily = Boolean(
      !data.group && data.superGroupLanding && data.superGroupLanding.families.length > 0,
    );
    runCloudCurtain(() => {
      setPhase(shouldPickFamily ? 'pick_family' : 'form');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleStartWithCloudTransition = () => openConfirmTarget();
  const handleSkipIntro = () => openConfirmTarget();

  const handleOpenMyRsvp = () => {
    markIntroSeen();
    setStartInLookupMode(true);
    runCloudCurtain(() => {
      setPhase('form');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleSelectFamily = async (slug: string) => {
    if (loadingFamilySlug) return;
    setFamilyPickError(null);
    setLoadingFamilySlug(slug);
    try {
      const res = await fetch(`/api/public/bootstrap?grupo=${encodeURIComponent(slug)}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        setFamilyPickError('No pudimos cargar los datos de esa familia. Intenta de nuevo.');
        return;
      }
      const nextData = (await res.json()) as PublicBootstrapPayload;
      try {
        window.history.replaceState(null, '', `/invitacion/${encodeURIComponent(slug)}`);
      } catch {
        // Ignorar si history API no permite replaceState
      }
      setStartInLookupMode(false);
      runCloudCurtain(() => {
        setData(nextData);
        setPhase('form');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    } catch {
      setFamilyPickError('Error de conexión al abrir tu familia.');
    } finally {
      setLoadingFamilySlug(null);
    }
  };

  const handleOpenMural = () => {
    markIntroSeen();
    runCloudCurtain(() => {
      setPhase('mural');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleScrollToMural = () => {
    if (phase === 'intro' || phase === 'pick_family') {
      handleOpenMural();
      return;
    }
    muralSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleBackToIntro = () => {
    setStartInLookupMode(false);
    runCloudCurtain(() => {
      setPhase('intro');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleLogoClick = () => {
    if (phase !== 'intro') {
      handleBackToIntro();
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const filteredSuperFamilies = (data.superGroupLanding?.families ?? []).filter((fam) => {
    const q = familySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      fam.groupName.toLowerCase().includes(q) ||
      (fam.memberFirstNames ?? []).some((n) => n.toLowerCase().includes(q)) ||
      fam.confirmedFirstNames.some((n) => n.toLowerCase().includes(q))
    );
  });

  return (
    <main className="relative flex flex-col min-h-[100dvh]">
      <StarryNightBackdrop visible={colorMode === 'dark'} themeVariant={themeVariant} />
      <WatercolorCloudsBackdrop themeVariant={themeVariant} colorMode={colorMode} />
      <StardustTrail themeVariant={themeVariant} />

      {/* Logo en acuarela arriba a la izquierda */}
      <button
        type="button"
        onClick={handleLogoClick}
        aria-label={
          phase !== 'intro'
            ? `Volver a la portada de ${shortBabyName}`
            : `Inicio — Baby Shower de ${shortBabyName}`
        }
        title={`Baby Shower de ${shortBabyName}`}
        className="fixed top-4 left-4 z-50 min-h-[44px] px-2.5 sm:px-3.5 py-1.5 rounded-full bg-white/90 backdrop-blur-md border border-sky-200/80 shadow-[0_8px_22px_-8px_rgba(35,57,77,0.22)] flex items-center gap-2 hover:bg-white active:scale-[0.97] transition-[transform,background-color] duration-150 cursor-pointer"
      >
        <img
          src={getThemeAsset('logo-bebe.png', themeVariant)}
          alt={`Logo acuarela ${shortBabyName}`}
          className="w-8 h-8 object-contain shrink-0"
        />
        <span className="hidden min-[420px]:inline font-storybook text-base sm:text-lg font-bold text-[#23394d] leading-none pr-1">
          {shortBabyName}
        </span>
      </button>

      {/* Controles arriba a la derecha: selector de cielo nocturno + música de cuna */}
      <div className="fixed top-4 right-4 z-50 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setColorMode((prev) => (prev === 'light' ? 'dark' : 'light'))}
          aria-label={
            colorMode === 'dark'
              ? 'Cambiar a modo día luminoso'
              : 'Cambiar a cielo nocturno estrellado'
          }
          title={colorMode === 'dark' ? 'Modo día' : 'Cielo estrellado (noche)'}
          className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-full bg-white/90 backdrop-blur-md border border-sky-200/80 shadow-[0_8px_22px_-8px_rgba(35,57,77,0.22)] flex items-center justify-center gap-1.5 text-xs font-bold text-[#23394d] hover:bg-white active:scale-[0.97] transition-[transform,background-color] duration-150 cursor-pointer"
        >
          {colorMode === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-[#d8a35d]" />
              <span className="hidden sm:inline">Día</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-[#5a9fd4]" />
              <span className="hidden sm:inline">Noche</span>
            </>
          )}
        </button>

        <LullabyPlayer inline />
      </div>

      <CloudTransition
        phase={curtainPhase}
        themeVariant={themeVariant}
        colorMode={colorMode}
      />

      <div className="flex-1 flex flex-col">
        {phase === 'intro' && (
          <StorybookIntro
            settings={data.settings}
            group={data.group}
            superGroupLanding={data.superGroupLanding ?? null}
            savedGuestHint={savedGuestHint}
            colorMode={colorMode}
            alreadySeen={alreadySeen}
            wishesCount={data.wishes.length}
            onStartConfirm={handleStartWithCloudTransition}
            onSkipToForm={handleSkipIntro}
            onOpenMural={handleOpenMural}
            onOpenMyRsvp={handleOpenMyRsvp}
          />
        )}

        {phase === 'pick_family' && data.superGroupLanding && (
          <section className="px-4 pt-20 pb-8 max-w-3xl mx-auto w-full">
            <div className="watercolor-card p-5 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleBackToIntro}
                  className="btn-cloud-secondary !min-h-[40px] text-xs !px-3.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Volver a la portada</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenMyRsvp}
                  className="btn-cloud-secondary !min-h-[40px] text-xs !px-3.5 border-emerald-300 bg-emerald-50/90 text-emerald-900"
                >
                  <UserCheck className="w-3.5 h-3.5 text-[#5e9e88]" />
                  <span>¿Ya te inscribiste? Ver o cambiar mis regalos</span>
                </button>
              </div>

              <div className="text-center space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-xs font-bold text-[#3d7fb4]">
                  <Users className="w-3.5 h-3.5" />
                  <span>{data.superGroupLanding.name}</span>
                </span>
                <h2 className="font-storybook text-3xl font-bold text-[#23394d]">
                  Elige tu familia para confirmar
                </h2>
                <p className="text-sm text-[#4e677d] max-w-lg mx-auto">
                  {data.superGroupLanding.customMessage ||
                    'Cada familia tiene sus propios cupos y comparten las vaquitas y actividad de regalos del grupo.'}
                </p>
              </div>

              {data.superGroupLanding.families.length > 5 && (
                <div className="relative max-w-md mx-auto">
                  <Search className="w-4 h-4 text-[#6c8499] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={familySearch}
                    onChange={(e) => setFamilySearch(e.target.value)}
                    placeholder="Buscar tu familia o nombre…"
                    className="cloud-input !pl-10 !min-h-[44px] text-sm"
                  />
                </div>
              )}

              {familyPickError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
                  {familyPickError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredSuperFamilies.map((fam) => {
                  const isFull = !fam.isOpenGroup && fam.remainingSeats <= 0;
                  const isLoading = loadingFamilySlug === fam.slug;
                  return (
                    <button
                      key={fam.slug}
                      type="button"
                      disabled={Boolean(loadingFamilySlug)}
                      onClick={() => handleSelectFamily(fam.slug)}
                      className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer active:scale-[0.98] disabled:opacity-60 ${
                        isFull
                          ? 'bg-emerald-50/55 border-emerald-200 hover:border-emerald-300'
                          : 'bg-white border-sky-200 hover:border-[#5a9fd4]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="font-bold text-[#23394d] text-base leading-tight">
                            {fam.groupName}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border tabular-nums shrink-0 ${
                              isFull
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                : 'bg-sky-50 text-[#3d7fb4] border-sky-200'
                            }`}
                          >
                            {fam.isOpenGroup
                              ? `Grupo libre · máx. ${fam.maxSeatsPerRsvp}/reg`
                              : isFull
                                ? `✓ Completo (${fam.confirmedSeatsCount}/${fam.reservedSeats})`
                                : `${fam.remainingSeats} cupo${fam.remainingSeats === 1 ? '' : 's'} disp.`}
                          </span>
                        </div>

                        {data.superGroupLanding?.shareAttendees &&
                          fam.confirmedFirstNames.length > 0 && (
                            <p className="text-[11px] text-[#3b6657] flex flex-wrap items-center gap-1">
                              <Check className="w-3 h-3 text-[#5e9e88] shrink-0" />
                              <span>
                                Confirmados: {fam.confirmedFirstNames.join(', ')}
                              </span>
                            </p>
                          )}

                        {data.superGroupLanding?.shareAttendees &&
                          fam.confirmedFirstNames.length === 0 &&
                          (fam.memberFirstNames?.length ?? 0) > 0 && (
                            <p className="text-[11px] text-[#6c8499]">
                              Integrantes: {fam.memberFirstNames!.join(', ')}
                            </p>
                          )}
                      </div>

                      <span className="text-xs font-bold text-[#3d7fb4]">
                        {isLoading
                          ? 'Abriendo tu familia…'
                          : isFull
                            ? 'Entrar (dejar regalo o mensaje) →'
                            : 'Confirmar con esta familia →'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredSuperFamilies.length === 0 && (
                <p className="text-center text-sm text-[#4e677d] py-4">
                  No encontramos familias con esa búsqueda.
                </p>
              )}
            </div>
          </section>
        )}

        {phase === 'form' && (
          <div className="px-4 pt-16 pb-6 sm:pt-20">
            <RsvpWizard
              initialData={data}
              startInLookupMode={startInLookupMode}
              onGuestSessionSaved={setSavedGuestHint}
              isTransitioning={curtainPhase !== 'idle'}
              onCloudTransition={runCloudCurtain}
              onRefreshData={refreshBootstrap}
              onBackToIntro={handleBackToIntro}
              onViewMural={handleScrollToMural}
            />
          </div>
        )}

        {phase === 'mural' && (
          <div className="px-4 pt-20 pb-2 max-w-5xl mx-auto w-full flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBackToIntro}
              className="btn-cloud-secondary !min-h-[42px] text-xs"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver a la invitación</span>
            </button>
            <button
              type="button"
              onClick={handleStartWithCloudTransition}
              className="btn-cloud-primary !min-h-[42px] text-xs"
            >
              <span>Confirmar asistencia / Dejar mensaje</span>
            </button>
          </div>
        )}

        {/* Muro de Deseos en las Nubes: solo lectura pública */}
        <div
          ref={muralSectionRef}
          className={phase === 'intro' ? 'md:hidden' : 'block'}
        >
          <CloudWishesMural
            wishes={data.wishes}
            babyName={data.settings.babyName}
            parentsNames={data.settings.parentsNames}
            themeVariant={themeVariant}
            colorMode={colorMode}
            onWriteWish={handleStartWithCloudTransition}
          />
        </div>
      </div>

      {/* Pie siempre ubicado debajo del contenido sin tapar botones */}
      <footer
        className={`relative z-10 mt-auto px-4 text-center text-xs text-[#6c8499] flex flex-wrap items-center justify-center gap-3 shrink-0 ${
          phase === 'intro' ? 'py-4' : 'py-6'
        }`}
      >
        <span>
          Con amor para {data.settings.babyName} · {data.settings.parentsNames}
        </span>
        <span aria-hidden="true">·</span>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1 font-bold text-[#4e677d] hover:text-[#23394d] transition-colors"
        >
          <Lock className="w-3 h-3" />
          <span>Panel de papás</span>
        </Link>
      </footer>
    </main>
  );
};
