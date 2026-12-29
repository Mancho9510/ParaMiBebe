---
titulo: "Módulo API, Seguridad y Render de Tarjetas"
tipo_nota: modulo
capa: backend
riesgo: medio
estado: activo
archivos_clave:
  - "src/lib/auth.ts"
  - "src/lib/ratelimit.ts"
  - "src/lib/idempotency.ts"
  - "src/lib/api-helpers.ts"
  - "src/lib/validators.ts"
  - "src/lib/invitation-card-renderer.tsx"
lineas_aprox: 2500
actualizado: 2026-12-23
tags:
  - atlas/modulo
---

# Módulo API, Seguridad y Render de Tarjetas

## Responsabilidad
Expone los **22 Route Handlers** de Next.js App Router (públicos, admin, OpenGraph, tarjeta QR y healthcheck), aplicando validación Zod, sanitización anti-PII, verificación HMAC SHA-256, control de origen, honeypot anti-bot, rate limiting e idempotencia.

## Superficie de endpoints
- **Públicos (5):** `/api/public/bootstrap`, `/api/public/rsvp`, `/api/public/rsvp/check-duplicate`, `/api/public/group-pools`, `/api/public/calendar`.
- **Admin (14):** `/api/admin/login`, `logout`, `session`, `dashboard`, `gifts`, `gifts/[id]`, `contributions/[id]`, `rsvps/[id]`, `settings`, `groups`, `groups/[id]`, `invitees`, `invitees/[id]`, `group-pools/[id]`.
- **Imágenes y salud (3):** `/api/og/invitacion`, `/api/invitacion/tarjeta`, `/api/health`.

## Archivos clave
- `src/lib/auth.ts` (173 líneas): firma HMAC SHA-256, cookie `bebe_admin_session`, `timingSafeEqual`, `isSameOriginRequest`, `isProductionAuthMisconfigured`.
- `src/lib/validators.ts` (529 líneas): esquemas Zod de entrada.
- `src/lib/ratelimit.ts` (65 líneas): rate limit en memoria (máx. 2,000 buckets).
- `src/lib/idempotency.ts` (64 líneas): caché en memoria (TTL 10 min, máx. 1,000 entradas).
- `src/lib/api-helpers.ts` (28 líneas): traducción de `ApiError` y `ZodError` + `console.error` para 500.
- `src/lib/invitation-card-renderer.tsx` (1,015 líneas): render PNG de invitaciones OG (1200×630) y tarjeta QR (1080×1350).

## Hallazgos asociados
- [[ERR-001-Idempotencia-y-RateLimit-En-Memoria-Serverless]]
- [[ERR-003-Healthcheck-No-Valida-Supabase-Ni-Auth]]
- [[AUX-002-Render-Lento-Imagenes-OG-y-Tarjeta-QR]]
- [[AGES-001-Sin-Observabilidad-Errores-Produccion]]
