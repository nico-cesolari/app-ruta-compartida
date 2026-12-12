<!-- Archivo: docs/backend/datos-de-demostracion.md -->
# Datos de demostración

El script `seed_demo.py` crea una base de datos de desarrollo con 11 cuentas demo (conductores y pasajeros), perfiles de vehículo y licencia ficticios, eventos, viajes y reservas en distintos estados, chats, paradas, calificaciones, notificaciones y una posición GPS simulada.

## Cómo ejecutarlo

Para levantar la API móvil y verificar los viajes desde la misma base que sirve a la app:

```bash
./iniciar_todo.sh --seed
```

El comando detecta si la API está usando SQLite local o una base remota. El seed escribe en la persistencia configurada para la API; no vacía variables de conexión para desviar los datos a otra base.

También podés apuntar a una base de datos local específica:

```bash
cd backend
DB_PATH=./ruta_demo.db python seed_demo.py
```

El seed se puede volver a ejecutar: usa identificadores estables y actualiza los registros principales para facilitar pruebas repetidas. Las contraseñas demo se pueden cambiar con `DEMO_PASSWORD`.

## Cuentas

| Rol | Correo | Contraseña predeterminada |
|---|---|---|
| Conductor | `conductor@rutacompartida.demo` | `RutaDemo2026!` |
| Conductora | `conductora@rutacompartida.demo` | `RutaDemo2026!` |
| Pasajero | `pasajero@rutacompartida.demo` | `RutaDemo2026!` |
| Pasajera 2 | `pasajero2@rutacompartida.demo` | `RutaDemo2026!` |

Las cuentas adicionales usan la misma contraseña predeterminada:

| Rol / caso | Correo |
|---|---|
| Conductora que acepta mascotas | `mascotas@rutacompartida.demo` |
| Conductor que acepta bebés | `familia@rutacompartida.demo` |
| Conductora con trafic | `trafic@rutacompartida.demo` |
| Pasajera 3 | `pasajero3@rutacompartida.demo` |
| Pasajero 4 | `pasajero4@rutacompartida.demo` |
| Pasajera 5 | `pasajero5@rutacompartida.demo` |
| Pasajero 6 | `pasajero6@rutacompartida.demo` |

## Qué incluye

- Eventos de muestra de Villa María, Leones y Córdoba.
- Más de diez viajes para búsqueda por ruta/fecha/precio, ida y vuelta, disponibilidad completa, último asiento, precio cero, distintos vehículos y estados publicado/completo/cancelado/finalizado.
- Rutas de prueba futuras Leones → Córdoba, Córdoba → Leones, Leones → Villa María, Leones ↔ Bell Ville, Leones → Rosario y Villa María → Leones, con horarios, vehículos, precios y disponibilidad diferentes para probar búsquedas locales.
- Variantes de viajes que aceptan o no mascotas y bebés, con condiciones y confirmación del pasajero.
- Parada intermedia, coordenadas y rutas entre localidades de Córdoba y Rosario.
- Solicitudes pendientes, aceptadas, rechazadas y canceladas; reservas con varios asientos, mascota y bebé.
- Historial finalizado con calificación, notificaciones leídas/no leídas y casos de viaje completo/cancelado.
- Conversaciones, mensajes, amistad aceptada, chat directo e invitación pendiente de muestra.
- Solicitud de paquete pendiente de pago para validar su flujo sin procesar un cobro real.
- Perfil de vehículo y licencia validada ficticia para habilitar el rol conductor.
- Un punto GPS de inicio simulado para que el mapa no aparezca vacío antes de la primera lectura del dispositivo.

La suite `test_seed_demo.py` comprueba el volumen mínimo, la matriz de estados, las preferencias de mascotas/bebés, las paradas, la calificación, la visibilidad de viajes por API, el flujo de paquetes y la idempotencia al ejecutar el seed dos veces.

## Importante

**Usá estos datos solo en desarrollo.** Los vehículos, documentos, mensajes, nombres, licencias, coordenadas iniciales y enlaces de cobro son ficticios. El QR generado por esas cuentas no representa una cuenta real ni confirma una transacción. No ejecutes el seed contra una base de producción. La ubicación GPS real reemplaza el punto simulado solo cuando el conductor inicia el seguimiento con la aplicación, concede el permiso de ubicación y abre la pantalla de seguimiento.


## Portadas y Supabase

Los eventos demo guardan una URL de portada además de título, fecha y lugar. Si configurás Supabase mediante `DATABASE_URL` o `SUPABASE_DB_URL`, la semilla remota queda protegida por defecto. El script de arranque se niega a sembrar si no configuraste `SEED_DEMO_ALLOW_REMOTE=true` explícitamente; hacelo solo en un proyecto de demo/staging aislado, nunca en producción. La semilla y la API deben usar la misma persistencia para que la comprobación de viajes sea válida. Consultá `docs/backend/postgresql-supabase.md` para la configuración.
