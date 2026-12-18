# Ejecutar y probar Ruta Compartida en macOS

La aplicación se compone de un cliente React Native + Expo y una API FastAPI con un worker de tareas. El desarrollo local no requiere Docker ni una aplicación web independiente.

## Requisitos

- macOS y Python 3.12.
- Node.js 22.13 o superior y npm.
- Xcode para compilar/instalar el Development Client de iOS.
- Mac e iPhone en la misma red Wi-Fi.

## Preparar el entorno

Desde la raíz del proyecto:

```bash
./preparar_entorno.sh
```

El script genera `.env` desde `.env.example` si no existe, genera un `JWT_SECRET` local y prepara el entorno virtual e instala dependencias Python/JavaScript.

Para conservar cuentas existentes, copiá antes de esta preparación el `.env` completo de la raíz del proyecto anterior. No copies los archivos `.env` internos de `backend/` ni `mobile/`. Consultá `CONFIGURACION_Y_ARRANQUE.md`.

## Iniciar

```bash
./iniciar_todo.sh
```

Se levantan la API en el puerto 8102, el worker y Metro en el puerto 9000. Abrí el QR con **Ruta Compartida Development Client**. Google Sign-In requiere ese cliente nativo; Expo Go no tiene el módulo nativo incluido en esta aplicación.

Para iniciar solo API y worker:

```bash
./iniciar_todo.sh --backend-only
```

Comprobá el backend:

```bash
curl -i http://127.0.0.1:8102/mobile/health
```

La respuesta esperada es HTTP 200. En un teléfono físico, la URL de API debe usar la IP LAN de la Mac; el lanzador la detecta y la configura automáticamente.

## Datos de demostración

Solo para una base SQLite local descartable:

```bash
./iniciar_todo.sh --seed-only
./iniciar_todo.sh
```

No uses `--seed` contra la base real de Supabase.

## Validaciones

```bash
cd mobile
npm run typecheck
npm run lint
npm test -- --runInBand
npx expo-doctor
```

Para validar el backend, desde `backend/` ejecutá `python -m pytest -q` con el entorno virtual preparado.

## Detener

Presioná `Ctrl+C` en la terminal donde está corriendo `./iniciar_todo.sh`. El lanzador detiene la API y el worker; los datos locales permanecen en `backend/app.db`.
