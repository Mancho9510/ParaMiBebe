---
titulo: "Observabilidad y Producción — Para Mi Bebé"
tipo_nota: produccion
entorno: produccion
actualizado: 2026-12-23
tags:
  - atlas/produccion
---

# Observabilidad y Producción — Para Mi Bebé

## Estado actual de telemetría
- **Errores backend (API):** solo `console.error('[API Error]', error)` en `src/lib/api-helpers.ts`. *(Pendiente conectar Sentry — ver [[AGES-001-Sin-Observabilidad-Errores-Produccion]])*
- **Errores frontend:** `src/app/error.tsx` no reporta `error.digest`. *(Ver [[AUX-001-ErrorBoundary-Sin-Telemetria-Ni-Ayuda-WhatsApp]])*
- **Healthcheck:** `GET /api/health` responde `200 OK` estático sin validar Supabase ni auth. *(Ver [[ERR-003-Healthcheck-No-Valida-Supabase-Ni-Auth]])*
- **Tests automatizados:** Vitest (`npm test`) — 5 suites, **39/39 tests pasando**.

## Variables de entorno críticas (sin valores secretos)
- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (o `SUPABASE_SECRET_KEY`)
- `ADMIN_PASSWORD` (obligatoria en producción; si falta se bloquea el login)
- `SESSION_SECRET` (mínimo 16 caracteres; obligatoria en producción)
- `NEXT_PUBLIC_SITE_URL` (recomendada para URLs absolutas en tarjetas QR y OpenGraph)

## Checklist pre-envío masivo de invitaciones
- [ ] Confirmar en Vercel que `ADMIN_PASSWORD` y `SESSION_SECRET` estén definidas (no debe salir `503` al entrar a `/admin`).
- [ ] Confirmar que `008_multi_gift_rsvp.sql` esté aplicada en Supabase (`create_rsvp_multi_gift` disponible).
- [ ] Probar una invitación personalizada en WhatsApp para calentar caché de `/api/og/invitacion`.
- [ ] Hacer 1 RSVP de prueba completo y verificar que se vea en `/admin` (y eliminarlo después).
- [ ] Conectar alertas de errores (Sentry) antes del pico de tráfico.

## Playbook rápido ante incidente
1. Revisar logs en Vercel Functions buscando `[API Error]`.
2. Verificar estado de Supabase (tablas y RPC `create_rsvp_multi_gift`).
3. Registrar el hallazgo en `04-DIAGNOSTICO/` con `origen: produccion-logs` o `produccion-sentry`.
4. Correr `node D:\AtlasMaster\kit\atlas-sync.mjs` para verlo reflejado en `D:\AtlasMaster`.
