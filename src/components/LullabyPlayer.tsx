'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface LullabyStep {
  freq: number;
  bassFreq?: number;
  beats: number;
}

// Frecuencias en Fa mayor (cajita de música cálida)
const N = {
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  D3: 146.83,
  F3: 174.61,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
};

// Arreglo completo (~42s por ciclo) en compás 3/4 con cierre en tónica y enlace continuo
const LULLABY_SCORE: LullabyStep[] = [
  // Anacrusa inicial
  { freq: N.A4, beats: 0.5 },
  { freq: N.A4, beats: 0.5 },
  // Estrofa A (compases 1-8)
  { freq: N.C5, bassFreq: N.F3, beats: 2 },
  { freq: N.A4, beats: 0.5 },
  { freq: N.A4, beats: 0.5 },
  { freq: N.C5, bassFreq: N.F3, beats: 2 },
  { freq: N.A4, beats: 0.5 },
  { freq: N.C5, beats: 0.5 },
  { freq: N.F5, bassFreq: N.F3, beats: 1.5 },
  { freq: N.E5, beats: 0.5 },
  { freq: N.D5, bassFreq: N.Bb2, beats: 1 },
  { freq: N.D5, bassFreq: N.C3, beats: 1 },
  { freq: N.C5, beats: 1 },
  { freq: N.G4, beats: 0.5 },
  { freq: N.A4, beats: 0.5 },
  { freq: N.Bb4, bassFreq: N.C3, beats: 1 },
  { freq: N.G4, beats: 1 },
  { freq: N.G4, beats: 0.5 },
  { freq: N.A4, beats: 0.5 },
  { freq: N.Bb4, bassFreq: N.C3, beats: 2 },
  { freq: N.G4, beats: 0.5 },
  { freq: N.Bb4, beats: 0.5 },
  { freq: N.E5, bassFreq: N.C3, beats: 0.5 },
  { freq: N.D5, beats: 0.5 },
  { freq: N.C5, beats: 1 },
  { freq: N.E5, beats: 1 },
  { freq: N.F5, bassFreq: N.F3, beats: 2 },
  { freq: N.F4, beats: 0.5 },
  { freq: N.F4, beats: 0.5 },

  // Puente B (compases 9-16)
  { freq: N.F5, bassFreq: N.Bb2, beats: 2 },
  { freq: N.D5, beats: 0.5 },
  { freq: N.Bb4, beats: 0.5 },
  { freq: N.C5, bassFreq: N.F3, beats: 2 },
  { freq: N.A4, beats: 0.5 },
  { freq: N.F4, beats: 0.5 },
  { freq: N.Bb4, bassFreq: N.G2, beats: 1 },
  { freq: N.C5, bassFreq: N.C3, beats: 1 },
  { freq: N.D5, beats: 1 },
  { freq: N.C5, bassFreq: N.F3, beats: 2 },
  { freq: N.F4, beats: 0.5 },
  { freq: N.F4, beats: 0.5 },
  { freq: N.F5, bassFreq: N.Bb2, beats: 2 },
  { freq: N.D5, beats: 0.5 },
  { freq: N.Bb4, beats: 0.5 },
  { freq: N.C5, bassFreq: N.F3, beats: 2 },
  { freq: N.A4, beats: 0.5 },
  { freq: N.F4, beats: 0.5 },
  { freq: N.Bb4, bassFreq: N.C3, beats: 1 },
  { freq: N.A4, beats: 1 },
  { freq: N.G4, beats: 1 },
  { freq: N.F4, bassFreq: N.F3, beats: 2.5 },
  { freq: 0, beats: 0.5 },

  // Reprise A' más dulce y resolutiva (compases 17-24)
  { freq: N.A4, bassFreq: N.F3, beats: 0.5 },
  { freq: N.C5, beats: 0.5 },
  { freq: N.F5, bassFreq: N.F3, beats: 1.5 },
  { freq: N.E5, beats: 0.5 },
  { freq: N.D5, bassFreq: N.Bb2, beats: 1 },
  { freq: N.C5, bassFreq: N.F3, beats: 2 },
  { freq: N.A4, beats: 1 },
  { freq: N.Bb4, bassFreq: N.C3, beats: 1 },
  { freq: N.A4, beats: 1 },
  { freq: N.G4, beats: 1 },
  { freq: N.C5, bassFreq: N.F3, beats: 2 },
  { freq: N.A4, beats: 1 },
  { freq: N.F4, bassFreq: N.F3, beats: 3 },
  // Arpegio de transición suave para enlazar el loop sin cortes
  { freq: N.C5, bassFreq: N.F3, beats: 1 },
  { freq: N.A4, beats: 1 },
  { freq: 0, beats: 1 },
];

const BEAT_SEC = 0.65; // ~92 BPM sereno de canción de cuna

export const LullabyPlayer: React.FC<{ inline?: boolean }> = ({ inline = false }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const filterRef = useRef<BiquadFilterNode | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const schedulerRef = useRef<number | null>(null);
  const noteIdxRef = useRef(0);
  const nextNoteTimeRef = useRef(0);
  const activeRef = useRef(false);
  const userMutedRef = useRef(false);
  const pausedByBackgroundRef = useRef(false);

  const clearScheduler = () => {
    if (schedulerRef.current !== null) {
      window.clearInterval(schedulerRef.current);
      schedulerRef.current = null;
    }
  };

  const pauseAudio = (options?: { byBackground?: boolean; closeContext?: boolean }) => {
    if (options?.byBackground && activeRef.current) {
      pausedByBackgroundRef.current = true;
    }
    activeRef.current = false;
    clearScheduler();

    const ctx = ctxRef.current;
    const masterGain = masterGainRef.current;
    if (ctx && ctx.state !== 'closed') {
      if (masterGain) {
        try {
          const now = ctx.currentTime;
          masterGain.gain.cancelScheduledValues(now);
          masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
          masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
        } catch {
          // Ignorar si el contexto ya está detenido
        }
      }
      if (options?.closeContext) {
        ctx.close().catch(() => undefined);
        ctxRef.current = null;
        filterRef.current = null;
        masterGainRef.current = null;
      } else if (ctx.state === 'running') {
        ctx.suspend().catch(() => undefined);
      }
    }

    setIsPlaying(false);
  };

  const ensureAudioGraph = (): AudioContext | null => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      const ctx = new AudioCtx();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2100;
      filter.Q.value = 0.5;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 1;

      filter.connect(masterGain);
      masterGain.connect(ctx.destination);

      ctxRef.current = ctx;
      filterRef.current = filter;
      masterGainRef.current = masterGain;
    }

    return ctxRef.current;
  };

  const triggerStep = (ctx: AudioContext, dest: AudioNode, step: LullabyStep, when: number) => {
    const stepDur = step.beats * BEAT_SEC;

    if (step.freq > 0) {
      const release = Math.min(2.6, stepDur * 1.45);
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(step.freq, when);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(step.freq * 2, when);
      overGain.gain.setValueAtTime(0.07, when);

      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.048, when + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + release);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(dest);

      osc.start(when);
      overtone.start(when);
      osc.stop(when + release + 0.04);
      overtone.stop(when + release + 0.04);
    }

    if (step.bassFreq && step.bassFreq > 0) {
      const bassRelease = Math.min(2.8, stepDur * 1.8);
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();

      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(step.bassFreq, when);

      bassGain.gain.setValueAtTime(0.0001, when);
      bassGain.gain.exponentialRampToValueAtTime(0.026, when + 0.06);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, when + bassRelease);

      bassOsc.connect(bassGain);
      bassGain.connect(dest);

      bassOsc.start(when);
      bassOsc.stop(when + bassRelease + 0.04);
    }
  };

  const pumpScheduler = () => {
    if (!activeRef.current || !ctxRef.current || !filterRef.current) return;
    const ctx = ctxRef.current;
    const lookahead = 0.22;

    while (nextNoteTimeRef.current < ctx.currentTime + lookahead) {
      const step = LULLABY_SCORE[noteIdxRef.current % LULLABY_SCORE.length];
      triggerStep(ctx, filterRef.current, step, nextNoteTimeRef.current);
      nextNoteTimeRef.current += step.beats * BEAT_SEC;
      noteIdxRef.current += 1;
    }
  };

  const startAudio = async (): Promise<boolean> => {
    try {
      const ctx = ensureAudioGraph();
      if (!ctx) {
        setIsPlaying(false);
        return false;
      }

      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => undefined);
      }

      if (ctx.state !== 'running') {
        setIsPlaying(false);
        return false;
      }

      const masterGain = masterGainRef.current;
      if (masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(0.0001, now);
        masterGain.gain.exponentialRampToValueAtTime(1, now + 0.08);
      }

      activeRef.current = true;
      pausedByBackgroundRef.current = false;
      nextNoteTimeRef.current = ctx.currentTime + 0.05;
      clearScheduler();
      setIsPlaying(true);
      pumpScheduler();
      schedulerRef.current = window.setInterval(pumpScheduler, 60);
      return true;
    } catch {
      setIsPlaying(false);
      return false;
    }
  };

  useEffect(() => {
    let disposed = false;
    let unlockRemoved = false;

    const removeUnlockListeners = () => {
      if (unlockRemoved) return;
      unlockRemoved = true;
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('touchstart', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
    };

    const handleFirstGesture = (event: Event) => {
      if (disposed || userMutedRef.current) {
        removeUnlockListeners();
        return;
      }
      if (buttonRef.current && event.target instanceof Node && buttonRef.current.contains(event.target)) {
        return;
      }
      if (document.hidden || document.visibilityState !== 'visible') {
        return;
      }
      void startAudio().then((started) => {
        if (started) {
          removeUnlockListeners();
        }
      });
    };

    // Intentar activar la música automáticamente al abrir la invitación
    if (!document.hidden && document.visibilityState === 'visible') {
      void startAudio().then((started) => {
        if (disposed) return;
        if (!started) {
          window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
          window.addEventListener('touchstart', handleFirstGesture, { capture: true, passive: true });
          window.addEventListener('keydown', handleFirstGesture, { capture: true });
        }
      });
    } else {
      window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
      window.addEventListener('touchstart', handleFirstGesture, { capture: true, passive: true });
      window.addEventListener('keydown', handleFirstGesture, { capture: true });
    }

    const handleVisibilityChange = () => {
      if (document.hidden || document.visibilityState !== 'visible') {
        pauseAudio({ byBackground: true });
      } else if (pausedByBackgroundRef.current && !userMutedRef.current) {
        void startAudio();
      }
    };

    const handleBlur = () => {
      pauseAudio({ byBackground: true });
    };

    const handleFocus = () => {
      if (!document.hidden && pausedByBackgroundRef.current && !userMutedRef.current) {
        void startAudio();
      }
    };

    const handlePageHide = () => {
      pauseAudio({ closeContext: true });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      disposed = true;
      removeUnlockListeners();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      pauseAudio({ closeContext: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePlay = async () => {
    if (isPlaying) {
      userMutedRef.current = true;
      pausedByBackgroundRef.current = false;
      pauseAudio();
      return;
    }

    userMutedRef.current = false;
    await startAudio();
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={togglePlay}
      aria-label={isPlaying ? 'Silenciar canción de cuna' : 'Escuchar canción de cuna suave'}
      title={isPlaying ? 'Silenciar canción de cuna' : 'Música de cuna suave'}
      className={`${
        inline ? '' : 'fixed top-4 right-4 z-50'
      } min-h-[44px] px-3 sm:px-3.5 py-2 rounded-full bg-white/90 backdrop-blur-md border border-sky-200/80 shadow-[0_8px_22px_-8px_rgba(35,57,77,0.22)] flex items-center gap-2 text-xs sm:text-sm font-bold text-[#23394d] hover:bg-white active:scale-[0.97] transition-[transform,background-color] duration-150 cursor-pointer`}
    >
      {isPlaying ? (
        <>
          <Volume2 className="w-4 h-4 text-[#5a9fd4]" />
          <span>Música suave</span>
        </>
      ) : (
        <>
          <VolumeX className="w-4 h-4 text-[#6c8499]" />
          <span>Activar cuna</span>
        </>
      )}
    </button>
  );
};
