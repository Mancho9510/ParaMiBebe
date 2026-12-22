import type { NextRequest } from 'next/server';
import { getBootstrapData } from '@/lib/db';
import {
  renderFullInvitationCard,
  type CardStyleOverrides,
} from '@/lib/invitation-card-renderer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function resolveBaseOrigin(request: NextRequest): string {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : '') ||
    (process.env.VERCEL_URL?.trim() ? `https://${process.env.VERCEL_URL.trim()}` : '');

  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return request.nextUrl.origin;
}

function parseStyleOverrides(searchParams: URLSearchParams): CardStyleOverrides {
  const theme = searchParams.get('theme');
  const balloon = searchParams.get('balloon');
  const font = searchParams.get('font');

  return {
    themeVariant: theme === 'boy' || theme === 'girl' ? theme : undefined,
    balloonStyle:
      balloon === 'watercolor_bubble' || balloon === 'foil_3d' ? balloon : undefined,
    fontPreset: font === 'fredoka' || font === 'baloo2' ? font : undefined,
  };
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const grupo = params.get('grupo');
  const guest = params.get('guest');
  const download = params.get('download') === '1';
  const overrides = parseStyleOverrides(params);

  const bootstrap = await getBootstrapData(grupo);
  const superLanding = !bootstrap.group ? bootstrap.superGroupLanding ?? null : null;
  const baseOrigin = resolveBaseOrigin(request);
  const inviteUrl = bootstrap.group
    ? `${baseOrigin}/invitacion/${encodeURIComponent(bootstrap.group.slug)}`
    : superLanding
      ? `${baseOrigin}/invitacion/${encodeURIComponent(superLanding.slug)}`
      : baseOrigin;

  const imageResponse = await renderFullInvitationCard(
    bootstrap,
    inviteUrl,
    guest,
    overrides,
  );

  if (download) {
    const slugPart = (guest || bootstrap.group?.slug || superLanding?.slug || 'invitacion')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    imageResponse.headers.set(
      'Content-Disposition',
      `attachment; filename="tarjeta-${slugPart || 'baby-shower'}.png"`,
    );
  }

  imageResponse.headers.set(
    'Cache-Control',
    'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
  );
  return imageResponse;
}
