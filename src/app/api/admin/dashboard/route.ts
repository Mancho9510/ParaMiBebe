import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import { isAdminAuthenticated, unauthorizedResponse } from '@/lib/auth';
import { getAdminDashboard } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    if (!(await isAdminAuthenticated())) {
      return unauthorizedResponse();
    }
    const data = await getAdminDashboard();
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
