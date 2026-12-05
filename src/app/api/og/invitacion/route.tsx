import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { getBootstrapData } from '@/lib/db';
import { formatEventDate } from '@/lib/format';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface OgImageAssets {
  storkDataUri: string;
  cloudOneDataUri: string;
  cloudTwoDataUri: string;
}

let cachedAssetsPromise: Promise<OgImageAssets> | null = null;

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

function getOgAssets(): Promise<OgImageAssets> {
  if (!cachedAssetsPromise) {
    cachedAssetsPromise = Promise.all([
      readPngAsDataUri(path.join('og', 'stork-og.png'), 'stork-frame-1.png'),
      readPngAsDataUri(path.join('og', 'cloud-1-og.png'), 'cloud-fluffy-1.png'),
      readPngAsDataUri(path.join('og', 'cloud-2-og.png'), 'cloud-fluffy-2.png'),
    ]).then(([storkDataUri, cloudOneDataUri, cloudTwoDataUri]) => ({
      storkDataUri,
      cloudOneDataUri,
      cloudTwoDataUri,
    }));
  }
  return cachedAssetsPromise;
}

function truncateText(text: string, maxLength: number): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

export async function GET(request: NextRequest) {
  const grupo = request.nextUrl.searchParams.get('grupo');
  const [bootstrap, assets] = await Promise.all([
    getBootstrapData(grupo),
    getOgAssets(),
  ]);

  const { settings, group } = bootstrap;
  const formattedDate = formatEventDate(settings.eventDate);

  const badgeText = group
    ? `INVITACIÓN ESPECIAL PARA · ${group.groupName.toUpperCase()}`
    : 'INVITACIÓN DE BABY SHOWER';

  const phrase = truncateText(
    group?.customMessage || settings.invitationPhrase,
    138,
  );

  const eventSummary = formattedDate
    ? [
        formattedDate,
        settings.eventTimeLabel,
        settings.locationName,
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Fecha y lugar muy pronto · Confirma tu asistencia';

  const imageResponse = new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          position: 'relative',
          overflow: 'hidden',
          background:
            'linear-gradient(135deg, #e3f2fc 0%, #fbf9f4 55%, #d9ecfa 100%)',
          fontFamily: 'sans-serif',
          padding: '22px',
        }}
      >
        {/* Nubes decorativas acuarela de fondo */}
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
        <img
          src={assets.cloudTwoDataUri}
          alt=""
          width={340}
          height={145}
          style={{
            position: 'absolute',
            top: '-22px',
            right: '140px',
            opacity: 0.45,
            objectFit: 'contain',
          }}
        />

        {/* Marco exterior celeste */}
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            borderRadius: '32px',
            border: '3px solid #93c4e8',
            padding: '10px',
            background: 'rgba(255, 253, 249, 0.58)',
          }}
        >
          {/* Marco interior dorado */}
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              borderRadius: '24px',
              border: '2px solid #e9c68a',
              padding: '28px 36px',
              position: 'relative',
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.78) 0%, rgba(244,250,255,0.72) 100%)',
            }}
          >
            {/* Columna izquierda: cigüeña + nube */}
            <div
              style={{
                width: '44%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                paddingRight: '18px',
              }}
            >
              <img
                src={assets.cloudOneDataUri}
                alt=""
                width={390}
                height={240}
                style={{
                  position: 'absolute',
                  bottom: '12px',
                  opacity: 0.88,
                  objectFit: 'contain',
                }}
              />
              <img
                src={assets.storkDataUri}
                alt=""
                width={450}
                height={360}
                style={{
                  position: 'relative',
                  objectFit: 'contain',
                }}
              />
            </div>

            {/* Columna derecha: textos de invitación */}
            <div
              style={{
                width: '56%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'flex-start',
                paddingLeft: '14px',
              }}
            >
              {/* Etiqueta superior */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '8px 18px',
                  borderRadius: '999px',
                  background: '#edf6fc',
                  border: '1.5px solid #93c4e8',
                  color: '#3d7fb4',
                  fontSize: '16px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  marginBottom: '16px',
                }}
              >
                {truncateText(badgeText, 54)}
              </div>

              {/* Título */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  marginBottom: '12px',
                }}
              >
                <span
                  style={{
                    fontFamily: 'Georgia, serif',
                    fontSize: '28px',
                    fontStyle: 'italic',
                    color: '#b87f35',
                    marginBottom: '4px',
                  }}
                >
                  Baby Shower de
                </span>
                <span
                  style={{
                    fontFamily: 'Georgia, serif',
                    fontSize: '46px',
                    fontWeight: 700,
                    lineHeight: 1.08,
                    color: '#23394d',
                  }}
                >
                  {settings.babyName}
                </span>
              </div>

              {/* Frase cálida */}
              <div
                style={{
                  display: 'flex',
                  fontSize: '21px',
                  lineHeight: 1.4,
                  color: '#4e677d',
                  marginBottom: '14px',
                }}
              >
                {phrase}
              </div>

              {/* Papás */}
              <div
                style={{
                  display: 'flex',
                  fontSize: '18px',
                  fontWeight: 700,
                  color: '#3d7fb4',
                  marginBottom: '20px',
                }}
              >
                {truncateText(`Con todo el amor de ${settings.parentsNames}`, 78)}
              </div>

              {/* Pastilla inferior + CTA visual */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  width: '100%',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '10px 18px',
                    borderRadius: '16px',
                    background: '#fbf5ea',
                    border: '1.5px solid #e9c68a',
                    color: '#6f4b1d',
                    fontSize: '16px',
                    fontWeight: 700,
                    marginBottom: '14px',
                  }}
                >
                  {truncateText(eventSummary, 68)}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '12px 26px',
                    borderRadius: '999px',
                    background:
                      'linear-gradient(135deg, #5a9fd4 0%, #4b8ec4 60%, #74b3e3 100%)',
                    color: '#ffffff',
                    fontSize: '18px',
                    fontWeight: 700,
                    boxShadow: '0 8px 20px rgba(61, 127, 180, 0.35)',
                  }}
                >
                  Abrir invitación y confirmar asistencia
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    },
  );

  imageResponse.headers.set(
    'Cache-Control',
    'public, max-age=600, s-maxage=86400, stale-while-revalidate=604800',
  );
  return imageResponse;
}
