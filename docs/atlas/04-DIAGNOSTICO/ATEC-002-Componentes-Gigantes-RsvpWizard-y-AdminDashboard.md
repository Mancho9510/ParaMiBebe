---
id: "ATEC-002"
titulo: "Componentes de UI monolíticos (AdminDashboard, RsvpWizard, AdminInviteesTab)"
tipo: atasco-tecnico
severidad: alta
estado: detectado
origen: auditoria-codigo
flujo_afectado: "[[Flujo-02-Confirmacion-RSVP-y-Regalos]]"
modulo: "[[Modulo-Frontend-Experiencia-Publica]]"
archivos:
  - "src/components/AdminDashboard.tsx"
  - "src/components/RsvpWizard.tsx"
  - "src/components/AdminInviteesTab.tsx"
impacto_usuario: "Dificulta iterar rápido sobre el formulario de RSVP o el panel de papás y favorece estados acoplados o regresiones visuales al hacer ajustes pequeños."
fecha_detectado: 2026-12-23
tags:
  - atlas/hallazgo
  - atlas/atasco-tecnico
---

# ATEC-002 — Componentes de UI monolíticos (`AdminDashboard`, `RsvpWizard`, `AdminInviteesTab`)

> [!warning] Concentración de complejidad en 3 componentes
> Tres archivos de UI concentran ~7,926 líneas en total:
> - `src/components/AdminDashboard.tsx`: **3,261 líneas**
> - `src/components/RsvpWizard.tsx`: **2,888 líneas**
> - `src/components/AdminInviteesTab.tsx`: **1,777 líneas**

## Evidencia en código
- Conteo verificado sobre `src/` con PowerShell (top 4 de todo el repositorio junto con `src/lib/db.ts`).

## Solución propuesta
1. En `RsvpWizard.tsx`, extraer cada paso (`StepDatos`, `StepAsistencia`, `StepRegalo`, `StepDedicatoria`, `StepConfirmacion`) y un hook `useRsvpDraft`.
2. En `AdminDashboard.tsx`, extraer cada pestaña (`guests`, `mural`, `gifts`, `groups`, `settings`) a `src/components/admin/`.
3. Realizar la extracción solo cuando se necesite tocar cada sección (estrategia de refactor oportunista).

## Criterio de verificación
- Ningún componente nuevo debería superar ~400–500 líneas y `npm run typecheck` + `npm test` deben seguir en verde.
