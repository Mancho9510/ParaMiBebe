import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-helpers';
import { isAdminAuthenticated, unauthorizedResponse } from '@/lib/auth';
import { createGift } from '@/lib/db';
import { giftInputSchema } from '@/lib/validators';

export async function POST(request: NextRequest) {
  try {
    if (!(await isAdminAuthenticated())) {
      return unauthorizedResponse();
    }
    const body = await request.json();
    const parsed = giftInputSchema.parse(body);
    const gift = await createGift(parsed);
    return NextResponse.json({ gift }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
