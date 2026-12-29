import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { ApiError } from './db';
import { recordErrorEvent } from './observability';

export function handleApiError(
  error: unknown,
  context?: { route?: string; method?: string },
): NextResponse {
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

  const errObj = error instanceof Error ? error : null;
  void recordErrorEvent({
    source: 'server_api',
    severity: 'error',
    errorName: errObj?.name || 'Error',
    message: errObj?.message || String(error ?? 'Error interno desconocido'),
    stack: errObj?.stack ?? null,
    route: context?.route ?? null,
    context: context?.method ? { method: context.method } : undefined,
  });

  return NextResponse.json(
    { error: 'Ocurrió un error interno. Por favor intenta nuevamente.' },
    { status: 500 },
  );
}
