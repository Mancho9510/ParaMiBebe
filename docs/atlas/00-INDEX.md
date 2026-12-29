---
titulo: "Atlas — Para Mi Bebé (Baby Shower)"
proyecto_id: paramibebe
tipo_proyecto: web-next
actualizado: 2026-12-23
tags:
  - atlas/index
---

# Atlas — Para Mi Bebé (`baby-shower-gabriel-eduardo`)

> [!info] Radiografía rápida del proyecto (auditada en código)
> - **Stack:** Next.js 15.5, React 19, TypeScript, Tailwind CSS v4, Supabase (PostgreSQL + RLS), Zod, Framer Motion, jsPDF, QRCode, Vitest.
> - **Tamaño real:** 75 archivos en `src/`, 22 API Route Handlers, 8 migraciones SQL (`001`–`008`), 5 suites / **39 tests pasando (Vitest)**.
> - **Estado de producción:** En producción. Sin proveedor externo de errores (Sentry/alertas) conectado todavía.

## Navegación principal
- 🎨 [[01-MAPA-SISTEMA.canvas|Mapa Visual del Sistema (Canvas)]]
- 📊 [[06-BASES/Tablero-Atascos-y-Errores.base|Tablero de Errores y Atascos (Kanban + Tablas)]]
- 🔀 [[06-BASES/Mapa-Flujos-Usuario.base|Mapa de Flujos del Usuario]]
- ⚙️ [[06-BASES/Inventario-Modulos.base|Inventario de Módulos]]
- 📡 [[05-PRODUCCION/00-Observabilidad-y-Telemetria|Observabilidad y Producción]]

## Flujos documentados
1. [[Flujo-01-Invitacion-y-Bienvenida|Invitación y Bienvenida]]
2. [[Flujo-02-Confirmacion-RSVP-y-Regalos|Confirmación RSVP y Canastilla Multi-Regalo]]
3. [[Flujo-03-Vaquitas-Grupales-y-Mural|Vaquitas Grupales, Mural de Deseos y Tarjeta QR]]
4. [[Flujo-04-Gestion-Panel-Admin|Gestión en Panel de Papás (/admin)]]

## Alertas y atascos abiertos

![[06-BASES/Tablero-Atascos-y-Errores.base#Abiertos por Severidad]]

## Flujos del usuario

![[06-BASES/Mapa-Flujos-Usuario.base#Flujos del Usuario]]

## Módulos de arquitectura

![[06-BASES/Inventario-Modulos.base#Módulos]]
