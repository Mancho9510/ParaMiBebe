---
titulo: "Módulo Datos, Deduplicación y Supabase"
tipo_nota: modulo
capa: datos
riesgo: medio
estado: activo
archivos_clave:
  - "src/lib/db.ts"
  - "src/lib/db/client.ts"
  - "src/lib/db/rsvp-service.ts"
  - "src/lib/db/admin-service.ts"
  - "src/lib/family-dedup.ts"
  - "supabase/migrations/001_baby_shower_schema.sql"
  - "supabase/migrations/006_saas_themes_invitees_privacy_pools.sql"
  - "supabase/migrations/008_multi_gift_rsvp.sql"
  - "supabase/migrations/009_super_groups_and_rsvp_self_edit.sql"
  - "supabase/migrations/010_persistent_idempotency_and_ratelimit.sql"
  - "supabase/migrations/011_error_observability_logs.sql"
lineas_aprox: 6800
actualizado: 2026-12-28
tags:
  - atlas/modulo
---

# Módulo Datos, Deduplicación y Supabase

## Responsabilidad
Centraliza todo el acceso a datos (Supabase con `SUPABASE_SERVICE_ROLE_KEY` o fallback JSON local `.data/baby-shower-db.json`), las reglas de deduplicación familiar/teléfono y la lógica atómica de reserva de cupos y regalos.

## Esquema Supabase (11 migraciones `001`–`011`)
- **Tablas (todas con RLS habilitado y 0 políticas públicas para `anon`):**
  1. `events` (base multi-tenant ready)
  2. `event_settings`
  3. `super_groups` (migración `009`)
  4. `invitation_groups`
  5. `gifts`
  6. `rsvps` (contiene PII + `idempotency_key` único en migración `010`)
  7. `gift_contributions` (contiene PII)
  8. `invitees` (lista preliminar de invitados)
  9. `group_pools`
  10. `group_pool_pledges`
  11. `api_rate_limits` (migración `010`, aplicada)
  12. `app_error_logs` (migración `011`, pendiente ejecutar en Supabase)
- **RPCs `security definer`:** `create_rsvp_with_allocations` (`006`/`010`), `create_rsvp_multi_gift` (`008`/`010`), `update_rsvp_gifts_and_dedication` (`009`) y `check_api_rate_limit` (`010`).

## Archivos clave
- `src/lib/db.ts` (barrel de **44 líneas**) + `src/lib/db/` (**11 módulos**: `client.ts`, `seed.ts`, `local-store.ts`, `mappers.ts`, `public-queries.ts`, `rsvp-service.ts`, `rsvp-self-edit.ts`, `admin-service.ts`, `groups-service.ts`, `invitees-service.ts`, `pools-service.ts`).
- `src/lib/family-dedup.ts` — **1,219 líneas**: normalización de nombres/teléfonos, detección de conflictos entre miembros y reportes unificados.

## Hallazgos asociados (todos resueltos)
- [[ATEC-001-Monolito-db-ts-3674-Lineas]] *(resuelto)*
- [[ERR-002-Appearance-Override-Efimero-En-Vercel]] *(resuelto)*
