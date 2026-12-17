import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import { executeGroupPoolAction } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/ratelimit';
import { groupPoolActionSchema } from '@/lib/validators';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const limit = checkRateLimit(`group-pool:${ip}`, 20, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Has enviado varias solicitudes seguidas. Espera un momento e intenta de nuevo.' },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = groupPoolActionSchema.parse(body);
    const pool = await executeGroupPoolAction(parsed);

    return NextResponse.json({ ok: true, pool }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
