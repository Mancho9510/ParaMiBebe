---
id: "ATEC-001"
titulo: "Monolito de acceso a datos en src/lib/db.ts (3,674 líneas)"
tipo: atasco-tecnico
severidad: alta
estado: detectado
origen: auditoria-codigo
flujo_afectado: "[[Flujo-02-Confirmacion-RSVP-y-Regalos]]"
modulo: "[[Modulo-Datos-y-Supabase]]"
archivos:
  - "src/lib/db.ts"
impacto_usuario: "Aumenta el tiempo para localizar bugs, eleva el riesgo de romper otro flujo al tocar una consulta y dificulta evolucionar hacia el modo multi-tenant."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/atasco-tecnico
---

# ATEC-001 — Monolito de acceso a datos en `src/lib/db.ts` (3,674 líneas)

> [!warning] Deuda estructural principal del backend
> `src/lib/db.ts` concentra en un único archivo (3,674 líneas): seed inicial, cliente Supabase, persistencia JSON local, overrides de apariencia, queries públicas, queries admin, deduplicación, regalos, grupos, invitados y vaquitas grupales.

## Evidencia en código
- Conteo verificado en disco: `src/lib/db.ts` = **3,674 líneas** (archivo más grande de todo `src/`).

## Solución propuesta (incremental, sin romper contratos)
Dividir `src/lib/db.ts` en `src/lib/db/` manteniendo re-exports desde `src/lib/db.ts`:
1. `client.ts` (configuración Supabase y errores `ApiError`)
2. `local-store.ts` (seed y fallback JSON `.data/`)
3. `public-queries.ts` (`getBootstrapData`, `checkRsvpPhoneDuplicate`)
4. `rsvp-service.ts` (`createRsvpWithGift`, reservas multi-regalo)
5. `admin-service.ts` (dashboard, gifts, groups, invitees, settings, pools)

## Criterio de verificación
- Mantener los 39/39 tests de Vitest pasando tras cada extracción sin cambiar firmas públicas.
