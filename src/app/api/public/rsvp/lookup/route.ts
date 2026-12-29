import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import { lookupGuestRsvp } from '@/lib/db';
import { checkRateLimitDistributed, getClientIp } from '@/lib/ratelimit';
import { rsvpLookupSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const limit = await checkRateLimitDistributed(`rsvp-lookup:${ip}`, 12, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Has realizado varias consultas seguidas. Espera un momento e intenta de nuevo.' },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = rsvpLookupSchema.parse(body);
    const result = await lookupGuestRsvp(parsed);

    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
