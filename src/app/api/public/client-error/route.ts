import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { handleApiError } from '@/lib/api-helpers';
import { recordErrorEvent } from '@/lib/observability';
import { checkRateLimitDistributed, getClientIp } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

const clientErrorSchema = z.object({
  name: z.string().trim().min(1).max(120).optional().default('Error'),
  message: z.string().trim().min(1).max(600),
  stack: z.string().max(4000).optional().nullable(),
  digest: z.string().trim().max(120).optional().nullable(),
  path: z.string().trim().max(200).optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const limit = await checkRateLimitDistributed(`client-error:${ip}`, 15, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Demasiados reportes seguidos. Espera un momento.' },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = clientErrorSchema.parse(body);

    const record = await recordErrorEvent({
      source: 'client_boundary',
      severity: 'error',
      errorName: parsed.name,
      message: parsed.message,
      stack: parsed.stack ?? null,
      digest: parsed.digest ?? null,
      route: parsed.path ?? null,
    });

    return NextResponse.json(
      { ok: true, id: record.id },
      { status: 202, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return handleApiError(error, { route: '/api/public/client-error', method: 'POST' });
  }
}
