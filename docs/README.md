<!-- Archivo: docs/README.md -->
# Documentación de Ruta Compartida

Índice de la documentación funcional, técnica y operativa del repositorio. Los documentos se mantienen junto al código y describen el comportamiento que puede verificarse en la implementación.

## Estructura

```text
docs/
├── arquitectura/   límites, patrones y diseño del sistema
├── backend/        guías técnicas de la API y sus integraciones
├── calidad/        auditorías y plan de evolución
├── mobile/         autenticación y capacidades nativas del cliente
├── operaciones/    ejecución, seguridad, GPS y seguimiento
└── producto/       especificación funcional y técnica
```

## Producto

- [Especificación funcional y técnica](producto/especificacion-funcional-y-tecnica.md): actores, requisitos, casos de uso, reglas de negocio, modelo de dominio, integraciones y estrategia de pruebas.

## Diseño de experiencia

- [Design System de Ruta Compartida](design-system.md): paleta semántica, escalas, accesibilidad y componentes base para web y móvil.

## Arquitectura

- [Arquitectura general del repositorio](../ARCHITECTURE.md): vista del monolito modular, dependencias, persistencia y procesos.
- [Arquitectura frontend/backend](arquitectura/separacion-frontend-backend.md): límites y propiedad de responsabilidades entre clientes y servidor.
- [Arquitectura y patrones](arquitectura/arquitectura-y-patrones.md): módulos, capas, patrones y decisiones técnicas.
- [Arquitectura móvil](arquitectura/arquitectura-movil.md): organización del cliente Expo y sus dependencias.
- [Diseño de sistemas](arquitectura/diseno-de-sistemas.md): fundamentos y criterios de diseño aplicados.

## Backend

- [Guía técnica del módulo Soporte](../backend/modulos/soporte/README.md): contratos de tickets, permisos, estados, historial y auditoría.
- [Arquitectura modular](backend/arquitectura-modular.md)
- [Estructura del backend](backend/estructura-del-backend.md)
- [Panel de soporte](backend/panel-de-soporte.md)
- [PostgreSQL y Supabase](backend/postgresql-supabase.md)
- [Adjuntos privados del chat](backend/adjuntos-privados-del-chat.md)
- [Cifrado de correos](backend/cifrado-de-correos.md)
- [Seguridad de autenticación](backend/seguridad-de-autenticacion.md)
- [Datos de demostración](backend/datos-de-demostracion.md)

## Aplicación móvil

- [Autenticación Google en Android e iOS](mobile/autenticacion-google-android-ios.md)
- [Notificaciones push](mobile/notificaciones-push.md)

## Operaciones

- [Migración a un repositorio nuevo](operaciones/migrar-a-repositorio-nuevo.md): export limpio de `main`, auditoría de secretos y preparación del repositorio de equipo.

- [Preparar y ejecutar el entorno de pruebas](operaciones/ejecutar-y-probar.md)
- [Mapas, seguimiento GPS y datos de prueba](operaciones/mapas-y-datos-de-prueba.md)
- [Seguimiento de viajes](operaciones/seguimiento-de-viajes.md)
- [Seguridad operativa](operaciones/seguridad-operativa.md)

## Calidad

- [Auditoría técnica y plan de evolución](calidad/auditoria-tecnica-y-plan-de-evolucion.md): evidencia, deuda técnica y próximos pasos.

## Criterios de mantenimiento

Actualizar la documentación en el mismo cambio que modifique contratos, permisos, estados, datos, integraciones o recorridos. Diferenciar lo implementado, lo acordado, lo propuesto y lo pendiente. No documentar hipótesis como comportamiento confirmado ni marcar pruebas como aprobadas si no se ejecutaron.
