import type { NextRequest } from 'next/server';
import { getBootstrapData } from '@/lib/db';
import {
  renderOgInvitationImage,
  type CardStyleOverrides,
} from '@/lib/invitation-card-renderer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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
  const overrides = parseStyleOverrides(params);
  const bootstrap = await getBootstrapData(grupo);

  const imageResponse = await renderOgInvitationImage(bootstrap, guest, overrides);
  imageResponse.headers.set(
    'Cache-Control',
    'public, max-age=600, s-maxage=86400, stale-while-revalidate=604800',
  );
  return imageResponse;
}
