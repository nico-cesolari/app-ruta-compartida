<!-- Archivo: mobile/src/modules/README.md -->
# Arquitectura modular del cliente móvil

El cliente móvil es un **monolito modular**: un proceso React Native, un bundle Expo,
una raíz de composición y módulos de negocio con límites explícitos. No se crean
servicios ni despliegues separados por funcionalidad.

## Dirección de dependencias

```text
presentación del módulo ──► aplicación ──► dominio
          │                                   ▲
          └── UI compartida                   │
datos / adaptadores ──────────────────────────┘

src/di/container.ts ── compone los puertos, adaptadores y casos de uso
```

- `domain/`: modelos y puertos sin React Native, Expo, HTTP ni persistencia.
- `application/`: casos de uso y validaciones de negocio; no accede a UI ni a
  implementaciones de datos.
- `data/`: adapta servicios externos y DTOs al contrato del dominio.
- `presentation/`: pantallas y hooks que reciben operaciones mediante servicios
  inyectados; no importa el contenedor ni DTOs del transporte.
- `index.ts`: contrato público del módulo. Los consumidores no deben importar
  carpetas internas de otro módulo.
- `src/di/container.ts`: única raíz que conoce las implementaciones concretas y
  construye el grafo de dependencias.

## Módulos y estado de migración

| Módulo | Responsabilidad | Estado |
|---|---|---|
| `amigos` | vínculos entre personas, solicitudes e invitaciones | módulo vertical con dominio, casos de uso, repositorio HTTP y pantalla inyectada |
| `identidad` | cuenta, sesión y autenticación | vertical principal migrada; contexto global en transición |
| `viajes` | catálogo, búsqueda y publicación de viajes | dominio, consulta y presentación principal migrados |
| `reservas` | solicitudes, pasajeros, decisiones, cancelaciones y puntos de encuentro | módulo vertical con dominio, repositorio HTTP, casos de uso, pantalla, hooks, componentes y servicios inyectados |
| `actividades` | cronología transversal de reservas y envíos | reglas puras, hook y componente de cronología propios |
| `mensajeria` | índice de conversaciones, transporte en tiempo real y eventos de chat | modelos propios, consulta de conversaciones, adaptador HTTP, hook de conexión y protocolo migrados; pantalla en transición |
| `pagos` | métodos de pago | dominio, casos de uso, adaptador y hook migrados |
| `perfil` | cambios del perfil | contrato y caso de uso migrados |
| `eventos` | catálogo, detalle y creación de eventos | módulo vertical con dominio, casos de uso, adaptador y pantalla inyectada |
| `paquetes` | solicitudes de envío, señas y gestión de paquetes recibidos | dominio, repositorio HTTP, consultas de recibidos, hook y tarjeta de presentación propios |
| `localidades` | localidades recientes y persistencia local | modelo, puerto, casos de uso, adaptador de almacenamiento y hook inyectado |
| `soporte` | centro de ayuda y registro de reclamos | módulo vertical con dominio, casos de uso, adaptadores HTTP y hook de presentación inyectado |

## Reglas para nuevas funcionalidades

1. Crear el contrato de dominio antes de conectar una API.
2. Implementar la operación en `application/` y el adaptador en `data/`.
3. Inyectar el caso de uso desde `container.ts`; nunca importar el contenedor dentro
   del módulo.
4. Exponer el contrato por `index.ts`; no acceder a las carpetas internas de otro módulo.
5. Mantener las pantallas antiguas como fachadas delgadas mientras se migra, sin duplicar
   reglas de negocio ni transporte.

## Verificación

Desde `mobile/`:

```bash
npm run architecture:check
npm run typecheck
npm run lint
npm test
```

La migración es progresiva: las fachadas antiguas son deuda explícita y se retiran cuando
todos sus consumidores usan la API pública del módulo correspondiente.
