---
titulo: "Flujo 02 — Confirmación RSVP y Canastilla Multi-Regalo"
tipo_nota: flujo
rol: invitado
salud: saludable
friccion: baja
rutas_principales:
  - "/invitacion/[slug]"
  - "/api/public/rsvp/check-duplicate"
  - "/api/public/rsvp/lookup"
  - "/api/public/rsvp"
  - "/api/public/calendar"
actualizado: 2026-12-28
tags:
  - atlas/flujo
---

# Flujo 02 — Confirmación RSVP y Canastilla Multi-Regalo

## Resumen
Es el flujo crítico de negocio del proyecto. Un invitado completa un asistente de 4 pasos (**Tus datos → Asistencia → Regalo → Dedicatoria**), guarda borrador automático en `sessionStorage`, valida duplicados familiares/teléfono en tiempo real, arma una canastilla multi-regalo y envía una transacción atómica en Supabase (`create_rsvp_multi_gift`).

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Paso 1: Nombre y Teléfono"] --> B["POST /api/public/rsvp/check-duplicate"]
    B --> C{"¿Teléfono duplicado?"}
    C -->|"Sí"| D["Aviso familiar / elegir Ya me anotó un familiar"]
    C -->|"No"| E["Paso 2: Asistencia y Cupos"]
    D --> E
    E --> F["Validación family-dedup + miembros del grupo"]
    F --> G["Paso 3: Canastilla Multi-Regalo"]
    G --> H["Comunitario / Individual / Sobre / Otro / Sin regalo"]
    H --> I["Paso 4: Dedicatoria + alias público"]
    I --> J["POST /api/public/rsvp (honeypot + idempotencyKey)"]
    J --> K["createRsvpWithGift() -> RPC create_rsvp_multi_gift"]
    K -->|"201 OK"| L["Confirmación + WhatsApp + GET /api/public/calendar"]
    K -->|"409 / 500"| M["handleApiError (sin telemetría externa)"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ve el usuario | Archivo / Componente | API / Sistema | Datos / Tabla |
| --- | --- | --- | --- | --- |
| 1 | Ingreso de datos + borrador | `src/components/RsvpWizard.tsx` + `src/components/rsvp/StepDatos.tsx` + `useRsvpDraft.ts` | `POST /api/public/rsvp/check-duplicate`, `POST /api/public/rsvp/lookup` | `rsvps`, `invitation_groups` |
| 2 | Selección de integrantes/cupos | `src/components/rsvp/StepAsistencia.tsx` | `src/lib/family-dedup.ts` | `invitation_groups`, `rsvps` |
| 3 | Selección de regalos | `src/components/rsvp/StepRegalo.tsx` + `StepRegaloIndividualYOtros.tsx` + `SandPaintedGiftCard.tsx` | Estado `communalCart` / `individualCart` | `gifts` |
| 4 | Envío atómico e idempotente | `src/app/api/public/rsvp/route.ts` | `checkRateLimitDistributed`, `src/lib/db/rsvp-service.ts` | RPC `create_rsvp_multi_gift` → `rsvps`, `gift_contributions` |
| 5 | Guardar fecha en calendario | `src/components/CalendarEventCard.tsx` | `GET /api/public/calendar` (`.ics`) | `event_settings` |

## Riesgos y hallazgos vinculados
- [[ERR-001-Idempotencia-y-RateLimit-En-Memoria-Serverless]] — ✅ Resuelto (2026-12-28): `idempotency_key` único en `public.rsvps` + rate limit distribuido `check_api_rate_limit` (migración `010` aplicada en Supabase).
- [[ATEC-002-Componentes-Gigantes-RsvpWizard-y-AdminDashboard]] — ✅ Resuelto (2026-12-28): `RsvpWizard.tsx` reducido a 376 líneas + 7 vistas modulares (≤ 435 líneas) en `src/components/rsvp/`.
- [[ATEC-001-Monolito-db-ts-3674-Lineas]] — ✅ Resuelto (2026-12-28): `src/lib/db.ts` convertido en barrel de 44 líneas + 11 módulos en `src/lib/db/`.
- [[AGES-001-Sin-Observabilidad-Errores-Produccion]] — ✅ Resuelto (2026-12-28): `handleApiError` registra stack trace en JSON estructurado + `app_error_logs` (migración `011`) + webhook opcional.
