<!-- Archivo: docs/arquitectura/diseno-de-sistemas.md -->

# Diseño de Sistemas de Información — Ruta Compartida

## 1. Arquitectura y límites entre capas

### Clean Architecture (Arquitectura Limpia)
Organiza el código por políticas y responsabilidades, no solo por tipo de archivo. En Ruta Compartida, el dominio contiene entidades, tipos y contratos; datos conoce HTTP y persistencia; presentación conoce React Native; la raíz de composición conecta las implementaciones. La regla de dependencia es hacia adentro: el dominio no importa componentes, SDK ni clientes HTTP.

**Aplicación:** `mobile/src/domain/`, `mobile/src/data/`, `mobile/src/presentation/` y `mobile/src/di/container.ts`.

### Arquitectura Hexagonal (Ports and Adapters)
Un puerto es un contrato que expresa lo que necesita el dominio; un adaptador es una implementación concreta de ese contrato. Por ejemplo, `RideRepository` es un puerto y `RideRepositoryImpl` adapta la API al contrato. Así se pueden usar dobles de prueba o reemplazar la fuente de datos sin cambiar el caso de uso.

**Aplicación:** `mobile/src/domain/repositories/RideRepository.ts` y `mobile/src/data/repositories/RideRepositoryImpl.ts`.

### Dependency Inversion Principle (DIP)
Los módulos de alto nivel no deben depender de detalles de bajo nivel; ambos dependen de abstracciones. El dominio declara `FiltrosViaje` y el contrato de repositorio. La capa de datos implementa ese contrato. Esto evita que el dominio importe tipos desde `ViajesApi`.

## 2. Patrones de diseño

### Strategy (Comportamiento)
Encapsula algoritmos intercambiables detrás de un contrato común. Las estrategias de ordenamiento reciben viajes y devuelven una copia ordenada por salida, precio o valoración. La interfaz elige un criterio sin conocer el algoritmo.

**Aplicación:** `mobile/src/domain/services/strategies/OrdenamientoViajes.ts`.  
**Problema que resuelve:** evita una cadena de condicionales de ordenamiento en cada pantalla y permite añadir criterios con cambios localizados.  
**Principios relacionados:** OCP (abierto/cerrado) y SRP (responsabilidad única).

### State y Reducer (Comportamiento)
State modela el comportamiento según el estado actual; Reducer es una función pura que recibe estado y acción y devuelve el nuevo estado. En la carga de viajes, `cargando`, `listo` y `error` son estados excluyentes, no booleanos independientes que puedan formar combinaciones contradictorias.

**Aplicación:** `mobile/src/presentation/state/EstadoCargaViajes.ts` y `mobile/src/presentation/hooks/useRides.ts`.  
**Problema que resuelve:** centraliza transiciones deterministas y hace posible probarlas sin renderizar React.  
**Nota:** este flujo modela la carga de viajes; no implica que todo el ciclo de vida de una reserva ya esté modelado como State.

### Repository
Oculta cómo se obtienen o guardan los datos y ofrece una interfaz orientada al dominio. No significa crear una clase por cada consulta: el contrato debe mantenerse cohesivo y tener el tamaño que requieren sus consumidores.

### Mapper / Data Mapper
Convierte representaciones externas (DTO de API) en entidades internas. `RideMapper` concentra la normalización de fechas, asientos, pagos y eventos para que el resto de la aplicación no dependa de detalles de serialización.

### Adapter y Anti-Corruption Layer
Adapter hace compatibles dos interfaces distintas. Cuando el mapper traduce el formato de la API al modelo `Ride`, también funciona como una pequeña capa anticorrupción: evita que nombres, formatos o valores externos se filtren por toda la aplicación.

### Composition Root (Raíz de composición)
Es el punto donde se crean y conectan dependencias concretas. En el proyecto, `mobile/src/di/container.ts` cumple esa función. La presentación solicita casos de uso configurados; no crea clientes HTTP ni repositorios concretos por su cuenta.

### Component Composition (Composición de componentes)
Construye una interfaz compleja combinando piezas pequeñas con responsabilidades delimitadas. Extraer el renderizado de subpantallas a `SubpantallaActiva.tsx` reduce la carga del navegador principal y permite probar la selección de pantalla de forma más localizada.

## 3. Principios SOLID aplicados

- **S — Single Responsibility Principle:** cada módulo debe tener una razón principal para cambiar. Un mapper transforma datos; un caso de uso expresa una intención; un componente presenta una parte de la interfaz.
- **O — Open/Closed Principle:** extender comportamientos mediante contratos y nuevas implementaciones, evitando modificar múltiples consumidores. Strategy es un ejemplo en el ordenamiento.
- **L — Liskov Substitution Principle:** cualquier implementación del repositorio debe respetar el contrato y las expectativas observables del dominio; no basta con que TypeScript acepte la firma.
- **I — Interface Segregation Principle:** contratos pequeños, centrados en las operaciones que necesita cada consumidor.
- **D — Dependency Inversion Principle:** las capas internas dependen de contratos del dominio, no de SDK o transporte HTTP.

SOLID no requiere una interfaz o clase para cada función. Una abstracción se justifica cuando desacopla una variación real, permite pruebas o protege una regla importante.

## 4. Diseño de interfaz y experiencia de usuario

- **Design System:** tokens compartidos de color, espaciado, tipografía y radios evitan estilos divergentes entre pantallas.
- **Jerarquía visual:** ruta y horario identifican el viaje; conductor y valoración aportan confianza; precio y disponibilidad apoyan la decisión.
- **Estados de interfaz:** carga, contenido, vacío, error y actualización deben distinguirse semántica y visualmente.
- **Feedback y prevención de errores:** confirmar importes y asientos antes de enviar, deshabilitar envíos duplicados y explicar qué acción permite recuperarse.
- **Accesibilidad:** contraste suficiente, objetivos táctiles cómodos, etiquetas accesibles y respeto por la preferencia de movimiento reducido.
- **Consistencia:** los mensajes deben reflejar el estado real del backend; no presentar un indicador de desconexión si no existe evidencia de pérdida de conectividad.

## 5. Convención de comentarios por archivo

Los archivos de código fuente deben comenzar con un encabezado que indique:
1. **Ruta:** ruta relativa desde la raíz del repositorio.
2. **Responsabilidad:** qué hace el módulo y qué queda fuera de su alcance.
3. **Diseño de sistemas:** arquitectura o patrón concreto y cómo se usa en ese archivo.
4. **SOLID:** principio relevante y el motivo específico de su aplicación.

Los comentarios internos se reservan para explicar decisiones, invariantes, algoritmos no obvios y restricciones de plataforma. No deben narrar literalmente cada línea ni duplicar nombres autoexplicativos. Los archivos generados, binarios y archivos de bloqueo no se comentan; JSON estricto tampoco admite comentarios válidos. Para esos artefactos, la explicación debe vivir en documentación cercana.

## 6. Glosario breve para explicar el diseño

- **DTO:** objeto de transferencia de datos que representa el formato recibido o enviado por una API.
- **Entidad:** objeto del dominio con identidad y significado para el negocio.
- **Caso de uso:** operación de aplicación que coordina una intención concreta del usuario o del sistema.
- **Puerto:** contrato que expresa una necesidad de una capa interna.
- **Adaptador:** implementación que conecta un puerto con una tecnología o formato externo.
- **Invariante:** condición que debe mantenerse verdadera para proteger la consistencia del sistema.
- **Acoplamiento:** grado en que un módulo depende de detalles de otro.
- **Cohesión:** qué tan relacionadas están las responsabilidades de un módulo.
- **Transición de estado:** cambio permitido de un estado a otro ante una acción o evento.
- **Regresión:** fallo de un comportamiento que funcionaba antes de un cambio.
- **Refactorización:** cambio de estructura interna sin alterar el comportamiento observable esperado.

## 7. Criterio de validación

Cada lote de refactorización debe preservar contratos HTTP, navegación, autenticación, reservas, disponibilidad de asientos y comportamiento visual esencial. Después de cada lote: ejecutar TypeScript, ESLint y pruebas; luego comprobar los flujos en Ruta Compartida Development Client. Si una prueba falla, se corrige antes de seguir acumulando cambios.
