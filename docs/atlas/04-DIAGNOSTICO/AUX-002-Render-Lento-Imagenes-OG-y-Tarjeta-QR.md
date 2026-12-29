---
id: "AUX-002"
titulo: "Renderizado dinámico lento en imágenes OG y tarjeta QR"
tipo: atasco-ux
severidad: media
estado: resuelto
origen: auditoria-codigo
flujo_afectado: "[[Flujo-03-Vaquitas-Grupales-y-Mural]]"
modulo: "[[Modulo-API-y-Seguridad]]"
archivos:
  - "src/lib/invitation-card-renderer.tsx"
  - "src/app/api/og/invitacion/route.tsx"
  - "src/app/api/invitacion/tarjeta/route.tsx"
impacto_usuario: "Al compartir enlaces por WhatsApp o descargar la tarjeta QR, la primera generación sin caché puede tardar 2–3.5s y arriesgar timeouts en scrapers móviles."
fecha_detectado: 2026-12-23
fecha_resuelto: 2026-12-28
tags:
  - atlas/hallazgo
  - atlas/atasco-ux
---

# AUX-002 — Renderizado dinámico lento en imágenes OG y tarjeta QR

> [!warning] Evidencia medida en Vitest
> En la ejecución de `npm test` (2026-12-23), los dos renderizados de imagen fueron con diferencia los más pesados del proyecto:
> - Imagen OpenGraph `1200×630` (`/api/og/invitacion`): **2,404 ms**
> - Tarjeta vertical con QR `1080×1350` (`/api/invitacion/tarjeta`): **3,273 ms**

## Evidencia en código
- `src/lib/invitation-card-renderer.tsx` (1,015 líneas)
- `src/app/api/og/invitacion/route.tsx` (L8–9): `runtime = 'nodejs'`, `dynamic = 'force-dynamic'` (con `Cache-Control: s-maxage=86400`, que ayuda después del primer hit).
- `src/app/api/invitacion/tarjeta/route.tsx` (L8–9): `runtime = 'nodejs'`, `dynamic = 'force-dynamic'`.

## Solución propuesta
1. Cachear assets/fuentes leídos del disco en memoria a nivel de módulo dentro de `invitation-card-renderer.tsx` para evitar lecturas repetidas en cada request.
2. Verificar que `Cache-Control` esté activo también en `/api/invitacion/tarjeta` cuando no sea descarga forzada.
3. Si se desea, pre-generar o calentar los links OG de los grupos principales antes de enviar la invitación masiva.

## Criterio de verificación
- Repetir la prueba de renderizado y reducir la latencia de segunda llamada por debajo de 800 ms.

## Resolución (2026-12-28)
- **Cambios realizados en `src/lib/invitation-card-renderer.tsx`:**
  - Mantenidas las cachés de fuentes, ilustraciones base y sprites del abecedario existentes.
  - Agregada caché LRU acotada para el SVG del código QR (`cachedQrMap`, máx. 64 entradas).
  - Agregada caché LRU acotada para los buffers PNG renderizados (`renderedPngCache`, TTL 10 min, máx. 48 entradas) con deduplicación de renders concurrentes (`inFlightPngRenders`) y cabecera diagnóstica `X-Card-Cache: HIT | MISS`.
  - La clave de caché SHA-256 incluye todos los textos, estilos y `settings.updatedAt`, invalidando automáticamente cualquier imagen al editar el evento desde `/admin`.
  - Exportado `clearRenderedCardCache()` para pruebas.
  - Verificado que tanto `/api/og/invitacion` como `/api/invitacion/tarjeta` mantienen sus cabeceras `Cache-Control` (`s-maxage=86400` y `s-maxage=3600`).
- **Evidencia de verificación:**
  - `npm run typecheck`: código `0`.
  - `npm test`: **6 archivos / 48 tests pasando**.
  - Latencia medida en 2da llamada (objetivo `< 800 ms`):
    - Imagen OG `1200×630`: **14.3 ms** (`X-Card-Cache: HIT`)
    - Tarjeta QR `1080×1350`: **1.9 ms** (`X-Card-Cache: HIT`)
    - Invalidación automática confirmada tras `updateEventSettings({ themeVariant: 'girl' })` (`X-Card-Cache: MISS`).
