---
id: "AGES-001"
titulo: "Sin observabilidad centralizada de errores en producción"
tipo: atasco-gestion
severidad: alta
estado: detectado
origen: auditoria-codigo
flujo_afectado: "[[Flujo-02-Confirmacion-RSVP-y-Regalos]]"
modulo: "[[Modulo-API-y-Seguridad]]"
archivos:
  - "src/lib/api-helpers.ts"
  - "src/app/error.tsx"
impacto_usuario: "Si un invitado falla al confirmar asistencia en producción, el desarrollador no recibe alerta ni contexto y solo se entera si el invitado avisa manualmente."
fecha_detectado: 2026-12-23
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
