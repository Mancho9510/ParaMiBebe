import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import {
  forbiddenOriginResponse,
  isAdminAuthenticated,
  isSameOriginRequest,
  unauthorizedResponse,
} from '@/lib/auth';
import { bulkCreateInvitees, createInvitee, getAdminDashboard } from '@/lib/db';
import { detectInviteeDuplicates } from '@/lib/family-dedup';
import { inviteeBulkImportSchema, inviteeInputSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    if (!(await isAdminAuthenticated())) {
      return unauthorizedResponse();
    }
    const dashboard = await getAdminDashboard();
    const duplicates = detectInviteeDuplicates(dashboard.invitees, dashboard.rsvps);
    return NextResponse.json(
      { invitees: dashboard.invitees, duplicates },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isSameOriginRequest(request)) {
      return forbiddenOriginResponse();
    }
    if (!(await isAdminAuthenticated())) {
      return unauthorizedResponse();
    }
    const body = (await request.json()) as Record<string, unknown>;

    if (body?.mode === 'bulk') {
      const parsed = inviteeBulkImportSchema.parse(body);
      const result = await bulkCreateInvitees(parsed);
      return NextResponse.json(result, { status: 201 });
    }

    const parsed = inviteeInputSchema.parse(body);
    const invitee = await createInvitee(parsed);
    return NextResponse.json({ invitee }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
