import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import {
  forbiddenOriginResponse,
  isAdminAuthenticated,
  isSameOriginRequest,
  unauthorizedResponse,
} from '@/lib/auth';
import { deleteRsvp, updateRsvpAdmin } from '@/lib/db';
import { adminRsvpPatchSchema } from '@/lib/validators';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    if (!isSameOriginRequest(request)) {
      return forbiddenOriginResponse();
    }
    if (!(await isAdminAuthenticated())) {
      return unauthorizedResponse();
    }
    const { id } = await context.params;
    const body = await request.json();
    const parsed = adminRsvpPatchSchema.parse(body);
    const rsvp = await updateRsvpAdmin(id, parsed);
    return NextResponse.json({ rsvp });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    if (!isSameOriginRequest(request)) {
      return forbiddenOriginResponse();
    }
    if (!(await isAdminAuthenticated())) {
      return unauthorizedResponse();
    }
    const { id } = await context.params;
    await deleteRsvp(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
