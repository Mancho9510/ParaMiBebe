import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import { createRsvpWithGift } from '@/lib/db';
import { getIdempotentResult, setIdempotentResult } from '@/lib/idempotency';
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

    // Trampa anti-bot (honeypot): si un bot rellena el campo oculto, responder 201 sin guardar
    if (parsed.website.trim().length > 0) {
      return NextResponse.json(
        {
          ok: true,
          rsvpId: 'ignored',
          giftTitle: null,
          allocations: [],
          overflowToEnvelope: 0,
        },
        { status: 201 },
      );
    }

    const existing = getIdempotentResult(parsed.idempotencyKey);
    if (existing) {
      return NextResponse.json(existing, { status: 200 });
    }

    const result = await createRsvpWithGift(parsed);
    const responsePayload = {
      ok: true as const,
      rsvpId: result.rsvpId,
      giftTitle: result.giftTitle,
      allocations: result.allocations,
      overflowToEnvelope: result.overflowToEnvelope,
    };

    setIdempotentResult(parsed.idempotencyKey, responsePayload);

    return NextResponse.json(responsePayload, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
