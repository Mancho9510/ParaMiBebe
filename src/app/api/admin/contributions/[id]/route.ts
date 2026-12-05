import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { handleApiError } from '@/lib/api-helpers';
import {
  forbiddenOriginResponse,
  isAdminAuthenticated,
  isSameOriginRequest,
  unauthorizedResponse,
} from '@/lib/auth';
import { deleteContribution, updateContributionStatus } from '@/lib/db';

const statusSchema = z.object({
  status: z.enum(['pending', 'confirmed']),
});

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
    const { status } = statusSchema.parse(body);
    const contribution = await updateContributionStatus(id, status);
    return NextResponse.json({ contribution });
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
    await deleteContribution(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
