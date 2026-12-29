---
id: "ATEC-002"
titulo: "Componentes de UI monolíticos (AdminDashboard, RsvpWizard, AdminInviteesTab)"
tipo: atasco-tecnico
severidad: alta
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-02-Confirmacion-RSVP-y-Regalos]]"
modulo: "[[Modulo-Frontend-Experiencia-Publica]]"
archivos:
  - "src/components/AdminDashboard.tsx"
  - "src/components/RsvpWizard.tsx"
  - "src/components/AdminInviteesTab.tsx"
  - "src/components/admin/"
  - "src/components/admin/invitees/"
  - "src/components/rsvp/"
impacto_usuario: "Dificulta iterar rápido sobre el formulario de RSVP o el panel de papás y favorece estados acoplados o regresiones visuales al hacer ajustes pequeños."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-28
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

## Resolución (2026-12-28)
Los tres monolitos de UI fueron modularizados de forma verbatim manteniendo Context tipado con `ReturnType<typeof use...State>`, sin cambiar comportamiento ni contratos públicos. **Todos los componentes `.tsx` nuevos quedaron en ≤ 499 líneas.**

| Componente raíz | Antes | Después (orquestador) | Módulos creados |
| --- | ---: | ---: | --- |
| `src/components/AdminInviteesTab.tsx` | 1,902 líneas | **86 líneas** | `src/components/admin/invitees/` (5 vistas: 126–334 líneas + `constants.ts` 90, `AdminInviteesContext.tsx` 14, `useAdminInviteesState.ts` 815) |
| `src/components/AdminDashboard.tsx` | 4,023 líneas | **263 líneas** | `src/components/admin/` (9 vistas: 80–499 líneas + `constants.ts` 40, `AdminDashboardContext.tsx` 14, `useAdminDashboardState.ts` 1,318) |
| `src/components/RsvpWizard.tsx` | 3,964 líneas | **376 líneas** | `src/components/rsvp/` (7 vistas: 173–435 líneas + `constants.ts` 41, `useRsvpDraft.ts` 77, `RsvpWizardContext.tsx` 14, `useRsvpWizardState.ts` 1,551) |

- **Vistas de `admin/invitees/`:** `InviteesSummaryAndDuplicates.tsx` (126), `InviteesTestDispatchBox.tsx` (182), `InviteesListRows.tsx` (294), `InviteesQuickAddAndBulk.tsx` (306), `InviteesFilterBarAndBatch.tsx` (334).
- **Vistas de `admin/`:** `AdminLoginView.tsx` (80), `AdminMuralTab.tsx` (124), `AdminGiftsTab.tsx` (293), `AdminSuperGroupsSection.tsx` (343), `AdminGroupsListAndPoolsSection.tsx` (385), `AdminGroupFormSection.tsx` (407), `AdminGuestsRsvpList.tsx` (419), `AdminSettingsTab.tsx` (444), `AdminGuestsTab.tsx` (499).
- **Vistas de `rsvp/`:** `StepDedicatoria.tsx` (173), `StepDatos.tsx` (264), `StepConfirmacion.tsx` (314), `StepRegaloIndividualYOtros.tsx` (391), `StepAsistencia.tsx` (420), `RsvpAlertsAndGroupStatus.tsx` (422), `StepRegalo.tsx` (435).
- **Evidencia de verificación:**
  - `npm run typecheck`: código `0`.
  - `npm test`: **6 archivos / 49 tests pasando** (OG 2da llamada: 2.4 ms, Tarjeta QR 2da llamada: 1.9 ms).
  - `npm run build` (Next.js 15.5.29): compilación de producción exitosa (`15/15` páginas, código `0`).
