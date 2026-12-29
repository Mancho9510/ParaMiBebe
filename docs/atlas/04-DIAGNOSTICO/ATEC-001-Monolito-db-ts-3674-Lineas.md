---
id: "ATEC-001"
titulo: "Monolito de acceso a datos en src/lib/db.ts (3,674 líneas)"
tipo: atasco-tecnico
severidad: alta
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-02-Confirmacion-RSVP-y-Regalos]]"
modulo: "[[Modulo-Datos-y-Supabase]]"
archivos:
  - "src/lib/db.ts"
  - "src/lib/db/client.ts"
  - "src/lib/db/seed.ts"
  - "src/lib/db/local-store.ts"
  - "src/lib/db/mappers.ts"
  - "src/lib/db/public-queries.ts"
  - "src/lib/db/rsvp-service.ts"
  - "src/lib/db/rsvp-self-edit.ts"
  - "src/lib/db/admin-service.ts"
  - "src/lib/db/groups-service.ts"
  - "src/lib/db/invitees-service.ts"
  - "src/lib/db/pools-service.ts"
impacto_usuario: "Aumenta el tiempo para localizar bugs, eleva el riesgo de romper otro flujo al tocar una consulta y dificulta evolucionar hacia el modo multi-tenant."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-28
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

## Resolución (2026-12-28)
`src/lib/db.ts` (que había crecido a **5,238 líneas**) se modularizó de forma verbatim en 11 módulos cohesionados dentro de `src/lib/db/`, dejando `src/lib/db.ts` como un **barrel de 44 líneas** con las mismas 32 firmas públicas (cero cambios en los consumidores).

| Archivo | Líneas | Responsabilidad |
| --- | ---: | --- |
| `src/lib/db.ts` | 44 | Barrel de re-exports públicos |
| `src/lib/db/client.ts` | 80 | `ApiError`, cliente Supabase y detección de errores de esquema/RPC |
| `src/lib/db/local-store.ts` | 108 | Fallback JSON local con cola de escritura y respaldo en memoria |
| `src/lib/db/public-queries.ts` | 90 | `getBootstrapData`, `checkRsvpPhoneDuplicate`, `checkDatabaseHealth` |
| `src/lib/db/pools-service.ts` | 390 | Vaquitas grupales (públicas y admin) |
| `src/lib/db/invitees-service.ts` | 419 | Lista preliminar de invitados e importación masiva |
| `src/lib/db/mappers.ts` | 443 | Mappers Supabase ↔ dominio y `loadDatabaseState` |
| `src/lib/db/admin-service.ts` | 458 | Dashboard admin, regalos, aportes, moderación y settings |
| `src/lib/db/seed.ts` | 471 | Estado semilla inicial (`createInitialSeedState`) |
| `src/lib/db/rsvp-self-edit.ts` | 776 | Consulta y auto-edición segura de regalos y dedicatoria |
| `src/lib/db/groups-service.ts` | 860 | Grupos, súper grupos y sincronización con invitados |
| `src/lib/db/rsvp-service.ts` | 1,253 | Alta atómica de RSVPs, idempotencia y multi-regalo |

- **Evidencia de verificación:**
  - `npm run typecheck`: código `0` (sin errores ni ciclos).
  - `npm test`: **6 archivos / 49 tests pasando** (incluyendo el test de texto fuente de ERR-002 actualizado para inspeccionar los módulos extraídos).
