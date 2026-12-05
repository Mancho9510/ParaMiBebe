import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import {
  forbiddenOriginResponse,
  isAdminAuthenticated,
  isSameOriginRequest,
  unauthorizedResponse,
} from '@/lib/auth';
import { createGroup } from '@/lib/db';
import { groupInputSchema } from '@/lib/validators';

export async function POST(request: NextRequest) {
  try {
    if (!isSameOriginRequest(request)) {
      return forbiddenOriginResponse();
    }
    if (!(await isAdminAuthenticated())) {
      return unauthorizedResponse();
    }
    const body = await request.json();
    const parsed = groupInputSchema.parse(body);
    const group = await createGroup(parsed);
    return NextResponse.json({ group }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
