import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import { createRsvpWithGift, updateGuestRsvpGiftsAndDedication } from '@/lib/db';
import { getIdempotentResult, setIdempotentResult } from '@/lib/idempotency';
import { checkRateLimitDistributed, getClientIp } from '@/lib/ratelimit';
import { rsvpSelfUpdateSchema, rsvpSubmissionSchema } from '@/lib/validators';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const limit = await checkRateLimitDistributed(`rsvp:${ip}`, 15, 60_000);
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
          guestToken: null,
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
      guestToken: result.guestToken,
      giftTitle: result.giftTitle,
      allocations: result.allocations,
      overflowToEnvelope: result.overflowToEnvelope,
    };

    setIdempotentResult(parsed.idempotencyKey, responsePayload);

    return NextResponse.json(responsePayload, {
      status: result.idempotentReplay ? 200 : 201,
    });
  } catch (error) {
    return handleApiError(error, { route: '/api/public/rsvp', method: 'POST' });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const limit = await checkRateLimitDistributed(`rsvp-update:${ip}`, 15, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Has enviado varios cambios seguidos. Espera un momento e intenta de nuevo.' },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = rsvpSelfUpdateSchema.parse(body);
    const result = await updateGuestRsvpGiftsAndDedication(parsed);

    return NextResponse.json(
      {
        ok: true as const,
        rsvpId: result.rsvpId,
        giftTitle: result.giftTitle,
        allocations: result.allocations,
        overflowToEnvelope: result.overflowToEnvelope,
        confirmedCount: result.confirmedCount,
        rsvp: result.rsvp,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return handleApiError(error, { route: '/api/public/rsvp', method: 'PATCH' });
  }
}
