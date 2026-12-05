import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import {
  forbiddenOriginResponse,
  isAdminAuthenticated,
  isSameOriginRequest,
  unauthorizedResponse,
} from '@/lib/auth';
import { updateEventSettings } from '@/lib/db';
import { settingsPatchSchema } from '@/lib/validators';

export async function PATCH(request: NextRequest) {
  try {
    if (!isSameOriginRequest(request)) {
      return forbiddenOriginResponse();
    }
    if (!(await isAdminAuthenticated())) {
      return unauthorizedResponse();
    }
    const body = await request.json();
    const parsed = settingsPatchSchema.parse(body);
    const settings = await updateEventSettings(parsed);
    return NextResponse.json({ settings });
  } catch (error) {
    return handleApiError(error);
  }
}
