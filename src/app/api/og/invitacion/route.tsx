import type { NextRequest } from 'next/server';
import { getBootstrapData } from '@/lib/db';
import { renderOgInvitationImage } from '@/lib/invitation-card-renderer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const grupo = request.nextUrl.searchParams.get('grupo');
  const guest = request.nextUrl.searchParams.get('guest');
  const bootstrap = await getBootstrapData(grupo);

  const imageResponse = await renderOgInvitationImage(bootstrap, guest);
  imageResponse.headers.set(
    'Cache-Control',
    'public, max-age=600, s-maxage=86400, stale-while-revalidate=604800',
  );
  return imageResponse;
}
