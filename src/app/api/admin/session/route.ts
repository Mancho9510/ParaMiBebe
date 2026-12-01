import { NextResponse } from 'next/server';
import { getAdminPasswordConfig, isAdminAuthenticated } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  const { usingDefaultPassword } = getAdminPasswordConfig();
  return NextResponse.json({
    authenticated,
    usingDefaultPassword: authenticated ? usingDefaultPassword : false,
  });
}
