'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock, Moon, Sun } from 'lucide-react';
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

export const BabyShowerExperience: React.FC<BabyShowerExperienceProps> = ({
  initialData,
}) => {
  const [data, setData] = useState<PublicBootstrapPayload>(initialData);
  const [phase, setPhase] = useState<'intro' | 'form' | 'mural'>('intro');
  const [curtainPhase, setCurtainPhase] = useState<CloudCurtainPhase>('idle');
  const [alreadySeen, setAlreadySeen] = useState(false);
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
    } catch {
      // Ignorar si localStorage no está disponible
    }
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const query = data.group?.slug
        ? `?grupo=${encodeURIComponent(data.group.slug)}`
        : '';
      const res = await fetch(`/api/public/bootstrap${query}`, { cache: 'no-store' });
      if (res.ok) {
        const nextData = (await res.json()) as PublicBootstrapPayload;
        setData(nextData);
      }
    } catch {
      // Mantener datos actuales si falla el refresco
    }
  }, [data.group?.slug]);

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

  const handleStartWithCloudTransition = () => {
    markIntroSeen();
    runCloudCurtain(() => {
      setPhase('form');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleSkipIntro = () => {
    markIntroSeen();
    runCloudCurtain(() => {
      setPhase('form');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleOpenMural = () => {
    markIntroSeen();
    runCloudCurtain(() => {
      setPhase('mural');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleScrollToMural = () => {
    if (phase === 'intro') {
      handleOpenMural();
      return;
    }
    muralSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleBackToIntro = () => {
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

  return (
    <main
      className={`relative flex flex-col ${
        phase === 'intro'
          ? 'min-h-[100dvh] md:h-[100dvh] md:overflow-hidden'
          : 'min-h-[100dvh]'
      }`}
    >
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

      <div className={`flex-1 flex flex-col ${phase === 'intro' ? 'min-h-0' : ''}`}>
        {phase === 'intro' && (
          <StorybookIntro
            settings={data.settings}
            group={data.group}
            colorMode={colorMode}
            alreadySeen={alreadySeen}
            wishesCount={data.wishes.length}
            onStartConfirm={handleStartWithCloudTransition}
            onSkipToForm={handleSkipIntro}
            onOpenMural={handleOpenMural}
          />
        )}

        {phase === 'form' && (
          <div className="px-4 pt-16 pb-6 sm:pt-20">
            <RsvpWizard
              initialData={data}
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

      {/* Pie compacto en intro para mantener 0 scroll en PC */}
      <footer
        className={`px-4 text-center text-xs text-[#6c8499] flex flex-wrap items-center justify-center gap-3 shrink-0 ${
          phase === 'intro' ? 'py-3 md:py-2.5' : 'py-6'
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
