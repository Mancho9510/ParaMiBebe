---
titulo: "Módulo Frontend — Panel Admin"
tipo_nota: modulo
capa: frontend
riesgo: medio
estado: activo
archivos_clave:
  - "src/app/admin/page.tsx"
  - "src/components/AdminDashboard.tsx"
  - "src/components/admin/"
  - "src/components/AdminInviteesTab.tsx"
  - "src/components/admin/invitees/"
  - "src/components/GroupInviteePicker.tsx"
  - "src/lib/message-dispatcher.ts"
lineas_aprox: 6200
actualizado: 2026-12-28
tags:
  - atlas/modulo
---

# Módulo Frontend — Panel Admin

## Responsabilidad
Proporciona la interfaz privada de administración de los papás en `/admin` con 6 pestañas: invitados confirmados, lista preliminar/envíos WhatsApp, mural de deseos, regalos, grupos/privacidad y configuración de tema y evento.

## Archivos clave
- `src/components/AdminDashboard.tsx` (**263 líneas**) + `src/components/admin/` (`useAdminDashboardState.ts`, `AdminDashboardContext.tsx`, `AdminLoginView.tsx`, `AdminGuestsTab.tsx`, `AdminGuestsRsvpList.tsx`, `AdminMuralTab.tsx`, `AdminGiftsTab.tsx`, `AdminSuperGroupsSection.tsx`, `AdminGroupFormSection.tsx`, `AdminGroupsListAndPoolsSection.tsx`, `AdminSettingsTab.tsx`).
- `src/components/AdminInviteesTab.tsx` (**86 líneas**) + `src/components/admin/invitees/` (`useAdminInviteesState.ts`, `AdminInviteesContext.tsx`, `InviteesSummaryAndDuplicates.tsx`, `InviteesQuickAddAndBulk.tsx`, `InviteesTestDispatchBox.tsx`, `InviteesFilterBarAndBatch.tsx`, `InviteesListRows.tsx`).
- `src/app/admin/page.tsx` — **27 líneas**: SSR autenticado con `isAdminAuthenticated()`.
- `src/lib/message-dispatcher.ts`: armado de mensajes personalizados y recordatorios.

## Hallazgos asociados (todos resueltos)
- [[ATEC-002-Componentes-Gigantes-RsvpWizard-y-AdminDashboard]] *(resuelto)*
- [[ERR-002-Appearance-Override-Efimero-En-Vercel]] *(resuelto)*
