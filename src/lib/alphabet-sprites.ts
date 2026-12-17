import { ALPHABET_ASPECT_RATIOS } from './alphabet-sprites-meta';
import type { BalloonStyle } from './types';

export type AlphabetFolder = 'watercolor' | 'foil';
export type SpanishAccent = 'acute' | 'tilde' | 'umlaut' | null;

export interface ResolvedGlyph {
  key: string | null;
  fallbackChar: string;
  accent: SpanishAccent;
}

const TILT_ANGLES = [-7.5, 5.5, -4.5, 7.0, -6.0, 4.5, -5.5, 6.0, -4.0, 5.0];
const Y_OFFSETS = [-2, 3, -1, 2, -3, 1];

export function getAlphabetFolder(balloonStyle: BalloonStyle): AlphabetFolder {
  return balloonStyle === 'foil_3d' ? 'foil' : 'watercolor';
}

export function getLetterTilt(index: number): { rotate: number; yOffset: number } {
  return {
    rotate: TILT_ANGLES[index % TILT_ANGLES.length],
    yOffset: Y_OFFSETS[index % Y_OFFSETS.length],
  };
}

export function getGlyphAspectRatio(folder: AlphabetFolder, key: string): number {
  return ALPHABET_ASPECT_RATIOS[folder]?.[key] ?? 0.78;
}

const ACCENT_MAP: Record<string, { base: string; accent: SpanishAccent }> = {
  Á: { base: 'A', accent: 'acute' },
  É: { base: 'E', accent: 'acute' },
  Í: { base: 'I', accent: 'acute' },
  Ó: { base: 'O', accent: 'acute' },
  Ú: { base: 'U', accent: 'acute' },
  Ñ: { base: 'N', accent: 'tilde' },
  Ü: { base: 'U', accent: 'umlaut' },
};

export function resolveAlphabetGlyph(rawChar: string): ResolvedGlyph {
  const upper = rawChar.toUpperCase();
  if (upper === '&') {
    return { key: 'amp', fallbackChar: '&', accent: null };
  }
  const accented = ACCENT_MAP[upper];
  if (accented) {
    return { key: accented.base, fallbackChar: upper, accent: accented.accent };
  }
  if (/^[A-Z0-9]$/.test(upper)) {
    return { key: upper, fallbackChar: upper, accent: null };
  }
  return { key: null, fallbackChar: rawChar, accent: null };
}
