import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import { createRsvpWithGift } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/ratelimit';
import { rsvpSubmissionSchema } from '@/lib/validators';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const limit = checkRateLimit(`rsvp:${ip}`, 15, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Has enviado varias confirmaciones seguidas. Espera un momento e intenta de nuevo.' },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = rsvpSubmissionSchema.parse(body);
    const result = await createRsvpWithGift(parsed);

    return NextResponse.json(
      {
        ok: true,
        rsvpId: result.rsvpId,
        giftTitle: result.giftTitle,
        allocations: result.allocations,
        overflowToEnvelope: result.overflowToEnvelope,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
