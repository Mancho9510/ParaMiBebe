import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { ImageResponse } from 'next/og';
import QRCode from 'qrcode';
import {
  getAlphabetFolder,
  getGlyphAspectRatio,
  getLetterTilt,
  resolveAlphabetGlyph,
  type AlphabetFolder,
} from './alphabet-sprites';
import { getCalendarLeafParts } from './calendar';
import { formatEventDate } from './format';
import type { BalloonStyle, FontPreset, PublicBootstrapPayload, ThemeVariant } from './types';

export interface CardStyleOverrides {
  themeVariant?: ThemeVariant;
  balloonStyle?: BalloonStyle;
  fontPreset?: FontPreset;
}

interface LoadedFonts {
  fredoka600: Buffer;
  fredoka700: Buffer;
  baloo700: Buffer;
  quicksand500: Buffer;
  quicksand700: Buffer;
}

interface ThemeImageAssets {
  storkDataUri: string;
  cloudOneDataUri: string;
  cloudTwoDataUri: string;
}

let cachedFontsPromise: Promise<LoadedFonts> | null = null;
const cachedAssetsMap = new Map<ThemeVariant, Promise<ThemeImageAssets>>();
const cachedSpriteMap = new Map<string, Promise<string | null>>();

const MAX_QR_CACHE = 64;
const cachedQrMap = new Map<string, Promise<string>>();

const PNG_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_RENDERED_PNG_CACHE = 48;
const renderedPngCache = new Map<string, { buffer: Uint8Array; expiresAt: number }>();
const inFlightPngRenders = new Map<string, Promise<Uint8Array>>();

export function clearRenderedCardCache(): void {
  renderedPngCache.clear();
  inFlightPngRenders.clear();
  cachedQrMap.clear();
}

function buildRenderCacheKey(parts: Record<string, unknown>): string {
  return crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

function getQrDataUri(inviteUrl: string, darkColor: string): Promise<string> {
  const key = `${darkColor}|${inviteUrl}`;
  const existing = cachedQrMap.get(key);
  if (existing) {
    cachedQrMap.delete(key);
    cachedQrMap.set(key, existing);
    return existing;
  }

  const promise = QRCode.toString(inviteUrl, {
    type: 'svg',
    margin: 1,
    width: 168,
    color: {
      dark: darkColor,
      light: '#ffffff',
    },
  })
    .then((qrSvg) => `data:image/svg+xml;base64,${Buffer.from(qrSvg, 'utf8').toString('base64')}`)
    .catch((err) => {
      cachedQrMap.delete(key);
      throw err;
    });

  if (cachedQrMap.size >= MAX_QR_CACHE) {
    const oldestKey = cachedQrMap.keys().next().value;
    if (oldestKey) cachedQrMap.delete(oldestKey);
  }
  cachedQrMap.set(key, promise);
  return promise;
}

async function renderCachedPngResponse(
  cacheKey: string,
  renderFn: () => Promise<ImageResponse>,
): Promise<Response> {
  const now = Date.now();
  const cached = renderedPngCache.get(cacheKey);
  if (cached) {
    if (now < cached.expiresAt) {
      renderedPngCache.delete(cacheKey);
      renderedPngCache.set(cacheKey, cached);
      return new Response(Buffer.from(cached.buffer), {
        status: 200,
        headers: {
          'Content-Type': 'image/png',
          'X-Card-Cache': 'HIT',
        },
      });
    }
    renderedPngCache.delete(cacheKey);
  }

  let renderPromise = inFlightPngRenders.get(cacheKey);
  if (!renderPromise) {
    renderPromise = (async () => {
      const imgRes = await renderFn();
      const buffer = new Uint8Array(await imgRes.arrayBuffer());
      if (renderedPngCache.size >= MAX_RENDERED_PNG_CACHE) {
        const oldestKey = renderedPngCache.keys().next().value;
        if (oldestKey) renderedPngCache.delete(oldestKey);
      }
      renderedPngCache.set(cacheKey, {
        buffer,
        expiresAt: Date.now() + PNG_CACHE_TTL_MS,
      });
      return buffer;
    })();
    inFlightPngRenders.set(cacheKey, renderPromise);
    renderPromise.finally(() => {
      inFlightPngRenders.delete(cacheKey);
    });
  }

  const buffer = await renderPromise;
  return new Response(Buffer.from(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'X-Card-Cache': 'MISS',
    },
  });
}

function loadFonts(): Promise<LoadedFonts> {
  if (!cachedFontsPromise) {
    const fontsDir = path.join(process.cwd(), 'public', 'fonts');
    cachedFontsPromise = Promise.all([
      fs.readFile(path.join(fontsDir, 'fredoka-latin-600-normal.woff')),
      fs.readFile(path.join(fontsDir, 'fredoka-latin-700-normal.woff')),
      fs.readFile(path.join(fontsDir, 'baloo-2-latin-700-normal.woff')),
      fs.readFile(path.join(fontsDir, 'quicksand-latin-500-normal.woff')),
      fs.readFile(path.join(fontsDir, 'quicksand-latin-700-normal.woff')),
    ]).then(([fredoka600, fredoka700, baloo700, quicksand500, quicksand700]) => ({
      fredoka600,
      fredoka700,
      baloo700,
      quicksand500,
      quicksand700,
    }));
  }
  return cachedFontsPromise;
}

async function readPngAsDataUri(relativePath: string, fallbackPath: string): Promise<string> {
  const baseDir = path.join(process.cwd(), 'public', 'illustrations');
  try {
    const buffer = await fs.readFile(path.join(baseDir, relativePath));
    return `data:image/png;base64,${buffer.toString('base64')}`;
  } catch {
    const buffer = await fs.readFile(path.join(baseDir, fallbackPath));
    return `data:image/png;base64,${buffer.toString('base64')}`;
  }
}

function getThemeOgAssets(theme: ThemeVariant): Promise<ThemeImageAssets> {
  const existing = cachedAssetsMap.get(theme);
  if (existing) return existing;

  const prefix = theme === 'girl' ? 'girl/' : '';
  const promise = Promise.all([
    readPngAsDataUri(`${prefix}og/stork-og.png`, `${prefix}stork-frame-1.png`),
    readPngAsDataUri(`${prefix}og/cloud-1-og.png`, `${prefix}cloud-fluffy-1.png`),
    readPngAsDataUri(`${prefix}og/cloud-2-og.png`, `${prefix}cloud-fluffy-2.png`),
  ]).then(([storkDataUri, cloudOneDataUri, cloudTwoDataUri]) => ({
    storkDataUri,
    cloudOneDataUri,
    cloudTwoDataUri,
  }));

  cachedAssetsMap.set(theme, promise);
  return promise;
}

function getSpriteDataUri(folder: AlphabetFolder, key: string): Promise<string | null> {
  const cacheKey = `${folder}/${key}`;
  const existing = cachedSpriteMap.get(cacheKey);
  if (existing) return existing;

  const filePath = path.join(process.cwd(), 'public', 'alphabets', folder, `${key}.png`);
  const promise = fs
    .readFile(filePath)
    .then((buf) => `data:image/png;base64,${buf.toString('base64')}`)
    .catch(() => null);

  cachedSpriteMap.set(cacheKey, promise);
  return promise;
}

async function loadSpritesForText(
  text: string,
  folder: AlphabetFolder,
): Promise<Map<string, string>> {
  const keys = new Set<string>();
  for (const ch of Array.from(text)) {
    const resolved = resolveAlphabetGlyph(ch);
    if (resolved.key) {
      keys.add(resolved.key);
    }
  }
  const map = new Map<string, string>();
  await Promise.all(
    Array.from(keys).map(async (key) => {
      const uri = await getSpriteDataUri(folder, key);
      if (uri) map.set(key, uri);
    }),
  );
  return map;
}

function fitFontSize(text: string, maxPx: number, minPx: number, softLimit: number): number {
  const len = text.trim().length;
  if (len <= softLimit) return maxPx;
  const ratio = softLimit / len;
  return Math.max(minPx, Math.round(maxPx * Math.pow(ratio, 0.55)));
}

interface CardPalette {
  bgGradient: string;
  outerBorder: string;
  innerBorder: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  ink: string;
  inkSoft: string;
  accent: string;
  goldText: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  ctaGradient: string;
}

function getCardPalette(theme: ThemeVariant): CardPalette {
  if (theme === 'girl') {
    return {
      bgGradient: 'linear-gradient(135deg, #fce8f1 0%, #fdf8fa 55%, #f9dce9 100%)',
      outerBorder: '#f1a9c7',
      innerBorder: '#efd09b',
      badgeBg: '#fcecf3',
      badgeBorder: '#f1a9c7',
      badgeText: '#b54876',
      ink: '#3a1f2e',
      inkSoft: '#6b4659',
      accent: '#b54876',
      goldText: '#a87028',
      pillBg: '#fdf6eb',
      pillBorder: '#efd09b',
      pillText: '#6f4b1d',
      ctaGradient: 'linear-gradient(135deg, #d96b98 0%, #c65685 60%, #e78ab0 100%)',
    };
  }

  return {
    bgGradient: 'linear-gradient(135deg, #e3f2fc 0%, #fbf9f4 55%, #d9ecfa 100%)',
    outerBorder: '#93c4e8',
    innerBorder: '#e9c68a',
    badgeBg: '#edf6fc',
    badgeBorder: '#93c4e8',
    badgeText: '#3d7fb4',
    ink: '#23394d',
    inkSoft: '#4e677d',
    accent: '#3d7fb4',
    goldText: '#b87f35',
    pillBg: '#fbf5ea',
    pillBorder: '#e9c68a',
    pillText: '#6f4b1d',
    ctaGradient: 'linear-gradient(135deg, #5a9fd4 0%, #4b8ec4 60%, #74b3e3 100%)',
  };
}

function buildSatoriFonts(fonts: LoadedFonts) {
  return [
    {
      name: 'Fredoka',
      data: fonts.fredoka600,
      weight: 600 as const,
      style: 'normal' as const,
    },
    {
      name: 'Fredoka',
      data: fonts.fredoka700,
      weight: 700 as const,
      style: 'normal' as const,
    },
    {
      name: 'Baloo2',
      data: fonts.baloo700,
      weight: 700 as const,
      style: 'normal' as const,
    },
    {
      name: 'Quicksand',
      data: fonts.quicksand500,
      weight: 500 as const,
      style: 'normal' as const,
    },
    {
      name: 'Quicksand',
      data: fonts.quicksand700,
      weight: 700 as const,
      style: 'normal' as const,
    },
  ];
}

function resolveDisplayFontFamily(preset: FontPreset): string {
  return preset === 'baloo2' ? 'Baloo2' : 'Fredoka';
}

function renderSpriteBalloonName(params: {
  name: string;
  folder: AlphabetFolder;
  spriteMap: Map<string, string>;
  palette: CardPalette;
  displayFont: string;
  compact: boolean;
}) {
  const { name, folder, spriteMap, palette, displayFont, compact } = params;
  const words = name.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  const totalChars = words.reduce((sum, w) => sum + w.length, 0);

  const letterH = compact
    ? totalChars > 26
      ? 36
      : totalChars > 20
        ? 42
        : 48
    : totalChars > 26
      ? 48
      : totalChars > 20
        ? 56
        : 64;

  const accentColor =
    folder === 'foil' ? '#c98e2b' : palette.accent;

  let charCounter = 0;

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: compact ? 'flex-start' : 'center',
        gap: compact ? '14px' : '18px',
        rowGap: compact ? '10px' : '12px',
      }}
    >
      {words.map((word, wIdx) => (
        <div
          key={`${word}-${wIdx}`}
          style={{
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {Array.from(word).map((char, cIdx) => {
            const idx = charCounter;
            charCounter += 1;
            const resolved = resolveAlphabetGlyph(char);
            const tilt = getLetterTilt(idx);

            if (!resolved.key || !spriteMap.get(resolved.key)) {
              return (
                <div
                  key={`${wIdx}-${cIdx}-${char}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: displayFont,
                    fontSize: `${Math.round(letterH * 0.72)}px`,
                    fontWeight: 700,
                    color: palette.accent,
                    transform: `rotate(${tilt.rotate}deg)`,
                    paddingLeft: '2px',
                    paddingRight: '2px',
                  }}
                >
                  {resolved.fallbackChar}
                </div>
              );
            }

            const uri = spriteMap.get(resolved.key)!;
            const ratio = getGlyphAspectRatio(folder, resolved.key);
            const letterW = Math.max(12, Math.round(letterH * ratio));

            return (
              <div
                key={`${wIdx}-${cIdx}-${char}`}
                style={{
                  display: 'flex',
                  position: 'relative',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: `${letterW}px`,
                  height: `${letterH}px`,
                  marginLeft: cIdx === 0 ? '0px' : compact ? '-2px' : '-3px',
                  transform: `translateY(${tilt.yOffset}px) rotate(${tilt.rotate}deg)`,
                }}
              >
                {resolved.accent ? (
                  <div
                    style={{
                      display: 'flex',
                      position: 'absolute',
                      top: compact ? '-11px' : '-14px',
                      left: '0px',
                      width: `${letterW}px`,
                      justifyContent: 'center',
                      fontFamily: displayFont,
                      fontSize: compact ? '16px' : '20px',
                      fontWeight: 700,
                      color: accentColor,
                      lineHeight: 1,
                    }}
                  >
                    {resolved.accent === 'tilde'
                      ? '~'
                      : resolved.accent === 'umlaut'
                        ? '¨'
                        : '´'}
                  </div>
                ) : null}
                <img
                  src={uri}
                  alt=""
                  width={letterW}
                  height={letterH}
                  style={{ objectFit: 'contain' }}
                />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * Formato A: Imagen Open Graph 1200x630 (preview grande en WhatsApp / Facebook / PC).
 * CERO puntos suspensivos: escala tipografía dinámicamente para mostrar todo el texto.
 */
export async function renderOgInvitationImage(
  bootstrap: PublicBootstrapPayload,
  guestOverride?: string | null,
  overrides?: CardStyleOverrides,
): Promise<Response> {
  const { settings, group } = bootstrap;
  const theme: ThemeVariant = overrides?.themeVariant ?? settings.themeVariant ?? 'boy';
  const balloonStyle: BalloonStyle =
    overrides?.balloonStyle ?? settings.balloonStyle ?? 'watercolor_bubble';
  const displayFont = resolveDisplayFontFamily(
    overrides?.fontPreset ?? settings.fontPreset ?? 'fredoka',
  );
  const folder = getAlphabetFolder(balloonStyle);

  const superLanding = !group ? bootstrap.superGroupLanding ?? null : null;
  const recipientLabel = guestOverride?.trim()
    ? guestOverride.trim()
    : group?.groupName?.trim() || superLanding?.name?.trim() || '';

  const badgeText = recipientLabel
    ? `INVITACIÓN ESPECIAL PARA · ${recipientLabel.toUpperCase()}`
    : 'INVITACIÓN DE BABY SHOWER';

  const phrase = (
    group?.customMessage ||
    superLanding?.customMessage ||
    settings.invitationPhrase
  ).trim();
  const formattedDate = formatEventDate(settings.eventDate);
  const leaf = getCalendarLeafParts(settings.eventDate);
  const locationLine = [settings.locationName, settings.locationAddress]
    .filter(Boolean)
    .join(' — ');
  const dateLine = formattedDate
    ? [formattedDate, settings.eventTimeLabel].filter(Boolean).join(' · ')
    : 'Fecha y hora por confirmar';

  const phraseSize = fitFontSize(phrase, 20, 15, 95);
  const parentsLine = `Con todo el amor de ${settings.parentsNames}`;
  const parentsSize = fitFontSize(parentsLine, 17, 13, 55);
  const badgeSize = fitFontSize(badgeText, 15, 11, 42);

  const cacheKey = buildRenderCacheKey({
    variant: 'og',
    theme,
    balloonStyle,
    displayFont,
    badgeText,
    phrase,
    babyName: settings.babyName,
    parentsNames: settings.parentsNames,
    eventDate: settings.eventDate,
    eventTimeLabel: settings.eventTimeLabel,
    locationName: settings.locationName,
    locationAddress: settings.locationAddress,
    updatedAt: settings.updatedAt,
  });

  return renderCachedPngResponse(cacheKey, async () => {
    const [assets, fonts, spriteMap] = await Promise.all([
      getThemeOgAssets(theme),
      loadFonts(),
      loadSpritesForText(settings.babyName, folder),
    ]);
    const palette = getCardPalette(theme);

    return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          position: 'relative',
          overflow: 'hidden',
          background: palette.bgGradient,
          fontFamily: 'Quicksand',
          padding: '20px',
        }}
      >
        <img
          src={assets.cloudTwoDataUri}
          alt=""
          width={420}
          height={180}
          style={{
            position: 'absolute',
            top: '-28px',
            left: '-50px',
            opacity: 0.72,
            objectFit: 'contain',
          }}
        />
        <img
          src={assets.cloudOneDataUri}
          alt=""
          width={380}
          height={230}
          style={{
            position: 'absolute',
            bottom: '-52px',
            right: '-44px',
            opacity: 0.76,
            objectFit: 'contain',
          }}
        />

        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            borderRadius: '30px',
            border: `3px solid ${palette.outerBorder}`,
            padding: '10px',
            background: 'rgba(255, 253, 249, 0.6)',
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              borderRadius: '22px',
              border: `2px solid ${palette.innerBorder}`,
              padding: '22px 30px',
              position: 'relative',
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.82) 0%, rgba(252,253,255,0.74) 100%)',
            }}
          >
            {/* Columna izquierda: cigüeña + nube */}
            <div
              style={{
                width: '37%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                paddingRight: '14px',
              }}
            >
              <img
                src={assets.cloudOneDataUri}
                alt=""
                width={340}
                height={210}
                style={{
                  position: 'absolute',
                  bottom: '10px',
                  opacity: 0.88,
                  objectFit: 'contain',
                }}
              />
              <img
                src={assets.storkDataUri}
                alt=""
                width={385}
                height={310}
                style={{
                  position: 'relative',
                  objectFit: 'contain',
                }}
              />
            </div>

            {/* Columna derecha: toda la info sin puntos suspensivos */}
            <div
              style={{
                width: '63%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'flex-start',
                paddingLeft: '12px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '6px 16px',
                  borderRadius: '999px',
                  background: palette.badgeBg,
                  border: `1.5px solid ${palette.badgeBorder}`,
                  color: palette.badgeText,
                  fontSize: `${badgeSize}px`,
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  marginBottom: '10px',
                }}
              >
                {badgeText}
              </div>

              <div
                style={{
                  display: 'flex',
                  fontFamily: displayFont,
                  fontSize: '22px',
                  color: palette.goldText,
                  fontWeight: 600,
                  marginBottom: '8px',
                }}
              >
                Baby Shower de
              </div>

              <div style={{ display: 'flex', marginBottom: '14px', paddingTop: '4px' }}>
                {renderSpriteBalloonName({
                  name: settings.babyName,
                  folder,
                  spriteMap,
                  palette,
                  displayFont,
                  compact: true,
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  fontSize: `${phraseSize}px`,
                  lineHeight: 1.28,
                  color: palette.inkSoft,
                  marginBottom: '6px',
                  fontWeight: 500,
                }}
              >
                {phrase}
              </div>

              <div
                style={{
                  display: 'flex',
                  fontSize: `${parentsSize}px`,
                  fontWeight: 700,
                  color: palette.accent,
                  marginBottom: '10px',
                }}
              >
                {parentsLine}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: '16px',
                  padding: '10px 14px',
                  borderRadius: '18px',
                  background: palette.pillBg,
                  border: `2px solid ${palette.pillBorder}`,
                  color: palette.pillText,
                  width: '100%',
                  marginBottom: '10px',
                }}
              >
                {leaf ? (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      width: '92px',
                      borderRadius: '14px',
                      overflow: 'hidden',
                      background: '#ffffff',
                      border: `2px solid ${palette.badgeBorder}`,
                      flexShrink: 0,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        width: '100%',
                        justifyContent: 'center',
                        padding: '3px 4px',
                        background: palette.ctaGradient,
                        color: '#ffffff',
                        fontSize: '12px',
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                      }}
                    >
                      {leaf.monthFull.toUpperCase()}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'center',
                        fontFamily: displayFont,
                        fontSize: '32px',
                        fontWeight: 700,
                        lineHeight: 1.05,
                        color: palette.ink,
                        padding: '4px 0',
                      }}
                    >
                      {leaf.dayNumber}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        width: '100%',
                        justifyContent: 'center',
                        padding: '2px 4px',
                        background: palette.badgeBg,
                        color: palette.accent,
                        fontSize: '14px',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                      }}
                    >
                      {leaf.year}
                    </div>
                  </div>
                ) : null}

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '3px',
                    flex: 1,
                  }}
                >
                  {leaf ? (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <span
                        style={{
                          fontFamily: displayFont,
                          fontSize: '22px',
                          fontWeight: 700,
                          color: palette.ink,
                          lineHeight: 1.15,
                        }}
                      >
                        {`${leaf.weekdayFull} ${leaf.dayNumber} de ${leaf.monthFull}`}
                      </span>
                      <span
                        style={{
                          display: 'flex',
                          padding: '2px 10px',
                          borderRadius: '8px',
                          background: palette.ctaGradient,
                          color: '#ffffff',
                          fontFamily: displayFont,
                          fontSize: '18px',
                          fontWeight: 700,
                        }}
                      >
                        {leaf.year}
                      </span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', fontSize: '18px', fontWeight: 700, color: palette.ink }}>
                      {dateLine}
                    </div>
                  )}

                  {leaf && settings.eventTimeLabel ? (
                    <div style={{ display: 'flex', fontSize: '17px', fontWeight: 700, color: palette.accent }}>
                      {`Hora: ${settings.eventTimeLabel}`}
                    </div>
                  ) : null}

                  {locationLine ? (
                    <div style={{ display: 'flex', fontSize: '14px', fontWeight: 600, color: palette.inkSoft }}>
                      {locationLine}
                    </div>
                  ) : null}
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '10px 22px',
                  borderRadius: '999px',
                  background: palette.ctaGradient,
                  color: '#ffffff',
                  fontSize: '16px',
                  fontWeight: 700,
                }}
              >
                Abrir invitación y confirmar asistencia
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: buildSatoriFonts(fonts),
    },
    );
  });
}

/**
 * Formato B: Tarjeta vertical completa 1080x1350 para adjuntar por WhatsApp.
 * Muestra TODA la información (cero truncamientos) + código QR escaneable.
 */
export async function renderFullInvitationCard(
  bootstrap: PublicBootstrapPayload,
  inviteUrl: string,
  guestOverride?: string | null,
  overrides?: CardStyleOverrides,
): Promise<Response> {
  const { settings, group } = bootstrap;
  const theme: ThemeVariant = overrides?.themeVariant ?? settings.themeVariant ?? 'boy';
  const balloonStyle: BalloonStyle =
    overrides?.balloonStyle ?? settings.balloonStyle ?? 'watercolor_bubble';
  const displayFont = resolveDisplayFontFamily(
    overrides?.fontPreset ?? settings.fontPreset ?? 'fredoka',
  );
  const folder = getAlphabetFolder(balloonStyle);

  const superLanding = !group ? bootstrap.superGroupLanding ?? null : null;
  const recipientLabel = guestOverride?.trim()
    ? guestOverride.trim()
    : group?.groupName?.trim() || superLanding?.name?.trim() || '';

  const badgeText = recipientLabel
    ? `PARA: ${recipientLabel.toUpperCase()}`
    : 'INVITACIÓN ESPECIAL DE BABY SHOWER';

  const phrase = (
    group?.customMessage ||
    superLanding?.customMessage ||
    settings.invitationPhrase
  ).trim();
  const formattedDate = formatEventDate(settings.eventDate);
  const leaf = getCalendarLeafParts(settings.eventDate);
  const dateLine = formattedDate
    ? [formattedDate, settings.eventTimeLabel].filter(Boolean).join(' · ')
    : 'Fecha y hora muy pronto por confirmar';
  const locationLine =
    [settings.locationName, settings.locationAddress].filter(Boolean).join(' — ') ||
    'Te avisaremos el lugar exacto muy pronto';

  const phraseSize = fitFontSize(phrase, 25, 19, 110);
  const parentsSize = fitFontSize(settings.parentsNames, 23, 18, 60);
  const gratitudeNote =
    settings.giftGratitudeNote ||
    'Tu presencia y tu cariño son el regalo más grande para nuestro bebé.';
  const gratitudeSize = fitFontSize(gratitudeNote, 17, 14, 150);

  const cacheKey = buildRenderCacheKey({
    variant: 'card',
    theme,
    balloonStyle,
    displayFont,
    inviteUrl,
    badgeText,
    phrase,
    babyName: settings.babyName,
    parentsNames: settings.parentsNames,
    eventDate: settings.eventDate,
    eventTimeLabel: settings.eventTimeLabel,
    locationName: settings.locationName,
    locationAddress: settings.locationAddress,
    nequiNumber: settings.nequiNumber,
    gratitudeNote,
    updatedAt: settings.updatedAt,
  });

  return renderCachedPngResponse(cacheKey, async () => {
    const palette = getCardPalette(theme);
    const [assets, fonts, spriteMap, qrDataUri] = await Promise.all([
      getThemeOgAssets(theme),
      loadFonts(),
      loadSpritesForText(settings.babyName, folder),
      getQrDataUri(inviteUrl, palette.ink),
    ]);

    return new ImageResponse(
    (
      <div
        style={{
          width: '1080px',
          height: '1350px',
          display: 'flex',
          position: 'relative',
          overflow: 'hidden',
          background: palette.bgGradient,
          fontFamily: 'Quicksand',
          padding: '28px',
        }}
      >
        <img
          src={assets.cloudTwoDataUri}
          alt=""
          width={440}
          height={190}
          style={{
            position: 'absolute',
            top: '-24px',
            left: '-50px',
            opacity: 0.72,
            objectFit: 'contain',
          }}
        />
        <img
          src={assets.cloudOneDataUri}
          alt=""
          width={460}
          height={250}
          style={{
            position: 'absolute',
            top: '20px',
            right: '-70px',
            opacity: 0.55,
            objectFit: 'contain',
          }}
        />
        <img
          src={assets.cloudOneDataUri}
          alt=""
          width={420}
          height={230}
          style={{
            position: 'absolute',
            bottom: '-60px',
            left: '-40px',
            opacity: 0.6,
            objectFit: 'contain',
          }}
        />

        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            borderRadius: '38px',
            border: `4px solid ${palette.outerBorder}`,
            padding: '12px',
            background: 'rgba(255, 253, 249, 0.62)',
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderRadius: '28px',
              border: `2.5px solid ${palette.innerBorder}`,
              padding: '32px 42px',
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.88) 0%, rgba(252,253,255,0.82) 100%)',
            }}
          >
            {/* 1. Insignia superior + cigüeña */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: '100%',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '10px 26px',
                  borderRadius: '999px',
                  background: palette.badgeBg,
                  border: `2px solid ${palette.badgeBorder}`,
                  color: palette.badgeText,
                  fontSize: `${fitFontSize(badgeText, 20, 15, 38)}px`,
                  fontWeight: 700,
                  letterSpacing: '0.05em',
                  textAlign: 'center',
                }}
              >
                {badgeText}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  width: '100%',
                  height: '285px',
                  marginTop: '8px',
                }}
              >
                <img
                  src={assets.cloudOneDataUri}
                  alt=""
                  width={360}
                  height={195}
                  style={{
                    position: 'absolute',
                    bottom: '0px',
                    opacity: 0.84,
                    objectFit: 'contain',
                  }}
                />
                <img
                  src={assets.storkDataUri}
                  alt=""
                  width={350}
                  height={275}
                  style={{
                    position: 'relative',
                    objectFit: 'contain',
                  }}
                />
              </div>
            </div>

            {/* 2. Nombre del bebé con sprites inclinados + papás + frase completa */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: '100%',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  fontFamily: displayFont,
                  fontSize: '30px',
                  fontWeight: 600,
                  color: palette.goldText,
                  marginBottom: '12px',
                }}
              >
                Te invitamos al Baby Shower de
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  width: '100%',
                  marginBottom: '18px',
                  paddingTop: '6px',
                }}
              >
                {renderSpriteBalloonName({
                  name: settings.babyName,
                  folder,
                  spriteMap,
                  palette,
                  displayFont,
                  compact: false,
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  fontSize: `${phraseSize}px`,
                  lineHeight: 1.38,
                  color: palette.inkSoft,
                  fontWeight: 500,
                  textAlign: 'center',
                  maxWidth: '880px',
                  marginBottom: '14px',
                }}
              >
                {phrase}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '2px',
                }}
              >
                <span
                  style={{
                    fontSize: '17px',
                    fontWeight: 600,
                    color: palette.inkSoft,
                  }}
                >
                  Con todo el amor de sus papás
                </span>
                <span
                  style={{
                    fontSize: `${parentsSize}px`,
                    fontWeight: 700,
                    color: palette.accent,
                    textAlign: 'center',
                  }}
                >
                  {settings.parentsNames}
                </span>
              </div>
            </div>

            {/* 3. Bloque completo de Fecha, Lugar, Nota cálida y Código QR */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                gap: '14px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  padding: '18px 22px',
                  borderRadius: '24px',
                  background: palette.pillBg,
                  border: `2px solid ${palette.pillBorder}`,
                  gap: '18px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    flex: 1,
                    gap: '8px',
                    color: palette.ink,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: '16px',
                    }}
                  >
                    {leaf ? (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          width: '96px',
                          borderRadius: '16px',
                          overflow: 'hidden',
                          background: '#ffffff',
                          border: `2px solid ${palette.badgeBorder}`,
                          flexShrink: 0,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            width: '100%',
                            justifyContent: 'center',
                            padding: '4px 6px',
                            background: palette.ctaGradient,
                            color: '#ffffff',
                            fontSize: '13px',
                            fontWeight: 700,
                            letterSpacing: '0.06em',
                          }}
                        >
                          {leaf.monthFull.toUpperCase()}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'center',
                            fontFamily: displayFont,
                            fontSize: '38px',
                            fontWeight: 700,
                            lineHeight: 1.05,
                            color: palette.ink,
                            padding: '5px 0',
                          }}
                        >
                          {leaf.dayNumber}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            width: '100%',
                            justifyContent: 'center',
                            padding: '3px 6px',
                            background: palette.badgeBg,
                            color: palette.accent,
                            fontSize: '16px',
                            fontWeight: 700,
                            letterSpacing: '0.08em',
                          }}
                        >
                          {leaf.year}
                        </div>
                      </div>
                    ) : null}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: 700,
                          color: palette.goldText,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                        }}
                      >
                        Cuándo nos vemos
                      </span>
                      {leaf ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <span
                            style={{
                              fontFamily: displayFont,
                              fontSize: '26px',
                              fontWeight: 700,
                              color: palette.ink,
                              lineHeight: 1.15,
                            }}
                          >
                            {`${leaf.weekdayFull} ${leaf.dayNumber} de ${leaf.monthFull} de ${leaf.year}`}
                          </span>
                          {settings.eventTimeLabel ? (
                            <span
                              style={{
                                fontSize: '21px',
                                fontWeight: 700,
                                color: palette.accent,
                              }}
                            >
                              {`Hora: ${settings.eventTimeLabel}`}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span style={{ fontSize: '21px', fontWeight: 700, color: palette.ink }}>
                          {dateLine}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span
                      style={{
                        fontSize: '14px',
                        fontWeight: 700,
                        color: palette.goldText,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                      }}
                    >
                      Dónde celebramos
                    </span>
                    <span style={{ fontSize: '19px', fontWeight: 600, color: palette.inkSoft }}>
                      {locationLine}
                    </span>
                  </div>

                  {settings.nequiNumber ? (
                    <div
                      style={{
                        display: 'flex',
                        fontSize: '15px',
                        fontWeight: 700,
                        color: palette.accent,
                        marginTop: '2px',
                      }}
                    >
                      Nequi / Llave Bre-B: {settings.nequiNumber}
                    </div>
                  ) : null}
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '10px',
                    borderRadius: '18px',
                    background: '#ffffff',
                    border: `2px solid ${palette.badgeBorder}`,
                    flexShrink: 0,
                  }}
                >
                  <img
                    src={qrDataUri}
                    alt="Código QR invitación"
                    width={150}
                    height={150}
                    style={{ objectFit: 'contain' }}
                  />
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      color: palette.accent,
                      marginTop: '4px',
                    }}
                  >
                    Escanea para confirmar
                  </span>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '12px 20px',
                  borderRadius: '18px',
                  background: palette.badgeBg,
                  border: `1.5px solid ${palette.badgeBorder}`,
                  color: palette.inkSoft,
                  fontSize: `${gratitudeSize}px`,
                  fontWeight: 600,
                  lineHeight: 1.38,
                  textAlign: 'center',
                }}
              >
                {gratitudeNote}
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
      fonts: buildSatoriFonts(fonts),
    },
    );
  });
}
