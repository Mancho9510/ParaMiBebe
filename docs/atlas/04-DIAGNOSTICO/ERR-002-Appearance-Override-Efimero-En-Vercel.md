---
id: "ERR-002"
titulo: "Appearance override persistido en archivo temporal efímero en Vercel"
tipo: error
severidad: media
estado: detectado
origen: auditoria-codigo
flujo_afectado: "[[Flujo-04-Gestion-Panel-Admin]]"
modulo: "[[Modulo-Datos-y-Supabase]]"
archivos:
  - "src/lib/db.ts"
impacto_usuario: "Cambios de tema (niño/niña), estilo de globos, tipografía o nota de gratitud pueden verse distintos entre usuarios o perderse si se guardaron en el respaldo de os.tmpdir() o memoria."
fecha_detectado: 2026-12-23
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
