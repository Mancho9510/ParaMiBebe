---
id: "ERR-003"
titulo: "Healthcheck /api/health no valida Supabase ni variables críticas de auth"
tipo: error
severidad: media
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-04-Gestion-Panel-Admin]]"
modulo: "[[Modulo-API-y-Seguridad]]"
archivos:
  - "src/app/api/health/route.ts"
  - "src/lib/auth.ts"
  - "src/lib/db.ts"
impacto_usuario: "Un monitor puede reportar la app como saludable (200 OK) aunque Supabase esté caído o falten ADMIN_PASSWORD / SESSION_SECRET en producción."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-28
tags:
  - atlas/hallazgo
  - atlas/error
---

# ERR-003 — Healthcheck `/api/health` no valida Supabase ni variables críticas de auth

> [!warning] Punto ciego operativo
> El endpoint `GET /api/health` responde únicamente `{ ok: true, timestamp }` sin comprobar si la app puede conectarse a Supabase ni si `isProductionAuthMisconfigured()` está en `true`.

## Evidencia en código
- `src/app/api/health/route.ts` (L5–18): respuesta estática `200 OK` sin llamadas a `db.ts` ni `auth.ts`.

## Solución propuesta
1. Mantener `/api/health` ligero para liveness y agregar flags booleanos no sensibles (`supabaseConfigured`, `authConfigured`, `dbOk`) — sin exponer secretos ni trazas.
2. Responder `503` si en producción falla el check mínimo (`select id from event_settings limit 1`) o si falta `SESSION_SECRET`/`ADMIN_PASSWORD`.

## Criterio de verificación
- Llamar a `/api/health` con variables faltantes debe devolver `503` con estado degradado explícito.

## Resolución (2026-12-28)
- **Cambios realizados:**
  - `src/lib/db.ts`: exportado `checkDatabaseHealth()` que verifica `event_settings` (`select('id').limit(1)`) cuando Supabase está configurado, devolviendo `{ supabaseConfigured, dbOk }` sin exponer secretos ni trazas.
  - `src/app/api/health/route.ts`: valida `isProductionAuthMisconfigured()` y `checkDatabaseHealth()`, devolviendo flags booleanos no sensibles (`ok`, `status: 'ok' | 'degraded'`, `supabaseConfigured`, `authConfigured`, `dbOk`, `timestamp`), con HTTP `200` cuando está saludable y `503` cuando está degradado (incluyendo producción sin Supabase o sin credenciales de auth).
- **Evidencia de verificación:**
  - `npm run typecheck`: código `0`.
  - `npm test`: **6 archivos / 46 tests pasando**, incluyendo prueba de `/api/health` en entorno local (`200 ok`) y en producción simulada sin variables (`503 degraded`, sin filtrar secretos).
