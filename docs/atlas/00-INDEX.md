---
titulo: "Atlas — Para Mi Bebé (Baby Shower)"
proyecto_id: paramibebe
tipo_proyecto: web-next
actualizado: 2026-12-28
tags:
  - atlas/index
---

# Atlas — Para Mi Bebé (`baby-shower-gabriel-eduardo`)

> [!info] Radiografía rápida del proyecto (auditada en código)
> - **Stack:** Next.js 15.5, React 19, TypeScript, Tailwind CSS v4, Supabase (PostgreSQL + RLS), Zod, Framer Motion, jsPDF, QRCode, Vitest.
> - **Tamaño real:** 126 archivos en `src/`, 27 API Route Handlers, 11 migraciones SQL (`001`–`011`), 6 suites / **49 tests pasando (Vitest)**, `npm run build` OK (`15/15` páginas).
> - **Estado de hallazgos:** **8/8 resueltos (0 abiertos)** — proyecto en estado `saludable`.
> - **Observabilidad:** logs JSON estructurados + tabla `public.app_error_logs` (migración `011`) + `GET /api/admin/errors` + `GET /api/health` real + webhook opcional `ALERT_WEBHOOK_URL`.

## Qué nos falta (Checklist operativo)
- [x] Ejecutar migración `supabase/migrations/011_error_observability_logs.sql` en el SQL Editor de Supabase.
- [x] Hacer `git commit` + push / deploy a Vercel con las mejoras de `ERR-001`–`003`, `AUX-001`–`002`, `AGES-001` y `ATEC-001`–`002`.
- [x] Verificar en producción `GET /api/health` (`200`, `status: "ok"`, `supabaseConfigured: true`, `authConfigured: true`, `dbOk: true`).
- [ ] *(Opcional)* Configurar `ALERT_WEBHOOK_URL` en Vercel (Slack/Discord/n8n) para alertas en tiempo real.
- [ ] Probar 1 enlace personalizado en WhatsApp (calentar caché OG) y 1 RSVP real de prueba (verificar en `/admin` y eliminarlo).

## Navegación principal
- 🎨 [[01-MAPA-SISTEMA.canvas|Mapa Visual del Sistema (Canvas)]]
- 📊 [[06-BASES/Tablero-Atascos-y-Errores.base|Tablero de Errores y Atascos (Kanban + Tablas)]]
- 🔀 [[06-BASES/Mapa-Flujos-Usuario.base|Mapa de Flujos del Usuario]]
- ⚙️ [[06-BASES/Inventario-Modulos.base|Inventario de Módulos]]
- 📡 [[05-PRODUCCION/00-Observabilidad-y-Telemetria|Observabilidad y Producción]]

## Flujos documentados
1. [[Flujo-01-Invitacion-y-Bienvenida|Invitación y Bienvenida]]
2. [[Flujo-02-Confirmacion-RSVP-y-Regalos|Confirmación RSVP y Canastilla Multi-Regalo]]
3. [[Flujo-03-Vaquitas-Grupales-y-Mural|Vaquitas Grupales, Mural de Deseos y Tarjeta QR]]
4. [[Flujo-04-Gestion-Panel-Admin|Gestión en Panel de Papás (/admin)]]

## Alertas y atascos abiertos

![[06-BASES/Tablero-Atascos-y-Errores.base#Abiertos por Severidad]]

## Flujos del usuario

![[06-BASES/Mapa-Flujos-Usuario.base#Flujos del Usuario]]

## Módulos de arquitectura

![[06-BASES/Inventario-Modulos.base#Módulos]]
