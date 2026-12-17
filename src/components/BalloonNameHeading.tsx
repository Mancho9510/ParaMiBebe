'use client';

import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { BalloonStyle, ThemeVariant } from '@/lib/types';

interface BalloonNameHeadingProps {
  name: string;
  themeVariant: ThemeVariant;
  balloonStyle: BalloonStyle;
  colorMode?: 'light' | 'dark';
  baseDelay?: number;
}

interface BalloonPaletteEntry {
  bg: string;
  border: string;
  text: string;
  shadow: string;
}

const BOY_WATERCOLOR_PALETTE: BalloonPaletteEntry[] = [
  {
    bg: 'linear-gradient(160deg, #eff8ff 0%, #9fd0f2 52%, #68aadf 100%)',
    border: 'rgba(255, 255, 255, 0.92)',
    text: '#1c3b57',
    shadow: '0 8px 16px -6px rgba(61, 127, 180, 0.42)',
  },
  {
    bg: 'linear-gradient(160deg, #fff9ec 0%, #f5daa0 54%, #dfb065 100%)',
    border: 'rgba(255, 255, 255, 0.92)',
    text: '#583b16',
    shadow: '0 8px 16px -6px rgba(184, 127, 53, 0.36)',
  },
  {
    bg: 'linear-gradient(160deg, #edf9f5 0%, #a8dcc9 54%, #6cb39a 100%)',
    border: 'rgba(255, 255, 255, 0.92)',
    text: '#1d4739',
    shadow: '0 8px 16px -6px rgba(94, 158, 136, 0.36)',
  },
];

const GIRL_WATERCOLOR_PALETTE: BalloonPaletteEntry[] = [
  {
    bg: 'linear-gradient(160deg, #fff4f9 0%, #f7b8d3 52%, #e07aa6 100%)',
    border: 'rgba(255, 255, 255, 0.94)',
    text: '#4e1d35',
    shadow: '0 8px 16px -6px rgba(181, 72, 118, 0.4)',
  },
  {
    bg: 'linear-gradient(160deg, #fff8ed 0%, #f7d9a8 54%, #e2af6a 100%)',
    border: 'rgba(255, 255, 255, 0.94)',
    text: '#5a3915',
    shadow: '0 8px 16px -6px rgba(184, 127, 53, 0.36)',
  },
  {
    bg: 'linear-gradient(160deg, #f7f2ff 0%, #d8c2f4 54%, #ab88dc 100%)',
    border: 'rgba(255, 255, 255, 0.94)',
    text: '#39215c',
    shadow: '0 8px 16px -6px rgba(139, 98, 194, 0.36)',
  },
];

const BOY_FOIL_PALETTE: BalloonPaletteEntry[] = [
  {
    bg: 'radial-gradient(circle at 28% 24%, #ffffff 0%, #b5defa 26%, #569fd9 68%, #2e6fa7 100%)',
    border: 'rgba(255, 255, 255, 0.85)',
    text: '#ffffff',
    shadow: '0 10px 20px -6px rgba(46, 111, 167, 0.56)',
  },
  {
    bg: 'radial-gradient(circle at 28% 24%, #fffef7 0%, #fce8b2 26%, #dfaa52 68%, #b37924 100%)',
    border: 'rgba(255, 250, 232, 0.88)',
    text: '#ffffff',
    shadow: '0 10px 20px -6px rgba(179, 121, 36, 0.5)',
  },
];

const GIRL_FOIL_PALETTE: BalloonPaletteEntry[] = [
  {
    bg: 'radial-gradient(circle at 28% 24%, #ffffff 0%, #ffd2e6 26%, #e16d9e 68%, #ad3b6c 100%)',
    border: 'rgba(255, 255, 255, 0.88)',
    text: '#ffffff',
    shadow: '0 10px 20px -6px rgba(173, 59, 108, 0.55)',
  },
  {
    bg: 'radial-gradient(circle at 28% 24%, #fffef7 0%, #fde6ba 26%, #dfa858 68%, #b57b2a 100%)',
    border: 'rgba(255, 250, 232, 0.88)',
    text: '#ffffff',
    shadow: '0 10px 20px -6px rgba(181, 123, 42, 0.5)',
  },
];

export const BalloonNameHeading: React.FC<BalloonNameHeadingProps> = ({
  name,
  themeVariant,
  balloonStyle,
  colorMode = 'light',
  baseDelay = 2.95,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const words = useMemo(() => {
    const clean = name.trim().replace(/\s+/g, ' ');
    return clean.split(' ').filter(Boolean);
  }, [name]);

  const palette = useMemo(() => {
    if (balloonStyle === 'foil_3d') {
      return themeVariant === 'girl' ? GIRL_FOIL_PALETTE : BOY_FOIL_PALETTE;
    }
    return themeVariant === 'girl' ? GIRL_WATERCOLOR_PALETTE : BOY_WATERCOLOR_PALETTE;
  }, [themeVariant, balloonStyle]);

  const totalChars = useMemo(
    () => words.reduce((sum, w) => sum + w.length, 0),
    [words],
  );

  // Ajuste automático de tamaño para que nombres largos también luzcan armónicos sin desbordar
  const sizeClasses =
    totalChars > 26
      ? 'w-[28px] h-[36px] sm:w-[36px] sm:h-[46px] md:w-[40px] md:h-[50px] text-[1.15rem] sm:text-[1.55rem] md:text-[1.75rem]'
      : totalChars > 18
        ? 'w-[32px] h-[40px] sm:w-[40px] sm:h-[50px] md:w-[44px] md:h-[54px] text-[1.35rem] sm:text-[1.75rem] md:text-[1.95rem]'
        : 'w-[36px] h-[44px] sm:w-[46px] sm:h-[56px] md:w-[50px] md:h-[60px] text-[1.55rem] sm:text-[2rem] md:text-[2.2rem]';

  let globalCharIndex = 0;

  return (
    <h1 className="font-storybook mt-2 px-1 flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 gap-y-2 select-none">
      <span className="sr-only">{name}</span>
      {words.map((word, wIdx) => (
        <span
          key={`${word}-${wIdx}`}
          aria-hidden="true"
          className="inline-flex items-center justify-center gap-[3px] sm:gap-1"
        >
          {Array.from(word).map((char, cIdx) => {
            const idx = globalCharIndex;
            globalCharIndex += 1;

            const styleEntry = palette[idx % palette.length];
            const tilt = ((idx % 5) - 2) * 1.9;
            const staggerDelay = baseDelay + Math.min(idx * 0.042, 0.95);

            return (
              <motion.span
                key={`${wIdx}-${cIdx}-${char}`}
                initial={
                  prefersReducedMotion
                    ? { opacity: 1, y: 0, scaleX: 1, scaleY: 1, rotate: tilt }
                    : { opacity: 0, y: 120, scaleX: 0.94, scaleY: 1.07, rotate: tilt * 1.8 }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1, y: 0, scaleX: 1, scaleY: 1, rotate: tilt }
                    : {
                        opacity: [0, 1, 1, 1, 1],
                        // Sube desde abajo, golpea la pared invisible superior (-16px con squash) y rebota al sitio final
                        y: [120, -16, 6, -2, 0],
                        scaleX: [0.94, 1.11, 0.97, 1.01, 1],
                        scaleY: [1.07, 0.87, 1.04, 0.99, 1],
                        rotate: [tilt * 2, tilt * 0.5, tilt * 1.2, tilt, tilt],
                      }
                }
                transition={{
                  duration: 0.78,
                  delay: staggerDelay,
                  times: [0, 0.46, 0.7, 0.86, 1],
                  ease: [0.22, 1, 0.36, 1],
                }}
                whileHover={
                  prefersReducedMotion
                    ? undefined
                    : { y: -6, scale: 1.08, rotate: 0, transition: { duration: 0.18 } }
                }
                whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                className={`relative inline-flex items-center justify-center rounded-[46%_46%_44%_44%/50%_50%_46%_46%] font-bold leading-none transition-shadow ${sizeClasses}`}
                style={{
                  background: styleEntry.bg,
                  color: styleEntry.text,
                  border: `2px solid ${styleEntry.border}`,
                  boxShadow:
                    colorMode === 'dark'
                      ? `${styleEntry.shadow}, 0 0 18px rgba(255,255,255,0.14)`
                      : styleEntry.shadow,
                  textShadow:
                    balloonStyle === 'foil_3d'
                      ? '0 2px 4px rgba(0, 0, 0, 0.25)'
                      : '0 1px 0 rgba(255, 255, 255, 0.68)',
                }}
              >
                {/* Reflejo especular de globo inflado */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-[11%] left-[18%] rounded-full ${
                    balloonStyle === 'foil_3d'
                      ? 'w-[34%] h-[22%] bg-white/75 -rotate-25 blur-[0.3px]'
                      : 'w-[28%] h-[17%] bg-white/65 -rotate-20'
                  }`}
                />
                {/* Nudito sutil inferior de globo */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-[4px] left-1/2 -translate-x-1/2 w-2 h-1.5 rounded-b-full opacity-80"
                  style={{
                    background: styleEntry.border,
                  }}
                />
                <span className="relative z-10 tracking-tight">{char}</span>
              </motion.span>
            );
          })}
        </span>
      ))}
    </h1>
  );
};
