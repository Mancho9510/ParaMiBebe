import { NextResponse } from 'next/server';
import { isProductionAuthMisconfigured } from '@/lib/auth';
import { checkDatabaseHealth } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const isProd = process.env.NODE_ENV === 'production';
  const authConfigured = !isProductionAuthMisconfigured(isProd);
  const { supabaseConfigured, dbOk } = await checkDatabaseHealth();
  const ok = authConfigured && dbOk && (!isProd || supabaseConfigured);

  return NextResponse.json(
    {
      ok,
      status: ok ? 'ok' : 'degraded',
      supabaseConfigured,
      authConfigured,
      dbOk,
      timestamp: new Date().toISOString(),
    },
    {
      status: ok ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
