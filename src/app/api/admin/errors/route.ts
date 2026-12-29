import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import { isAdminAuthenticated, unauthorizedResponse } from '@/lib/auth';
import { listRecentErrorLogs } from '@/lib/observability';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    if (!(await isAdminAuthenticated())) {
      return unauthorizedResponse();
    }

    const limitParam = request.nextUrl.searchParams.get('limit');
    const limit = limitParam ? Number(limitParam) : 50;
    const result = await listRecentErrorLogs(limit);

    return NextResponse.json(
      { ok: true, ...result },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return handleApiError(error, { route: '/api/admin/errors', method: 'GET' });
  }
}
