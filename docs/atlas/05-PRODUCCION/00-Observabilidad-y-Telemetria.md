---
titulo: "Observabilidad y Producción — Para Mi Bebé"
tipo_nota: produccion
entorno: produccion
actualizado: 2026-12-28
tags:
  - atlas/produccion
---

# Observabilidad y Producción — Para Mi Bebé

## Estado actual de telemetría
- **Errores backend (API):** `handleApiError` en `src/lib/api-helpers.ts` registra errores 500 mediante `src/lib/observability.ts` (JSON estructurado + tabla `public.app_error_logs` con RLS estricto + webhook opcional `ALERT_WEBHOOK_URL`), consultable en `GET /api/admin/errors`. *(Resuelto: [[AGES-001-Sin-Observabilidad-Errores-Produccion]])*
- **Errores frontend:** `src/app/error.tsx` reporta `stack`, `digest` y ruta vía `POST /api/public/client-error`, muestra código de referencia discreto y ofrece botón directo **"Avisar por WhatsApp"**. *(Resuelto: [[AUX-001-ErrorBoundary-Sin-Telemetria-Ni-Ayuda-WhatsApp]])*
- **Healthcheck:** `GET /api/health` valida `isProductionAuthMisconfigured()` y conectividad real a `event_settings` en Supabase, devolviendo `200 ok` o `503 degraded` sin exponer secretos. *(Resuelto: [[ERR-003-Healthcheck-No-Valida-Supabase-Ni-Auth]])*
- **Tests automatizados:** Vitest (`npm test`) — 6 suites, **49/49 tests pasando**.

## Variables de entorno críticas (sin valores secretos)
- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (o `SUPABASE_SECRET_KEY`)
- `ADMIN_PASSWORD` (obligatoria en producción; si falta se bloquea el login)
- `SESSION_SECRET` (mínimo 16 caracteres; obligatoria en producción)
- `NEXT_PUBLIC_SITE_URL` (recomendada para URLs absolutas en tarjetas QR y OpenGraph)
- `ALERT_WEBHOOK_URL` (opcional HTTPS: Slack/Discord/n8n para alertas de errores 500 o fallos de cliente)

## Checklist pre-envío masivo de invitaciones
- [ ] Confirmar en Vercel que `ADMIN_PASSWORD` y `SESSION_SECRET` estén definidas (no debe salir `503` al entrar a `/admin`).
- [ ] Confirmar que `008_multi_gift_rsvp.sql`, `009_super_groups_and_rsvp_self_edit.sql`, `010_persistent_idempotency_and_ratelimit.sql` *(aplicada 2026-12-28)* y `011_error_observability_logs.sql` estén aplicadas en Supabase.
- [ ] Probar una invitación personalizada en WhatsApp para calentar caché de `/api/og/invitacion`.
- [ ] Hacer 1 RSVP de prueba completo y verificar que se vea en `/admin` (y eliminarlo después).
- [ ] Configurar opcionalmente `ALERT_WEBHOOK_URL` en Vercel antes del pico de tráfico.

## Playbook rápido ante incidente
1. Revisar `GET /api/admin/errors` (con sesión `/admin`) o los logs en Vercel Functions buscando `"event":"app_error"`.
2. Verificar `GET /api/health` (`supabaseConfigured`, `authConfigured`, `dbOk`).
3. Registrar el hallazgo en `04-DIAGNOSTICO/` con `origen: produccion-logs`.
4. Correr `node D:\AtlasMaster\kit\atlas-sync.mjs` para verlo reflejado en `D:\AtlasMaster`.
