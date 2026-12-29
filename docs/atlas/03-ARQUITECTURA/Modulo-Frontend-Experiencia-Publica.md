---
titulo: "Módulo Frontend — Experiencia Pública"
tipo_nota: modulo
capa: frontend
riesgo: medio
estado: activo
archivos_clave:
  - "src/components/BabyShowerExperience.tsx"
  - "src/components/RsvpWizard.tsx"
  - "src/components/rsvp/useRsvpWizardState.ts"
  - "src/components/rsvp/useRsvpDraft.ts"
  - "src/components/SandPaintedGiftCard.tsx"
  - "src/components/GroupPoolSection.tsx"
  - "src/components/CloudWishesMural.tsx"
  - "src/lib/mural-pdf.ts"
lineas_aprox: 6200
actualizado: 2026-12-28
tags:
  - atlas/modulo
---

# Módulo Frontend — Experiencia Pública

## Responsabilidad
Renderiza la invitación animada (modo día/noche, variantes `boy`/`girl`, música de cuna), el asistente de confirmación y canastilla multi-regalo, las vaquitas grupales, el mural de deseos con descarga PDF y la integración de calendario `.ics`.

## Archivos clave
- `src/components/RsvpWizard.tsx` (**376 líneas**) + `src/components/rsvp/` (`useRsvpDraft.ts`, `useRsvpWizardState.ts`, `RsvpWizardContext.tsx`, `RsvpAlertsAndGroupStatus.tsx`, `StepDatos.tsx`, `StepAsistencia.tsx`, `StepRegalo.tsx`, `StepRegaloIndividualYOtros.tsx`, `StepDedicatoria.tsx`, `StepConfirmacion.tsx`).
- `src/components/SandPaintedGiftCard.tsx` — **635 líneas**: tarjetas visuales de regalo con progreso.
- `src/components/BabyShowerExperience.tsx` — **309 líneas**: orquestador de fases (`intro`, `form`, `mural`), transiciones y tema.
- `src/lib/mural-pdf.ts` — **281 líneas**: generación PDF apaisado con `jsPDF` en navegador.
- `src/components/StorybookIntro.tsx`, `LullabyPlayer.tsx`, `CloudWishesMural.tsx`, `GroupPoolSection.tsx`, `CalendarEventCard.tsx`, `CloudTransition.tsx`.

## Hallazgos asociados (todos resueltos)
- [[ATEC-002-Componentes-Gigantes-RsvpWizard-y-AdminDashboard]] *(resuelto)*
- [[AUX-001-ErrorBoundary-Sin-Telemetria-Ni-Ayuda-WhatsApp]] *(resuelto)*
