---
id: "AGES-001"
titulo: "Sin observabilidad centralizada de errores en producción"
tipo: atasco-gestion
severidad: alta
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-02-Confirmacion-RSVP-y-Regalos]]"
modulo: "[[Modulo-API-y-Seguridad]]"
archivos:
  - "src/lib/observability.ts"
  - "src/lib/api-helpers.ts"
  - "src/lib/error-support.ts"
  - "src/app/error.tsx"
  - "src/app/api/public/client-error/route.ts"
  - "src/app/api/admin/errors/route.ts"
  - "supabase/migrations/011_error_observability_logs.sql"
impacto_usuario: "Si un invitado falla al confirmar asistencia en producción, el desarrollador no recibe alerta ni contexto y solo se entera si el invitado avisa manualmente."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-28
tags:
  - atlas/hallazgo
  - atlas/atasco-gestion
---

# AGES-001 — Sin observabilidad centralizada de errores en producción

> [!important] Brecha frente a `limpieza-rr-v2`
> A diferencia de `limpieza-rr-v2` (que ya cuenta con `@sentry/nextjs` y `@vercel/speed-insights`), `paramibebe` solo registra errores 500 con `console.error('[API Error]', error)` en `src/lib/api-helpers.ts`.

## Evidencia en código
- `package.json`: sin `@sentry/nextjs` ni logger estructurado.
- `src/lib/api-helpers.ts` (L23): `console.error('[API Error]', error);`
- `src/app/error.tsx`: ignora el objeto `error`.

## Solución propuesta
1. Integrar `@sentry/nextjs` (mismo estándar que ya usas en `limpieza-rr-v2`) o configurar alertas sobre los logs de Vercel.
2. Registrar `origen: produccion-sentry` en `04-DIAGNOSTICO/` cuando lleguen incidencias reales.
3. Antes del envío masivo de invitaciones, activar una prueba rápida de extremo a extremo (RSVP real de prueba + borrado desde `/admin`).

## Criterio de verificación
- Un error simulado en servidor y en cliente debe aparecer con stack trace en el panel de observabilidad y/o generar alerta.

## Resolución (2026-12-28)
- **Pipeline centralizado sin dependencias externas obligatorias:**
  - `supabase/migrations/011_error_observability_logs.sql`: tabla `public.app_error_logs` (RLS estricto, 0 políticas públicas) e índices por fecha y origen.
  - `src/lib/observability.ts`: logs JSON estructurados por `console.error`, buffer local de respaldo (máx. 100), persistencia en Supabase con degradación limpia si falta la migración `011`, sanitización automática de PII/credenciales en `context` y alerta webhook opcional vía `ALERT_WEBHOOK_URL` (timeout 3 s, no bloqueante).
  - `src/lib/api-helpers.ts`: `handleApiError(error, { route, method })` registra errores 500 con stack trace en observabilidad sin exponer detalles internos al cliente. Conectado con contexto explícito en `POST/PATCH /api/public/rsvp`, `POST /api/public/group-pools` y `POST /api/admin/login`.
  - `src/app/api/public/client-error/route.ts` (rate limit 15/min) + `src/lib/error-support.ts`: reporta errores de `src/app/error.tsx` con `stack`, `digest` y ruta.
  - `src/app/api/admin/errors/route.ts`: endpoint autenticado (`isAdminAuthenticated`) para consultar errores recientes.
  - `.env.example`: documentada la variable opcional `ALERT_WEBHOOK_URL`.
- **Evidencia de verificación:**
  - `npm run typecheck`: código `0`.
  - `npm test`: **6 archivos / 49 tests pasando**, verificando captura de stack trace en `server_api` y `client_boundary`, sanitización de PII, protección admin en `/api/admin/errors` y RLS estricto de migración `011`.
- **Acción pendiente en producción:** ejecutar `supabase/migrations/011_error_observability_logs.sql` en el SQL Editor de Supabase (y opcionalmente configurar `ALERT_WEBHOOK_URL` en Vercel para alertas en Slack/Discord/n8n).
