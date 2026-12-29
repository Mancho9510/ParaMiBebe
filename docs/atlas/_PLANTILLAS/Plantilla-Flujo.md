---
titulo: "Nombre del Flujo"
tipo_nota: flujo
rol: usuario
salud: saludable
friccion: baja
rutas_principales:
  - "/ruta-ejemplo"
actualizado: 2026-12-23
tags:
  - atlas/flujo
---

# Nombre del Flujo

## Resumen
Qué logra el usuario en este recorrido y cuándo termina con éxito.

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Inicio"] --> B["Acción principal"]
    B --> C{"¿Validación OK?"}
    C -->|Sí| D["Resultado esperado"]
    C -->|No| E["Error / recuperación"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ve el usuario | Archivo / Componente | API / Sistema | Datos / Tabla |
| --- | --- | --- | --- | --- |
| 1 | Descripción | `src/...` | `GET /api/...` | `tabla` |

## Riesgos, errores y atascos vinculados
- [[ID-Hallazgo]] — breve explicación.
