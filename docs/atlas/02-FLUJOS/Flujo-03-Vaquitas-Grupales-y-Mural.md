---
titulo: "Flujo 03 — Vaquitas Grupales, Mural de Deseos y Tarjeta QR"
tipo_nota: flujo
rol: invitado
salud: saludable
friccion: baja
rutas_principales:
  - "/api/public/group-pools"
  - "/api/invitacion/tarjeta"
actualizado: 2026-12-28
tags:
  - atlas/flujo
---

# Flujo 03 — Vaquitas Grupales, Mural de Deseos y Tarjeta QR

## Resumen
Permite que integrantes de un mismo grupo con visibilidad habilitada coordinen aportes colectivos ("vaquitas grupales"), lean y descarguen el mural de deseos en PDF apaisado (`mural-pdf.ts`) y generen/descarguen una tarjeta vertical de invitación (1080×1350) con código QR.

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Invitado dentro del grupo"] --> B["GroupPoolSection"]
    B --> C["POST /api/public/group-pools (rate limit 20/min)"]
    C --> D["executeGroupPoolAction()"]
    D --> E["group_pools + group_pool_pledges"]
    A --> F["CloudWishesMural"]
    F --> G["downloadCloudMuralPdf() (jsPDF en cliente)"]
    A --> H["Descarga tarjeta QR"]
    H --> I["GET /api/invitacion/tarjeta?grupo=slug"]
    I --> J["renderFullInvitationCard() (1080x1350 PNG)"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ve el usuario | Archivo / Componente | API / Sistema | Datos / Tabla |
| --- | --- | --- | --- | --- |
| 1 | Crear o sumarse a vaquita grupal | `src/components/GroupPoolSection.tsx` | `POST /api/public/group-pools` | `group_pools`, `group_pool_pledges` |
| 2 | Ver mural de deseos públicos | `src/components/CloudWishesMural.tsx` | Datos de `getBootstrapData()` | `rsvps` (solo alias/mensaje público) |
| 3 | Exportar mural a PDF recuerdo | `src/lib/mural-pdf.ts` | jsPDF en navegador (`loadImageDataUrl`) | Assets en `/public/illustrations/` |
| 4 | Descargar tarjeta vertical QR | `src/app/api/invitacion/tarjeta/route.tsx` | `renderFullInvitationCard()` | `event_settings`, `invitation_groups` |

## Riesgos y hallazgos vinculados
- [[AUX-002-Render-Lento-Imagenes-OG-y-Tarjeta-QR]] — ✅ Resuelto (2026-12-28): caché LRU de PNG y QR SVG en memoria (`1.9 ms` en 2da llamada) + `Cache-Control`.
- [[ERR-001-Idempotencia-y-RateLimit-En-Memoria-Serverless]] — ✅ Resuelto (2026-12-28): `group-pools` usa `checkRateLimitDistributed` respaldado en Supabase (migración `010` aplicada).
