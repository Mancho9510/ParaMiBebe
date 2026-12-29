---
titulo: "Flujo 01 — Invitación y Bienvenida"
tipo_nota: flujo
rol: invitado
salud: saludable
friccion: baja
rutas_principales:
  - "/"
  - "/invitacion/[slug]"
  - "/i/[slug]"
actualizado: 2026-12-28
tags:
  - atlas/flujo
---

# Flujo 01 — Invitación y Bienvenida

## Resumen
El invitado recibe un enlace general o personalizado por grupo familiar (vía WhatsApp o tarjeta QR), previsualiza una imagen OpenGraph dinámica, experimenta la portada animada tipo cuento de acuarela (`StorybookIntro`) y decide si ir al formulario de confirmación (`RsvpWizard`) o al mural de deseos (`CloudWishesMural`).

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Invitado abre /, /?grupo=slug o /i/slug"] --> B["/i/slug redirige a /invitacion/slug"]
    B --> C["SSR generateMetadata + getBootstrapData(slug)"]
    C --> D["Meta OG renderiza /api/og/invitacion"]
    C --> E["BabyShowerExperience (intro)"]
    E --> F["StorybookIntro + LullabyPlayer + Tema boy/girl"]
    F --> G{"Acción del invitado"}
    G -->|"Confirmar"| H["CloudTransition -> RsvpWizard (Flujo 02)"]
    G -->|"Ver deseos"| I["CloudTransition -> CloudWishesMural (Flujo 03)"]
    E -->|"Refrescar"| J["GET /api/public/bootstrap"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ve el usuario | Archivo / Componente | API / Sistema | Datos / Tabla |
| --- | --- | --- | --- | --- |
| 1 | Redirección enlace corto | `src/app/i/[slug]/page.tsx` | Next.js `redirect()` | — |
| 2 | Preview en WhatsApp (OG 1200×630) | `src/app/invitacion/[slug]/page.tsx` | `GET /api/og/invitacion` | `event_settings`, `invitation_groups` |
| 3 | Carga inicial sanitizada (sin PII) | `src/app/page.tsx` | `getBootstrapData()` | `event_settings`, `invitation_groups`, `gifts` |
| 4 | Portada interactiva y música | `src/components/BabyShowerExperience.tsx` | `localStorage` (`baby_shower_intro_seen_v1`) | Estado local UI |
| 5 | Refresco de cupos/regalos en vivo | `BabyShowerExperience.tsx` | `GET /api/public/bootstrap` | Vía `service_role` sanitizado |

## Riesgos y hallazgos vinculados
- [[AUX-002-Render-Lento-Imagenes-OG-y-Tarjeta-QR]] — ✅ Resuelto (2026-12-28): caché LRU de PNG/QR y deduplicación en vuelo (`2.4 ms` OG en 2da llamada).
- [[ERR-002-Appearance-Override-Efimero-En-Vercel]] — ✅ Resuelto (2026-12-28): eliminado override en `os.tmpdir()`/RAM; `event_settings` en Supabase es única fuente de verdad.
- [[AUX-001-ErrorBoundary-Sin-Telemetria-Ni-Ayuda-WhatsApp]] — ✅ Resuelto (2026-12-28): `src/app/error.tsx` reporta `stack`/`digest` y ofrece botón directo **"Avisar por WhatsApp"**.
