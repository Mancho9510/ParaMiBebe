'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

// Melodía suave estilo canción de cuna (Brahms / cajita de música en Fa mayor suave)
const LULLABY_NOTES: { freq: number; beats: number }[] = [
  { freq: 349.23, beats: 1 }, // F4
  { freq: 349.23, beats: 1 }, // F4
  { freq: 440.0, beats: 2 },  // A4
  { freq: 349.23, beats: 1 }, // F4
  { freq: 349.23, beats: 1 }, // F4
  { freq: 440.0, beats: 2 },  // A4
  { freq: 349.23, beats: 1 }, // F4
  { freq: 440.0, beats: 1 },  // A4
  { freq: 587.33, beats: 2 }, // D5
  { freq: 523.25, beats: 2 }, // C5
  { freq: 466.16, beats: 1.5 }, // Bb4
  { freq: 466.16, beats: 0.5 }, // Bb4
  { freq: 440.0, beats: 2 },  // A4
  { freq: 329.63, beats: 1 }, // E4
  { freq: 349.23, beats: 1 }, // F4
  { freq: 392.0, beats: 2 },  // G4
  { freq: 329.63, beats: 2 }, // E4
  { freq: 329.63, beats: 1 }, // E4
  { freq: 349.23, beats: 1 }, // F4
  { freq: 392.0, beats: 2 },  // G4
  { freq: 0, beats: 1.5 },    // Pausa suave
];

export const LullabyPlayer: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const noteIdxRef = useRef(0);
  const activeRef = useRef(false);

  const stopAudio = () => {
    activeRef.current = false;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (ctxRef.current && ctxRef.current.state === 'running') {
      ctxRef.current.suspend().catch(() => undefined);
    }
    setIsPlaying(false);
  };

  useEffect(() => {
    return () => {
      activeRef.current = false;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => undefined);
      }
    };
  }, []);

  const scheduleNextNote = () => {
    if (!activeRef.current || !ctxRef.current) return;
    const ctx = ctxRef.current;
    const step = LULLABY_NOTES[noteIdxRef.current % LULLABY_NOTES.length];
    noteIdxRef.current += 1;

    const beatMs = 460;
    const durationSec = (step.beats * beatMs) / 1000;

    if (step.freq > 0) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(step.freq, now);

      subOsc.type = 'triangle';
      subOsc.frequency.setValueAtTime(step.freq * 2, now);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.08, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec * 0.95);

      osc.connect(gain);
      subOsc.connect(subGain);
      subGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      subOsc.start(now);
      osc.stop(now + durationSec);
      subOsc.stop(now + durationSec);
    }

    timerRef.current = window.setTimeout(scheduleNextNote, step.beats * beatMs);
  };

  const togglePlay = async () => {
    if (isPlaying) {
      stopAudio();
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!ctxRef.current) {
        ctxRef.current = new AudioCtx();
      }
      if (ctxRef.current.state === 'suspended') {
        await ctxRef.current.resume();
      }
      activeRef.current = true;
      setIsPlaying(true);
      scheduleNextNote();
    } catch {
      setIsPlaying(false);
    }
  };

  return (
    <button
      type="button"
      onClick={togglePlay}
      aria-label={isPlaying ? 'Silenciar canción de cuna' : 'Escuchar canción de cuna suave'}
      title={isPlaying ? 'Silenciar canción de cuna' : 'Música de cuna suave'}
      className="fixed top-4 right-4 z-50 min-h-[44px] px-3.5 py-2 rounded-full bg-white/90 backdrop-blur-md border border-sky-200/80 shadow-[0_8px_22px_-8px_rgba(35,57,77,0.22)] flex items-center gap-2 text-xs sm:text-sm font-bold text-[#23394d] hover:bg-white active:scale-[0.97] transition-[transform,background-color] duration-150 cursor-pointer"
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
