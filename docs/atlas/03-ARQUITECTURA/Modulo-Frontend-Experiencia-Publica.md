---
titulo: "Módulo Frontend — Experiencia Pública"
tipo_nota: modulo
capa: frontend
riesgo: alto
estado: activo
archivos_clave:
  - "src/components/BabyShowerExperience.tsx"
  - "src/components/RsvpWizard.tsx"
  - "src/components/SandPaintedGiftCard.tsx"
  - "src/components/GroupPoolSection.tsx"
  - "src/components/CloudWishesMural.tsx"
  - "src/lib/mural-pdf.ts"
lineas_aprox: 5200
actualizado: 2026-12-23
tags:
  - atlas/modulo
---

# Módulo Frontend — Experiencia Pública

## Responsabilidad
Renderiza la invitación animada (modo día/noche, variantes `boy`/`girl`, música de cuna), el asistente de confirmación y canastilla multi-regalo, las vaquitas grupales, el mural de deseos con descarga PDF y la integración de calendario `.ics`.

## Archivos clave
- `src/components/RsvpWizard.tsx` — **2,888 líneas**: wizard de 4 pasos, borrador en `sessionStorage`, deduplicación cliente y carrito multi-regalo.
- `src/components/SandPaintedGiftCard.tsx` — **635 líneas**: tarjetas visuales de regalo con progreso.
- `src/components/BabyShowerExperience.tsx` — **309 líneas**: orquestador de fases (`intro`, `form`, `mural`), transiciones y tema.
- `src/lib/mural-pdf.ts` — **281 líneas**: generación PDF apaisado con `jsPDF` en navegador.
- `src/components/StorybookIntro.tsx`, `LullabyPlayer.tsx`, `CloudWishesMural.tsx`, `GroupPoolSection.tsx`, `CalendarEventCard.tsx`, `CloudTransition.tsx`.

## Hallazgos asociados
- [[ATEC-002-Componentes-Gigantes-RsvpWizard-y-AdminDashboard]]
- [[AUX-001-ErrorBoundary-Sin-Telemetria-Ni-Ayuda-WhatsApp]]
