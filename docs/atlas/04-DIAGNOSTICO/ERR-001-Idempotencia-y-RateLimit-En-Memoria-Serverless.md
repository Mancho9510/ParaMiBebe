---
id: "ERR-001"
titulo: "Idempotencia y Rate Limit en memoria en entorno serverless"
tipo: error
severidad: alta
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-02-Confirmacion-RSVP-y-Regalos]]"
modulo: "[[Modulo-API-y-Seguridad]]"
archivos:
  - "src/lib/idempotency.ts"
  - "src/lib/ratelimit.ts"
  - "src/lib/db.ts"
  - "src/app/api/public/rsvp/route.ts"
  - "src/app/api/public/group-pools/route.ts"
  - "supabase/migrations/010_persistent_idempotency_and_ratelimit.sql"
impacto_usuario: "En Vercel con múltiples instancias o cold starts, un doble envío tras reintento de red podría duplicar RSVPs o evadir el límite de fuerza bruta/abuso."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-28
tags:
  - atlas/hallazgo
  - atlas/error
---

# ERR-001 — Idempotencia y Rate Limit en memoria en entorno serverless

> [!danger] Impacto en producción
> Tanto `idempotency.ts` (`new Map`, TTL 10 min) como `ratelimit.ts` (`new Map`, máx. 2,000 buckets) residen únicamente en la memoria RAM de la instancia Node.js actual. En despliegues serverless (Vercel), dos peticiones simultáneas pueden caer en instancias distintas y reiniciar contadores tras cada cold start.

## Evidencia en código
- `src/lib/idempotency.ts` (L18): `const cache = new Map<string, CacheEntry>();`
- `src/lib/ratelimit.ts` (L6): `const buckets = new Map<string, Bucket>();`
- Consumidos por `POST /api/public/rsvp`, `POST /api/public/rsvp/check-duplicate`, `POST /api/public/group-pools` y `POST /api/admin/login`.

## Solución propuesta
1. Persistir `idempotency_key` directamente en una columna única en `public.rsvps` (o tabla auxiliar en Supabase) dentro de `create_rsvp_multi_gift` para garantizar idempotencia real multi-instancia.
2. Evaluar Upstash Redis (`@upstash/ratelimit`, ya usado en `limpieza-rr-v2`) para el rate limit de `admin-login` y `rsvp` si el tráfico crece.

## Criterio de verificación
- Enviar dos `POST /api/public/rsvp` con la misma `idempotencyKey` incluso tras reiniciar el proceso debe devolver exactamente el mismo `rsvpId` sin duplicar fila en BD.

## Resolución (2026-12-28)
- **Migración SQL (`supabase/migrations/010_persistent_idempotency_and_ratelimit.sql`):**
  - Columna `public.rsvps.idempotency_key` con índice único parcial `idx_rsvps_idempotency_key_unique`.
  - Actualización de `create_rsvp_multi_gift` y `create_rsvp_with_allocations` (eliminando sobrecargas previas para evitar ambigüedad en PostgREST) con `pg_advisory_xact_lock`, retorno temprano `idempotentReplay: true` y persistencia de `idempotency_key`.
  - Nueva tabla `public.api_rate_limits` (RLS activo, 0 políticas públicas) y RPC atómica `check_api_rate_limit` accesible solo para `service_role`.
- **Backend y rutas:**
  - `src/lib/types.ts`: agregado `idempotencyKey?: string | null` en `PrivateRsvp` (nunca proyectado en `sanitizeBootstrapForPublic`).
  - `src/lib/idempotency.ts`: agregado `guestToken` en `RsvpIdempotentResponse` y `clearIdempotencyCache()` para pruebas de cold start.
  - `src/lib/db.ts`: persistencia y replay idempotente antes de validar conflictos familiares/cupos tanto en JSON local como en Supabase (con degradación segura si aún no se ha aplicado la migración `010`, y manejo de `23505`).
  - `src/lib/ratelimit.ts` y 5 Route Handlers (`rsvp` POST/PATCH, `rsvp/check-duplicate`, `rsvp/lookup`, `group-pools`, `admin/login`): migrados a `checkRateLimitDistributed` con respaldo automático en memoria.
  - `POST /api/public/rsvp`: responde `200` en replay idempotente y `201` en creación nueva.
- **Evidencia de verificación:**
  - `npm run typecheck`: exit code `0`.
  - `npm test`: **6 archivos / 44 tests pasando**, incluyendo cold start (`clearIdempotencyCache()`), envío concurrente (`Promise.all`), validación de migración `010`, ausencia de `idempotencyKey` en `/api/public/bootstrap` y `checkRateLimitDistributed`.
- **Migración en producción:** `supabase/migrations/010_persistent_idempotency_and_ratelimit.sql` ejecutada sin errores en Supabase (2026-12-28).
