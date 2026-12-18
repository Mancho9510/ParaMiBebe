'use client';

import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  getAlphabetFolder,
  getGlyphAspectRatio,
  getLetterTilt,
  resolveAlphabetGlyph,
} from '@/lib/alphabet-sprites';
import type { BalloonStyle, ThemeVariant } from '@/lib/types';

interface BalloonNameHeadingProps {
  name: string;
  themeVariant: ThemeVariant;
  balloonStyle: BalloonStyle;
  colorMode?: 'light' | 'dark';
  baseDelay?: number;
  compact?: boolean;
}

export const BalloonNameHeading: React.FC<BalloonNameHeadingProps> = ({
  name,
  themeVariant,
  balloonStyle,
  colorMode = 'light',
  baseDelay = 2.95,
  compact = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const folder = getAlphabetFolder(balloonStyle);

  const words = useMemo(() => {
    const clean = name.trim().replace(/\s+/g, ' ');
    return clean.split(' ').filter(Boolean);
  }, [name]);

  const totalChars = useMemo(
    () => words.reduce((sum, w) => sum + w.length, 0),
    [words],
  );

  // Altura responsiva de cada letra sprite según longitud del nombre
  const letterHeightClass = compact
    ? totalChars > 24
      ? 'h-[34px] sm:h-[42px]'
      : 'h-[40px] sm:h-[48px]'
    : totalChars > 26
      ? 'h-[36px] sm:h-[46px] md:h-[52px]'
      : totalChars > 18
        ? 'h-[42px] sm:h-[52px] md:h-[60px]'
        : 'h-[48px] sm:h-[60px] md:h-[68px]';

  const accentColor =
    folder === 'foil'
      ? '#c98e2b'
      : themeVariant === 'girl'
        ? '#d46b94'
        : '#5a9fd4';

  let globalCharIndex = 0;

  return (
    <h1 className="font-storybook mt-2 px-1 flex flex-wrap items-center justify-center gap-x-3.5 sm:gap-x-5 gap-y-2.5 select-none">
      <span className="sr-only">{name}</span>
      {words.map((word, wIdx) => (
        <span
          key={`${word}-${wIdx}`}
          aria-hidden="true"
          className="inline-flex items-center justify-center"
        >
          {Array.from(word).map((char, cIdx) => {
            const idx = globalCharIndex;
            globalCharIndex += 1;

            const glyph = resolveAlphabetGlyph(char);
            const tilt = getLetterTilt(idx);
            const staggerDelay = baseDelay + Math.min(idx * 0.042, 0.95);

            if (!glyph.key) {
              return (
                <span
                  key={`${wIdx}-${cIdx}-${char}`}
                  className="font-storybook font-bold text-2xl sm:text-3xl px-0.5 text-[#3d7fb4]"
                  style={{ transform: `rotate(${tilt.rotate}deg)` }}
                >
                  {glyph.fallbackChar}
                </span>
              );
            }

            const ratio = getGlyphAspectRatio(folder, glyph.key);

            return (
              <motion.span
                key={`${folder}-${wIdx}-${cIdx}-${char}`}
                initial={
                  prefersReducedMotion
                    ? {
                        opacity: 1,
                        y: tilt.yOffset,
                        scaleX: 1,
                        scaleY: 1,
                        rotate: tilt.rotate,
                      }
                    : {
                        opacity: 0,
                        y: 120,
                        scaleX: 0.93,
                        scaleY: 1.08,
                        rotate: tilt.rotate * 2.1,
                      }
                }
                animate={
                  prefersReducedMotion
                    ? {
                        opacity: 1,
                        y: tilt.yOffset,
                        scaleX: 1,
                        scaleY: 1,
                        rotate: tilt.rotate,
                      }
                    : {
                        opacity: [0, 1, 1, 1, 1],
                        // Suben desde abajo, golpean la pared invisible superior (-18px) y se acomodan inclinadas
                        y: [120, -18, 6, -2, tilt.yOffset],
                        scaleX: [0.93, 1.11, 0.97, 1.01, 1],
                        scaleY: [1.08, 0.87, 1.04, 0.99, 1],
                        rotate: [
                          tilt.rotate * 2.1,
                          tilt.rotate * 0.4,
                          tilt.rotate * 1.25,
                          tilt.rotate * 0.95,
                          tilt.rotate,
                        ],
                      }
                }
                transition={{
                  duration: 0.78,
                  delay: staggerDelay,
                  times: [0, 0.46, 0.7, 0.86, 1],
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`relative inline-flex items-center justify-center shrink-0 -mx-[1.5px] sm:-mx-[2.5px] ${letterHeightClass}`}
                style={{
                  aspectRatio: String(ratio),
                  filter:
                    colorMode === 'dark'
                      ? 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.45))'
                      : 'drop-shadow(0 4px 8px rgba(35, 57, 77, 0.16))',
                }}
              >
                <motion.span
                  initial={false}
                  animate={{ y: 0, scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 22, mass: 0.6 }}
                  whileHover={
                    prefersReducedMotion
                      ? undefined
                      : {
                          y: -9,
                          scale: 1.1,
                          rotate: -tilt.rotate,
                          transition: {
                            type: 'spring',
                            stiffness: 560,
                            damping: 20,
                            mass: 0.5,
                          },
                        }
                  }
                  whileTap={
                    prefersReducedMotion
                      ? undefined
                      : { y: 4, scale: 0.93, transition: { duration: 0.08 } }
                  }
                  className="relative w-full h-full inline-flex items-center justify-center"
                >
                  {glyph.accent && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-[9px] sm:-top-[11px] left-1/2 -translate-x-1/2 font-storybook font-extrabold text-sm sm:text-base leading-none"
                      style={{
                        color: accentColor,
                        textShadow: '0 1px 2px rgba(255,255,255,0.85)',
                      }}
                    >
                      {glyph.accent === 'tilde'
                        ? '~'
                        : glyph.accent === 'umlaut'
                          ? '¨'
                          : '´'}
                    </span>
                  )}
                  <img
                    src={`/alphabets/${folder}/${glyph.key}.png`}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-contain select-none"
                  />
                </motion.span>
              </motion.span>
            );
          })}
        </span>
      ))}
    </h1>
  );
};
