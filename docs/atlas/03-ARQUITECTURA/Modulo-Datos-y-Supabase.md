---
titulo: "Módulo Datos, Deduplicación y Supabase"
tipo_nota: modulo
capa: datos
riesgo: alto
estado: activo
archivos_clave:
  - "src/lib/db.ts"
  - "src/lib/family-dedup.ts"
  - "supabase/migrations/001_baby_shower_schema.sql"
  - "supabase/migrations/006_saas_themes_invitees_privacy_pools.sql"
  - "supabase/migrations/008_multi_gift_rsvp.sql"
lineas_aprox: 5600
actualizado: 2026-12-23
tags:
  - atlas/modulo
---

# Módulo Datos, Deduplicación y Supabase

## Responsabilidad
Centraliza todo el acceso a datos (Supabase con `SUPABASE_SERVICE_ROLE_KEY` o fallback JSON local `.data/baby-shower-db.json`), las reglas de deduplicación familiar/teléfono y la lógica atómica de reserva de cupos y regalos.

## Esquema Supabase (8 migraciones `001`–`008`)
- **Tablas (todas con RLS habilitado y 0 políticas públicas para `anon`):**
  1. `events` (base multi-tenant ready)
  2. `event_settings`
  3. `invitation_groups`
  4. `gifts`
  5. `rsvps` (contiene PII)
  6. `gift_contributions` (contiene PII)
  7. `invitees` (lista preliminar de invitados)
  8. `group_pools`
  9. `group_pool_pledges`
- **RPCs `security definer`:** `create_rsvp_with_allocations` (migración `006`) y `create_rsvp_multi_gift` (migración `008`) con bloqueos `FOR UPDATE` deterministas para evitar carreras en cupos y regalos.

## Archivos clave
- `src/lib/db.ts` — **3,674 líneas**: cliente Supabase, fallback JSON local, `appearance-override.json` y todas las operaciones CRUD/negocio.
- `src/lib/family-dedup.ts` — **1,219 líneas**: normalización de nombres/teléfonos, detección de conflictos entre miembros y reportes unificados.

## Hallazgos asociados
- [[ATEC-001-Monolito-db-ts-3674-Lineas]]
- [[ERR-002-Appearance-Override-Efimero-En-Vercel]]
