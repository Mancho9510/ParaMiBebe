---
id: "AUX-001"
titulo: "Error Boundary sin telemetría ni canal de ayuda directa por WhatsApp"
tipo: atasco-ux
severidad: media
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-01-Invitacion-y-Bienvenida]]"
modulo: "[[Modulo-Frontend-Experiencia-Publica]]"
archivos:
  - "src/app/error.tsx"
  - "src/lib/error-support.ts"
impacto_usuario: "Si ocurre un error inesperado, el invitado solo puede reintentar o volver al inicio, sin opción de escribir a los papás ni registro del digest del error."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-28
tags:
  - atlas/hallazgo
  - atlas/atasco-ux
---

# AUX-001 — Error Boundary sin telemetría ni canal de ayuda directa por WhatsApp

> [!note] Fricción para invitados no técnicos
> `src/app/error.tsx` tiene una estética muy cuidada, pero **descarta el parámetro `error`** (ni lo reporta a un servicio de monitoreo ni muestra un código corto de referencia) y no ofrece un enlace de escape a WhatsApp para que el invitado avise si no pudo confirmar asistencia.

## Evidencia en código
- `src/app/error.tsx` (L7–12): recibe `{ reset }` ignorando `error` y `error.digest`.
- Solo ofrece botones `Intentar de nuevo` y `Volver al inicio`.

## Solución propuesta
1. Registrar `error` en `useEffect` (mínimo `console.error` estructurado hoy; `Sentry.captureException` cuando se integre telemetría).
2. Mostrar opcionalmente un código de referencia discreto (`error.digest`) y un botón secundario *"Avisar por WhatsApp"* hacia el contacto del evento.

## Criterio de verificación
- Forzar un error en un componente hijo y comprobar que se registra el error y aparece la vía de soporte.

## Resolución (2026-12-28)
- **Cambios realizados:**
  - `src/lib/error-support.ts`: creado helper puro con `DEFAULT_SUPPORT_WHATSAPP`, `buildErrorSupportPayload()`, `reportClientBoundaryError()` (registro estructurado `[Client Error Boundary]` listo para conectar a Sentry/observabilidad en `AGES-001`) y `buildErrorWhatsappSupportUrl()`.
  - `src/app/error.tsx`: ahora recibe `{ error, reset }`, registra el error estructurado en `useEffect`, consulta silenciosamente `/api/public/bootstrap` para usar `settings.whatsappContact` si está disponible (sin bloquear ni fallar si el backend está caído), muestra el `error.digest` como código de referencia discreto y agrega botón secundario **"Avisar por WhatsApp"**.
- **Evidencia de verificación:**
  - `npm run typecheck`: código `0`.
  - `npm test`: **6 archivos / 47 tests pasando**, incluyendo prueba de telemetría estructurada, generación de URL `wa.me` con/sin digest y render SSR (`renderToStaticMarkup`) de `ErrorPage` con `ERR-TEST-99`.
