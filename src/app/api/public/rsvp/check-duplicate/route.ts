import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import { checkRsvpPhoneDuplicate } from '@/lib/db';
import { checkRateLimitDistributed, getClientIp } from '@/lib/ratelimit';
import { rsvpDuplicateCheckSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const limit = await checkRateLimitDistributed(`rsvp-check:${ip}`, 30, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Has realizado varias comprobaciones seguidas. Espera un momento.' },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = rsvpDuplicateCheckSchema.parse(body);
    const result = await checkRsvpPhoneDuplicate(parsed);

    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
