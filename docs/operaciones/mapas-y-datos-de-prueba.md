# Mapas y datos de prueba

## Cliente nativo y mapas

Ruta Compartida utiliza React Native Maps y módulos nativos. Probá con **Ruta Compartida Development Client**, no con Expo Go. Las claves de Google Maps son opcionales para compilar, pero deben estar configuradas y restringidas por plataforma para mostrar los mapas de Google.

Configurá en el `.env` raíz:

```dotenv
GOOGLE_MAPS_ANDROID_API_KEY=
GOOGLE_MAPS_IOS_API_KEY=
```

No pongas claves privadas de servicios en el código de `mobile/` ni en el repositorio. Después de cambiar una clave, reiniciá Metro; si cambian plugins o configuración nativa, volvé a compilar el Development Client.

## Datos ficticios

Para poblar una SQLite local de prueba, aplicá migraciones y cargá los datos demo:

```bash
./iniciar_todo.sh --seed-only
./iniciar_todo.sh
```

El cliente debe conectarse a la misma base en la que se cargaron esos datos. El seed está destinado a desarrollo y no debe ejecutarse contra la base real de Supabase.

## Ruta vial

El backend puede usar Google Routes API (`computeRoutes`) para obtener la geometría vial, distancia y duración del recorrido. Configurá `GOOGLE_ROUTES_API_KEY` en el `.env` raíz. Si la clave no está configurada, la cuota se agota o el proveedor falla, el backend conserva el seguimiento GPS y utiliza una estimación de respaldo.
