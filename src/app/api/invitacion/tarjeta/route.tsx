import type { NextRequest } from 'next/server';
import { getBootstrapData } from '@/lib/db';
import { renderFullInvitationCard } from '@/lib/invitation-card-renderer';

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

export async function GET(request: NextRequest) {
  const grupo = request.nextUrl.searchParams.get('grupo');
  const guest = request.nextUrl.searchParams.get('guest');
  const download = request.nextUrl.searchParams.get('download') === '1';

  const bootstrap = await getBootstrapData(grupo);
  const baseOrigin = resolveBaseOrigin(request);
  const inviteUrl = bootstrap.group
    ? `${baseOrigin}/invitacion/${encodeURIComponent(bootstrap.group.slug)}`
    : baseOrigin;

  const imageResponse = await renderFullInvitationCard(bootstrap, inviteUrl, guest);

  if (download) {
    const slugPart = (guest || bootstrap.group?.slug || 'invitacion')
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
