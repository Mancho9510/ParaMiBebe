---
id: "ERR-001"
titulo: "Idempotencia y Rate Limit en memoria en entorno serverless"
tipo: error
severidad: alta
estado: detectado
origen: auditoria-codigo
flujo_afectado: "[[Flujo-02-Confirmacion-RSVP-y-Regalos]]"
modulo: "[[Modulo-API-y-Seguridad]]"
archivos:
  - "src/lib/idempotency.ts"
  - "src/lib/ratelimit.ts"
  - "src/app/api/public/rsvp/route.ts"
  - "src/app/api/public/group-pools/route.ts"
impacto_usuario: "En Vercel con múltiples instancias o cold starts, un doble envío tras reintento de red podría duplicar RSVPs o evadir el límite de fuerza bruta/abuso."
fecha_detectado: 2026-12-23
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
