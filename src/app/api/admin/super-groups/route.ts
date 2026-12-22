import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import {
  forbiddenOriginResponse,
  isAdminAuthenticated,
  isSameOriginRequest,
  unauthorizedResponse,
} from '@/lib/auth';
import { createSuperGroup } from '@/lib/db';
import { superGroupInputSchema } from '@/lib/validators';

export async function POST(request: NextRequest) {
  try {
    if (!isSameOriginRequest(request)) {
      return forbiddenOriginResponse();
    }
    if (!(await isAdminAuthenticated())) {
      return unauthorizedResponse();
    }
    const body = await request.json();
    const parsed = superGroupInputSchema.parse(body);
    const superGroup = await createSuperGroup(parsed);
    return NextResponse.json({ superGroup }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
