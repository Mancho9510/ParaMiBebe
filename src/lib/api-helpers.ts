import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { ApiError } from './db';

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      {
        error: error.message,
        ...(error.code ? { code: error.code } : {}),
        ...(error.details ? { details: error.details } : {}),
      },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return NextResponse.json(
      { error: first?.message || 'Datos inválidos en la solicitud.' },
      { status: 400 },
    );
  }
  console.error('[API Error]', error);
  return NextResponse.json(
    { error: 'Ocurrió un error interno. Por favor intenta nuevamente.' },
    { status: 500 },
  );
}
