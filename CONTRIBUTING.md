# Guía de desarrollo de Ruta Compartida

Este paquete contiene la aplicación móvil iOS/Android, su backend FastAPI y las herramientas necesarias para ejecutarlos localmente. No contiene una web independiente ni archivos de despliegue Docker.

## Preparar el entorno

Usá macOS con Python 3.12, Node.js 22.13 o superior y npm. Para conservar cuentas existentes, copiá primero el `.env` completo de la raíz del proyecto anterior. Después:

```bash
./preparar_entorno.sh
./iniciar_todo.sh
```

El lanzador inicia la API, el worker y Expo Development Client. El iPhone y la Mac deben estar en la misma Wi-Fi. Para Google Sign-In necesitás el Development Client nativo, no Expo Go.

## Validaciones

**Backend** (desde `backend/`):

```bash
python -m pytest -q
ruff check .
```

**Móvil** (desde `mobile/`):

```bash
npm run typecheck
npm run lint
npm test -- --runInBand
npx expo-doctor
```

## Organización

- `mobile/src/`: interfaz, estado y adaptadores de la aplicación.
- `backend/modulos/`: reglas de negocio, casos de uso, rutas y persistencia por dominio.
- `backend/compartido/`: configuración, transacciones y adaptadores transversales.
- `docs/`: arquitectura y guías funcionales/técnicas.

Las reglas de negocio y la autorización viven en el backend. La app móvil consume los contratos HTTP/WebSocket; no debe duplicar validaciones sensibles de permisos, asientos, disponibilidad ni pagos.

## Seguridad y datos

- No subas `.env`, bases SQLite, backups, logs, certificados, claves privadas, tokens ni credenciales.
- No compartas credenciales personales de Expo/EAS, Google, Apple, Mercado Pago, OpenAI o SMTP.
- No ejecutes seeds contra una base compartida, remota o productiva.
- Las migraciones y cambios de persistencia deben ser compatibles con datos existentes y conservar las transacciones del dominio.
- Los módulos del backend se comunican por sus APIs públicas; la persistencia de un dominio no debe ser consultada directamente por otro.
