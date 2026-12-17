import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { ImageResponse } from 'next/og';
import QRCode from 'qrcode';
import { formatEventDate } from './format';
import type { BalloonStyle, FontPreset, PublicBootstrapPayload, ThemeVariant } from './types';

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
  balloons: Array<{ bg: string; border: string; text: string; shadow: string }>;
}

function getCardPalette(theme: ThemeVariant, balloonStyle: BalloonStyle): CardPalette {
  if (theme === 'girl') {
    const balloons =
      balloonStyle === 'foil_3d'
        ? [
            {
              bg: 'linear-gradient(155deg, #ffd8e8 0%, #e16d9e 58%, #ad3b6c 100%)',
              border: '#ffffff',
              text: '#ffffff',
              shadow: '0 6px 14px rgba(173, 59, 108, 0.35)',
            },
            {
              bg: 'linear-gradient(155deg, #fde8bc 0%, #dfa858 58%, #b57b2a 100%)',
              border: '#fffaf0',
              text: '#ffffff',
              shadow: '0 6px 14px rgba(181, 123, 42, 0.32)',
            },
          ]
        : [
            {
              bg: 'linear-gradient(160deg, #fff3f8 0%, #f7b8d3 55%, #e07aa6 100%)',
              border: '#ffffff',
              text: '#4e1d35',
              shadow: '0 5px 12px rgba(181, 72, 118, 0.25)',
            },
            {
              bg: 'linear-gradient(160deg, #fff8ed 0%, #f7d9a8 55%, #e2af6a 100%)',
              border: '#ffffff',
              text: '#5a3915',
              shadow: '0 5px 12px rgba(184, 127, 53, 0.22)',
            },
            {
              bg: 'linear-gradient(160deg, #f7f2ff 0%, #d8c2f4 55%, #ab88dc 100%)',
              border: '#ffffff',
              text: '#39215c',
              shadow: '0 5px 12px rgba(139, 98, 194, 0.22)',
            },
          ];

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
      balloons,
    };
  }

  const balloons =
    balloonStyle === 'foil_3d'
      ? [
          {
            bg: 'linear-gradient(155deg, #bce2fc 0%, #569fd9 58%, #2e6fa7 100%)',
            border: '#ffffff',
            text: '#ffffff',
            shadow: '0 6px 14px rgba(46, 111, 167, 0.36)',
          },
          {
            bg: 'linear-gradient(155deg, #fce8b2 0%, #dfaa52 58%, #b37924 100%)',
            border: '#fffaf0',
            text: '#ffffff',
            shadow: '0 6px 14px rgba(179, 121, 36, 0.32)',
          },
        ]
      : [
          {
            bg: 'linear-gradient(160deg, #eff8ff 0%, #9fd0f2 55%, #68aadf 100%)',
            border: '#ffffff',
            text: '#1c3b57',
            shadow: '0 5px 12px rgba(61, 127, 180, 0.25)',
          },
          {
            bg: 'linear-gradient(160deg, #fff9ec 0%, #f5daa0 55%, #dfb065 100%)',
            border: '#ffffff',
            text: '#583b16',
            shadow: '0 5px 12px rgba(184, 127, 53, 0.22)',
          },
          {
            bg: 'linear-gradient(160deg, #edf9f5 0%, #a8dcc9 55%, #6cb39a 100%)',
            border: '#ffffff',
            text: '#1d4739',
            shadow: '0 5px 12px rgba(94, 158, 136, 0.22)',
          },
        ];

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
    balloons,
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

function renderBalloonName(params: {
  name: string;
  palette: CardPalette;
  displayFont: string;
  compact: boolean;
}) {
  const { name, palette, displayFont, compact } = params;
  const words = name.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  const totalChars = words.reduce((sum, w) => sum + w.length, 0);

  const boxW = compact
    ? totalChars > 24
      ? 30
      : totalChars > 18
        ? 34
        : 40
    : totalChars > 24
      ? 42
      : totalChars > 18
        ? 48
        : 54;
  const boxH = Math.round(boxW * 1.18);
  const fontSize = Math.round(boxW * 0.68);

  let charCounter = 0;

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: compact ? 'flex-start' : 'center',
        gap: compact ? '10px' : '14px',
        rowGap: compact ? '8px' : '10px',
      }}
    >
      {words.map((word, wIdx) => (
        <div
          key={`${word}-${wIdx}`}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: compact ? '3px' : '4px',
          }}
        >
          {Array.from(word).map((char, cIdx) => {
            const idx = charCounter;
            charCounter += 1;
            const entry = palette.balloons[idx % palette.balloons.length];
            const tilt = ((idx % 5) - 2) * 2;

            return (
              <div
                key={`${wIdx}-${cIdx}-${char}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  width: `${boxW}px`,
                  height: `${boxH}px`,
                  borderRadius: '22px',
                  background: entry.bg,
                  border: `2px solid ${entry.border}`,
                  boxShadow: entry.shadow,
                  color: entry.text,
                  fontFamily: displayFont,
                  fontSize: `${fontSize}px`,
                  fontWeight: 700,
                  lineHeight: 1,
                  transform: `rotate(${tilt}deg)`,
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: '4px',
                    left: '7px',
                    width: `${Math.round(boxW * 0.3)}px`,
                    height: `${Math.round(boxH * 0.16)}px`,
                    borderRadius: '999px',
                    background: 'rgba(255, 255, 255, 0.58)',
                    display: 'flex',
                  }}
                />
                {char}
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
): Promise<ImageResponse> {
  const { settings, group } = bootstrap;
  const theme: ThemeVariant = settings.themeVariant ?? 'boy';
  const balloonStyle: BalloonStyle = settings.balloonStyle ?? 'watercolor_bubble';
  const displayFont = resolveDisplayFontFamily(settings.fontPreset ?? 'fredoka');

  const [assets, fonts] = await Promise.all([getThemeOgAssets(theme), loadFonts()]);
  const palette = getCardPalette(theme, balloonStyle);

  const recipientLabel = guestOverride?.trim()
    ? guestOverride.trim()
    : group?.groupName?.trim() || '';

  const badgeText = recipientLabel
    ? `INVITACIÓN ESPECIAL PARA · ${recipientLabel.toUpperCase()}`
    : 'INVITACIÓN DE BABY SHOWER';

  const phrase = (group?.customMessage || settings.invitationPhrase).trim();
  const formattedDate = formatEventDate(settings.eventDate);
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
                width: '38%',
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
                width={390}
                height={315}
                style={{
                  position: 'relative',
                  objectFit: 'contain',
                }}
              />
            </div>

            {/* Columna derecha: toda la info sin puntos suspensivos */}
            <div
              style={{
                width: '62%',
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
                  marginBottom: '6px',
                }}
              >
                Baby Shower de
              </div>

              <div style={{ display: 'flex', marginBottom: '12px' }}>
                {renderBalloonName({
                  name: settings.babyName,
                  palette,
                  displayFont,
                  compact: true,
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  fontSize: `${phraseSize}px`,
                  lineHeight: 1.32,
                  color: palette.inkSoft,
                  marginBottom: '8px',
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
                  marginBottom: '12px',
                }}
              >
                {parentsLine}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  padding: '10px 16px',
                  borderRadius: '16px',
                  background: palette.pillBg,
                  border: `1.5px solid ${palette.pillBorder}`,
                  color: palette.pillText,
                  width: '100%',
                  marginBottom: '12px',
                }}
              >
                <div style={{ display: 'flex', fontSize: '15px', fontWeight: 700 }}>
                  {dateLine}
                </div>
                {locationLine ? (
                  <div style={{ display: 'flex', fontSize: '14px', fontWeight: 500 }}>
                    {locationLine}
                  </div>
                ) : null}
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
}

/**
 * Formato B: Tarjeta vertical completa 1080x1350 para adjuntar por WhatsApp.
 * Muestra TODA la información (cero truncamientos) + código QR escaneable.
 */
export async function renderFullInvitationCard(
  bootstrap: PublicBootstrapPayload,
  inviteUrl: string,
  guestOverride?: string | null,
): Promise<ImageResponse> {
  const { settings, group } = bootstrap;
  const theme: ThemeVariant = settings.themeVariant ?? 'boy';
  const balloonStyle: BalloonStyle = settings.balloonStyle ?? 'watercolor_bubble';
  const displayFont = resolveDisplayFontFamily(settings.fontPreset ?? 'fredoka');

  const [assets, fonts] = await Promise.all([getThemeOgAssets(theme), loadFonts()]);
  const palette = getCardPalette(theme, balloonStyle);

  const qrSvg = await QRCode.toString(inviteUrl, {
    type: 'svg',
    margin: 1,
    width: 168,
    color: {
      dark: palette.ink,
      light: '#ffffff',
    },
  });
  const qrDataUri = `data:image/svg+xml;base64,${Buffer.from(qrSvg, 'utf8').toString('base64')}`;

  const recipientLabel = guestOverride?.trim()
    ? guestOverride.trim()
    : group?.groupName?.trim() || '';

  const badgeText = recipientLabel
    ? `PARA: ${recipientLabel.toUpperCase()}`
    : 'INVITACIÓN ESPECIAL DE BABY SHOWER';

  const phrase = (group?.customMessage || settings.invitationPhrase).trim();
  const formattedDate = formatEventDate(settings.eventDate);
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
        {/* Nubes decorativas acuarela */}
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

        {/* Marco exterior */}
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
          {/* Marco interior */}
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
            {/* 1. Insignia superior personalizada */}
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

              {/* Cigüeña centrada */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  width: '100%',
                  height: '295px',
                  marginTop: '10px',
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
                  width={360}
                  height={285}
                  style={{
                    position: 'relative',
                    objectFit: 'contain',
                  }}
                />
              </div>
            </div>

            {/* 2. Nombre del bebé en globos + papás + frase completa */}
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
                  marginBottom: '10px',
                }}
              >
                Te invitamos al Baby Shower de
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  width: '100%',
                  marginBottom: '16px',
                }}
              >
                {renderBalloonName({
                  name: settings.babyName,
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
                      Cuándo nos vemos
                    </span>
                    <span style={{ fontSize: '21px', fontWeight: 700, color: palette.ink }}>
                      {dateLine}
                    </span>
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
                    <div style={{ display: 'flex', fontSize: '15px', fontWeight: 700, color: palette.accent, marginTop: '2px' }}>
                      Nequi / Llave Bre-B: {settings.nequiNumber}
                    </div>
                  ) : null}
                </div>

                {/* Código QR hacia el enlace de invitación */}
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

              {/* Nota cálida y humilde para regalos / lluvia de sobres */}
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
}
