import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import {
  forbiddenOriginResponse,
  isAdminAuthenticated,
  isSameOriginRequest,
  unauthorizedResponse,
} from '@/lib/auth';
import { deleteInvitee, updateInvitee } from '@/lib/db';
import { inviteePatchSchema } from '@/lib/validators';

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
    const parsed = inviteePatchSchema.parse(body);
    const invitee = await updateInvitee(id, parsed);
    return NextResponse.json({ invitee });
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
    await deleteInvitee(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
