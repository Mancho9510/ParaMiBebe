---
titulo: "Flujo 04 — Gestión en Panel de Papás (/admin)"
tipo_nota: flujo
rol: admin
salud: saludable
friccion: baja
rutas_principales:
  - "/admin"
  - "/api/admin/login"
  - "/api/admin/dashboard"
  - "/api/admin/errors"
  - "/api/admin/invitees"
  - "/api/admin/gifts"
  - "/api/admin/groups"
  - "/api/admin/super-groups"
  - "/api/admin/settings"
actualizado: 2026-12-28
tags:
  - atlas/flujo
---

# Flujo 04 — Gestión en Panel de Papás (`/admin`)

## Resumen
Panel privado protegido por contraseña y cookie `HttpOnly` firmada con HMAC SHA-256 (`bebe_admin_session`, TTL 7 días). Permite gestionar RSVPs, lista preliminar de invitados con estados de envío por WhatsApp, mural de deseos, regalos, grupos/privacidad, vaquitas y configuración visual del evento.

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Admin abre /admin"] --> B{"¿Cookie bebe_admin_session válida?"}
    B -->|"No"| C["Formulario login"]
    C --> D["POST /api/admin/login"]
    D --> E["isSameOriginRequest + isProductionAuthMisconfigured + rate limit"]
    E --> F["verifyAdminPassword (timingSafeEqual)"]
    F -->|"OK"| G["Cookie HMAC HttpOnly 7d"]
    B -->|"Sí"| H["getAdminDashboard() SSR"]
    G --> H
    H --> I["AdminDashboard (6 pestañas)"]
    I --> J["guests / invitees / mural / gifts / groups / settings"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ve el admin | Archivo / Componente | API / Sistema | Datos / Tabla |
| --- | --- | --- | --- | --- |
| 1 | Acceso y verificación de sesión | `src/app/admin/page.tsx` | `src/lib/auth.ts` | Cookie HMAC |
| 2 | Login seguro (anti-CSRF y timing-safe) | `src/app/api/admin/login/route.ts` | `checkRateLimit('admin-login:ip')` | `ADMIN_PASSWORD`, `SESSION_SECRET` |
| 3 | Tablero principal (6 pestañas) | `src/components/AdminDashboard.tsx` + `src/components/admin/` | `/api/admin/dashboard`, `errors`, `gifts`, `groups`, `super-groups`, `rsvps`, `contributions`, `settings`, `group-pools` | Todas las tablas con `service_role` |
| 4 | Lista preliminar y envíos WhatsApp | `src/components/AdminInviteesTab.tsx` + `src/components/admin/invitees/` | `/api/admin/invitees`, `src/lib/message-dispatcher.ts` | `invitees`, `invitation_groups` |

## Riesgos y hallazgos vinculados
- [[ATEC-002-Componentes-Gigantes-RsvpWizard-y-AdminDashboard]] — ✅ Resuelto (2026-12-28): `AdminDashboard.tsx` (263 líneas) y `AdminInviteesTab.tsx` (86 líneas) modularizados en `src/components/admin/` y `src/components/admin/invitees/`.
- [[ERR-002-Appearance-Override-Efimero-En-Vercel]] — ✅ Resuelto (2026-12-28): eliminado fallback efímero en `os.tmpdir()`/RAM; `event_settings` en Supabase es única fuente de verdad.
- [[ERR-003-Healthcheck-No-Valida-Supabase-Ni-Auth]] — ✅ Resuelto (2026-12-28): `GET /api/health` valida Supabase y auth y devuelve `503 degraded` si falta configuración.
