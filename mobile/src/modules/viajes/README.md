<!-- Archivo: mobile/src/modules/viajes/README.md -->
# Módulo Viajes

Este módulo es el primer corte vertical del monolito móvil. Es dueño del modelo de viaje,
sus filtros, el caso de uso de consulta, el adaptador de lectura y la presentación de
resultados.

## Dirección de dependencias

```text
presentation ──► application ──► domain
      │              ▲
      └── shared UI  │
data ────────────────┘
      │
      └── adaptador de ViajesApi (infraestructura compartida)
```

- `domain/`: entidades, value objects y puertos puros. No conoce React Native, Expo,
  transporte HTTP ni persistencia.
- `application/`: casos de uso y transiciones de estado sin componentes ni SDK.
- `data/`: implementa los puertos y traduce DTO externos al modelo del módulo.
- `presentation/`: hook y tarjeta específicos de Viajes; reutiliza controles visuales
  compartidos desde `presentation/components`.
- `index.ts`: única API pública del módulo. No importar sus carpetas internas desde
  otros módulos.

La raíz de composición `src/di/container.ts` conecta el caso de uso y el adaptador.
La interfaz recibe el puerto de carga mediante `ServiciosCargaViajes`; el módulo no
importa el contenedor global y evita un ciclo de dependencias.

El resto de capacidades se migrará por módulos verticales, sin dividir el proceso
ni el despliegue en microservicios. Mientras se migra, las rutas antiguas permanecen
como fachadas de compatibilidad para no romper consumidores existentes.
