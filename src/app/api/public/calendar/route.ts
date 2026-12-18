import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import { buildIcsContent, buildShortInviteUrl } from '@/lib/calendar';
import { getBootstrapData } from '@/lib/db';

export const dynamic = 'force-dynamic';

function resolvePublicOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (forwardedHost) {
    return `${forwardedProto || 'https'}://${forwardedHost}`;
  }
  return request.nextUrl.origin;
}

export async function GET(request: NextRequest) {
  try {
    const grupo = request.nextUrl.searchParams.get('grupo');
    const payload = await getBootstrapData(grupo);

    if (!payload.settings.eventDate) {
      return NextResponse.json(
        { error: 'La fecha del evento aún está por definir.' },
        { status: 404 },
      );
    }

    const origin = resolvePublicOrigin(request);
    const shortInviteUrl = buildShortInviteUrl(origin, payload.group?.slug ?? null);
    const ics = buildIcsContent({
      settings: payload.settings,
      groupSlug: payload.group?.slug ?? null,
      shortInviteUrl,
    });

    if (!ics) {
      return NextResponse.json(
        { error: 'La fecha del evento aún no es válida.' },
        { status: 404 },
      );
    }

    return new NextResponse(ics, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="baby-shower.ics"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
