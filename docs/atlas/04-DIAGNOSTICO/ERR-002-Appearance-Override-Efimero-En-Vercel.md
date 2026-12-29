---
id: "ERR-002"
titulo: "Appearance override persistido en archivo temporal efímero en Vercel"
tipo: error
severidad: media
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-04-Gestion-Panel-Admin]]"
modulo: "[[Modulo-Datos-y-Supabase]]"
archivos:
  - "src/lib/db.ts"
impacto_usuario: "Cambios de tema (niño/niña), estilo de globos, tipografía o nota de gratitud pueden verse distintos entre usuarios o perderse si se guardaron en el respaldo de os.tmpdir() o memoria."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-28
tags:
  - atlas/hallazgo
  - atlas/error
---

# ERR-002 — Appearance override persistido en archivo temporal efímero en Vercel

> [!warning] Impacto en producción
> En `src/lib/db.ts` (L112–163), `getAppearanceOverridePath()` cae a `os.tmpdir()/baby-shower-appearance-override.json` cuando `VERCEL === '1'` y mantiene un `memoryAppearanceOverride` como respaldo silencioso (`catch {}`). Ese almacenamiento es efímero y no se comparte entre lambdas.

## Evidencia en código
- `src/lib/db.ts` (L116–118): `if (process.env.VERCEL === '1') return path.join(os.tmpdir(), 'baby-shower-appearance-override.json');`
- `src/lib/db.ts` (L129): `let memoryAppearanceOverride: AppearanceOverride = {};`
- `src/lib/db.ts` (L159–161): captura silenciosamente errores de escritura en filesystem.

## Solución propuesta
1. Asegurar que `theme_variant`, `balloon_style`, `font_preset` y `gift_gratitude_note` (ya presentes en `006_saas_themes_invitees_privacy_pools.sql`) sean la **única fuente de verdad** cuando Supabase está configurado.
2. Restringir `appearance-override.json` exclusivamente al modo local JSON fallback (cuando `isSupabaseConfigured() === false`).

## Criterio de verificación
- Cambiar tema/globos/fuente desde `/admin` en producción y validar persistencia tras redeploy o desde otro dispositivo.

## Resolución (2026-12-28)
- **Cambios realizados en `src/lib/db.ts`:**
  - Eliminados `getAppearanceOverridePath()`, `AppearanceOverride`, `memoryAppearanceOverride`, `readAppearanceOverride()` y `writeAppearanceOverride()`.
  - `loadDatabaseState()` usa directamente `event_settings` de Supabase como única fuente de verdad (sin leer archivos temporales ni memoria).
  - `updateEventSettings()` ya no guarda cambios de apariencia de forma silenciosa en `os.tmpdir()` o RAM: si faltan las columnas de migración `006` y se editan propiedades de apariencia, devuelve `503` con código `MIGRATION_006_REQUIRED`; si no se editan propiedades de apariencia, reintenta solo los campos existentes.
  - Se conserva `migration006Pending` en `getAdminDashboard()` para el aviso en `AdminDashboard.tsx`.
  - En modo JSON local (`!isSupabaseConfigured()`), las propiedades persisten directamente en `.data/baby-shower-db.json`.
- **Evidencia de verificación:**
  - `npm run typecheck`: código `0`.
  - `npm test`: **6 archivos / 46 tests pasando**, incluyendo validación de persistencia de apariencia sin `.appearance.json` y ausencia de referencias efímeras en `src/lib/db.ts`.
