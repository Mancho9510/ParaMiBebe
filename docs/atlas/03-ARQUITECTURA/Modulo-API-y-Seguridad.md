---
titulo: "Módulo API, Seguridad y Render de Tarjetas"
tipo_nota: modulo
capa: backend
riesgo: bajo
estado: activo
archivos_clave:
  - "src/lib/auth.ts"
  - "src/lib/ratelimit.ts"
  - "src/lib/idempotency.ts"
  - "src/lib/api-helpers.ts"
  - "src/lib/observability.ts"
  - "src/lib/validators.ts"
  - "src/lib/invitation-card-renderer.tsx"
lineas_aprox: 3400
actualizado: 2026-12-28
tags:
  - atlas/modulo
---

# Módulo API, Seguridad y Render de Tarjetas

## Responsabilidad
Expone los **27 Route Handlers** de Next.js App Router (públicos, admin, OpenGraph, tarjeta QR y healthcheck), aplicando validación Zod, sanitización anti-PII, verificación HMAC SHA-256, control de origen, honeypot anti-bot, rate limiting distribuido, idempotencia persistente y observabilidad centralizada.

## Superficie de endpoints
- **Públicos (7):** `/api/public/bootstrap`, `/api/public/rsvp`, `/api/public/rsvp/check-duplicate`, `/api/public/rsvp/lookup`, `/api/public/group-pools`, `/api/public/calendar`, `/api/public/client-error`.
- **Admin (17):** `/api/admin/login`, `logout`, `session`, `dashboard`, `errors`, `gifts`, `gifts/[id]`, `contributions/[id]`, `rsvps/[id]`, `settings`, `groups`, `groups/[id]`, `super-groups`, `super-groups/[id]`, `invitees`, `invitees/[id]`, `group-pools/[id]`.
- **Imágenes y salud (3):** `/api/og/invitacion`, `/api/invitacion/tarjeta`, `/api/health`.

## Archivos clave
- `src/lib/auth.ts`: firma HMAC SHA-256, cookie `bebe_admin_session`, tokens de auto-edición de invitado, `timingSafeEqual`, `isSameOriginRequest`, `isProductionAuthMisconfigured`.
- `src/lib/validators.ts`: esquemas Zod de entrada.
- `src/lib/ratelimit.ts`: `checkRateLimitDistributed` respaldado en Supabase (`check_api_rate_limit`, migración `010`) con respaldo automático en memoria.
- `src/lib/idempotency.ts`: caché L1 en memoria (TTL 10 min) complementando la columna única `idempotency_key` persistida en `public.rsvps`.
- `src/lib/observability.ts`: logs JSON estructurados, persistencia en `public.app_error_logs` (migración `011`), sanitización de PII y alerta webhook opcional (`ALERT_WEBHOOK_URL`).
- `src/lib/api-helpers.ts`: traducción de `ApiError`/`ZodError` y registro de errores 500 con stack trace en `observability.ts`.
- `src/lib/invitation-card-renderer.tsx`: render PNG de invitaciones OG (1200×630) y tarjeta QR (1080×1350) con caché LRU de PNG/QR y deduplicación en vuelo (`2.4 ms` / `1.9 ms` en 2da llamada).

## Hallazgos asociados (todos resueltos)
- [[ERR-001-Idempotencia-y-RateLimit-En-Memoria-Serverless]] *(resuelto)*
- [[ERR-003-Healthcheck-No-Valida-Supabase-Ni-Auth]] *(resuelto)*
- [[AUX-002-Render-Lento-Imagenes-OG-y-Tarjeta-QR]] *(resuelto)*
- [[AGES-001-Sin-Observabilidad-Errores-Produccion]] *(resuelto)*
