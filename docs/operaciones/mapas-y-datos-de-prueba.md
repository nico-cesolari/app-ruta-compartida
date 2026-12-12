<!-- Archivo: docs/operaciones/mapas-y-datos-de-prueba.md -->
# Mapas, seguimiento GPS y datos de prueba en Expo Go

Esta guía usa exclusivamente Expo Go y Docker. No requiere Xcode, CocoaPods, Android Studio ni builds nativos.

## 1. Iniciar con datos de prueba
Desde la raíz del repositorio:

```bash
./preparar_entorno.sh
./iniciar_todo.sh --seed
```

El script carga ejemplos en la SQLite persistente de Docker y verifica que la API móvil devuelva los viajes demo antes de iniciar Metro. Las cuentas y contraseñas están en docs/backend/datos-de-demostracion.md y en la salida del script. No cargues los datos demo contra producción.

Para cargar los ejemplos sin iniciar Expo Go:
```bash
./iniciar_todo.sh --seed-only
```

## 2. Mapas en Expo Go
La app utiliza react-native-maps, incluido en el cliente Expo Go compatible con el SDK del proyecto. En iOS el proveedor predeterminado puede mostrar Apple Maps; en Android, la disponibilidad depende del proveedor incluido en Expo Go y de la configuración de red.

La vista esquemática de viajes sigue disponible como alternativa visual. Si el mapa nativo no carga, revisá la conexión, que Expo Go esté actualizado y los logs de Metro. No intentes solucionarlo con una compilación de Xcode.

## 3. Ruta vial real y orientación del vehículo

El backend utiliza **Google Routes API** (`computeRoutes`) para recibir la geometría vial codificada (*polyline*), la distancia y la duración del recorrido. En Google Cloud habilitá Routes API, vinculá un proyecto con facturación activa y creá una clave restringida a esa API.

En el archivo `.env` de la raíz del proyecto (el que consume Docker Compose), agregá:

```dotenv
GOOGLE_ROUTES_API_KEY=tu_clave_restringida_de_routes
```

La clave se usa exclusivamente en el backend. No la agregues a `mobile/.env`, al bundle móvil ni al repositorio. La variable `GOOGLE_DIRECTIONS_API_KEY` sigue aceptándose como alias de configuración durante la transición, pero el proveedor actual llama a Routes API: la clave usada debe tener Routes API habilitada.

Después de cambiarla, recreá la API para que el contenedor reciba la variable:

```bash
docker compose up -d --force-recreate api
```

Cuando el backend recibe una polyline vial, el auto sigue la dirección del tramo más cercano a su posición GPS. Si la clave no está configurada, Routes API no está habilitada, la cuota se agota o el servicio falla, el backend conserva el seguimiento GPS y usa una estimación en línea recta. En ese caso el marcador utiliza el curso GPS disponible y no puede anticipar las curvas de la calle.

El seguimiento limita el recálculo de ruta a una vez cada 45 segundos por viaje activo (hasta unas 80 consultas por hora si el GPS continúa enviando posiciones). Routes API factura por solicitud: configurá cuotas diarias y alertas de presupuesto en Google Cloud antes de habilitarlo para varios conductores.

El vehículo conserva un tamaño fijo de pantalla (20 × 40 puntos para el auto y 40 × 40 para los marcadores de vehículos grandes); el zoom no cambia sus dimensiones. La distancia y el ETA de respaldo son aproximados y no representan una ruta vial exacta.

## 4. Cómo funciona el GPS del conductor
El conductor abre Mis viajes → Mapa, GPS y controles y elige Iniciar viaje y compartir GPS. La app solicita permiso de ubicación en primer plano y envía posiciones al backend. El backend solo permite que el conductor propietario del viaje actualice esas coordenadas; el pasajero puede consultar el seguimiento desde una reserva aceptada.

**Para probar en Expo Go, mantené la pantalla de seguimiento abierta y la app en primer plano.** El cliente genérico Expo Go no garantiza tareas de ubicación en segundo plano cuando se cambia de aplicación o se bloquea el teléfono. El código evita iniciar el seguimiento persistente al detectar Expo Go.

## 5. QR de cobro
La función QR muestra el enlace de cobro configurado por el conductor. No crea por sí sola un cobro dinámico con el importe del asiento ni confirma automáticamente que el dinero haya llegado. Verificá el pago en Mercado Pago antes de marcarlo como recibido. La animación 3D puede usar una presentación de respaldo cuando el contexto gráfico no esté disponible.


## 6. Cuando la búsqueda no muestra viajes

La API bloquea intencionalmente los viajes durante el período piloto. El bloqueo se aplica en el backend, aunque el cliente muestre los controles, y no debe quitarse en staging ni en producción mientras el piloto siga activo.

Para probar recorridos ficticios en un entorno local aislado:

1. En el archivo `.env` de Docker, usá `APP_ENV=development` y comprobá que `RUTA_COMPARTIDA_MODO_PILOTO=false`. No cambies esta variable en un entorno que esté operando como piloto.
2. Cargá los datos con `./iniciar_todo.sh --seed`. El seed es solo para desarrollo/test/staging y no debe apuntar a una base productiva.
3. En `mobile/.env`, habilitá `EXPO_PUBLIC_SEED_MODE=1` para que la app móvil permita mostrar los viajes marcados como demo. Reiniciá Metro después de cambiar variables `EXPO_PUBLIC_*`.
4. Reiniciá la API después de cambiar el modo piloto y verificá que la base consultada por la app sea la misma que recibió el seed.

Si ya ves viajes pero no aparecen al filtrar por franja horaria, revisá que la fecha almacenada esté en UTC y que la comparación se convierta a hora argentina (UTC-3). Los filtros de mañana, tarde y noche usan hora local de Argentina.
