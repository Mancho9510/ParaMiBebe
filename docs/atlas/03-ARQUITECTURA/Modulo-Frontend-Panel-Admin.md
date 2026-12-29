---
titulo: "Módulo Frontend — Panel Admin"
tipo_nota: modulo
capa: frontend
riesgo: alto
estado: activo
archivos_clave:
  - "src/app/admin/page.tsx"
  - "src/components/AdminDashboard.tsx"
  - "src/components/AdminInviteesTab.tsx"
  - "src/components/GroupInviteePicker.tsx"
  - "src/lib/message-dispatcher.ts"
lineas_aprox: 5200
actualizado: 2026-12-23
tags:
  - atlas/modulo
---

# Módulo Frontend — Panel Admin

## Responsabilidad
Proporciona la interfaz privada de administración de los papás en `/admin` con 6 pestañas: invitados confirmados, lista preliminar/envíos WhatsApp, mural de deseos, regalos, grupos/privacidad y configuración de tema y evento.

## Archivos clave
- `src/components/AdminDashboard.tsx` — **3,261 líneas**: login, estado global del panel, CRUD de regalos/grupos/RSVPs/settings y métricas.
- `src/components/AdminInviteesTab.tsx` — **1,777 líneas**: gestión de lista preliminar, importación masiva, deduplicación y despacho de mensajes WhatsApp.
- `src/app/admin/page.tsx` — **27 líneas**: SSR autenticado con `isAdminAuthenticated()`.
- `src/lib/message-dispatcher.ts`: armado de mensajes personalizados y recordatorios.

## Hallazgos asociados
- [[ATEC-002-Componentes-Gigantes-RsvpWizard-y-AdminDashboard]]
- [[ERR-002-Appearance-Override-Efimero-En-Vercel]]
