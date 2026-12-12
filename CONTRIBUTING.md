<!-- Archivo: CONTRIBUTING.md -->
# Guía para colaborar en Ruta Compartida

Este repositorio privado contiene la aplicación móvil, la API, la web pública y el dashboard administrativo. Cada integrante trabaja con su propia cuenta de GitHub y su propio entorno local.

## Flujo de trabajo

1. Cloná el repositorio y actualizá `main` antes de empezar:
   ```bash
   git clone https://github.com/nico-cesolari/ruta-compartida.git
   cd ruta-compartida
   git switch main
   git pull --ff-only
   ```
2. Creá una rama por tarea:
   - `feat/`: funcionalidad nueva.
   - `fix/`: corrección.
   - `chore/`: mantenimiento o infraestructura.
   - `docs/`: documentación.
   - `test/`: pruebas.
   ```bash
   git switch -c feat/descripcion-corta
   ```
3. Hacé commits pequeños y descriptivos. No trabajes directamente sobre `main`.
4. Ejecutá las validaciones correspondientes a los módulos que modificaste.
5. Publicá tu rama y abrí un Pull Request hacia `main`. Explicá el cambio, los riesgos, las pruebas ejecutadas y las migraciones necesarias.
6. Esperá la revisión. No integres cambios con validaciones fallidas o sin revisar.

## Preparar el entorno local

Para ejecutar la demo local con Docker:

```bash
cp .env.docker.example .env
./preparar_entorno.sh
./iniciar_todo.sh --seed
```

El seed contiene datos ficticios de desarrollo. No lo ejecutes contra una base compartida o productiva.

Para trabajar contra el entorno central de desarrollo/QA, seguí [la guía de base compartida](docs/operaciones/base-compartida-desarrollo.md). En esa modalidad cada colaborador ejecuta su cliente local y consume la API central por HTTPS. No inicies otra API local ni conectes tu equipo directamente a PostgreSQL.

Instalá los hooks locales:

```bash
python -m pip install pre-commit
pre-commit install
pre-commit run --all-files
```

## Validaciones

**Backend**
```bash
cd backend
python -m pytest -q
ruff check .
```

**Web pública**
```bash
cd web
npm ci
npm run typecheck
npm run build
```

**Dashboard**
```bash
cd web
npm ci
npm run build:dashboard
```

**Móvil** (desde la raíz, usando Docker):
```bash
docker compose --profile mobile run --rm expo-dev-client npm run typecheck
docker compose --profile mobile run --rm expo-dev-client npm run lint
docker compose --profile mobile run --rm expo-dev-client npm test
```

Registrá en el Pull Request qué comandos ejecutaste y si alguno no pudo ejecutarse.

## Separación de la web pública y el dashboard

Son dos compilaciones y despliegues independientes:

- `npm run build` genera `web/dist`, destinado al sitio público.
- `npm run build:dashboard` genera `web/dist-dashboard`, destinado al dashboard interno.

Mantené ambos en orígenes distintos. No agregues enlaces al panel desde la web pública ni importes componentes administrativos en su punto de entrada.

La variable `VITE_DASHBOARD_ACCESS_PATH` se configura fuera de Git. La ruta opaca no es una contraseña: el dashboard debe conservar su autenticación con contraseña y MFA, y su origen de producción debe estar protegido por una barrera de identidad externa (por ejemplo, Cloudflare Access). No incluyas rutas privadas ni credenciales en commits, issues o Pull Requests.

## Seguridad y datos

- No subas `.env`, archivos locales de configuración, bases SQLite, backups, logs, certificados, claves privadas, tokens ni credenciales.
- No compartas archivos `.env` por chat ni correo. Cada persona genera sus propias variables locales.
- No uses credenciales personales de Expo/EAS, Google, Apple, Mercado Pago, OpenAI o SMTP para el entorno del equipo.
- No compartas el Docker Engine, el socket `/var/run/docker.sock`, el acceso SSH a la computadora del propietario ni credenciales de PostgreSQL.
- No cargues datos personales reales en desarrollo/QA.
- Las migraciones y los despliegues del backend compartido los ejecuta un mantenedor autorizado, después de revisar y validar el Pull Request.
- Ejecutá `bash scripts/auditar_secretos.sh` antes de incorporar cambios sensibles. Si aparece una detección, no publiques el valor: revocá o rotá primero la credencial.

La guía completa está en [Seguridad para colaboradores](docs/SEGURIDAD-COLABORADORES.md) y el procedimiento de migración está en [Migración a un repositorio nuevo](docs/operaciones/migrar-a-repositorio-nuevo.md).

## Estado de CI y protección de main

La integración continua y la protección de `main` deben considerarse requisitos de incorporación. Hasta que GitHub Actions tenga ejecuciones exitosas y la rama esté protegida mediante reglas del repositorio, el mantenedor debe revisar manualmente cada Pull Request y verificar las pruebas localmente. No se debe habilitar el acceso de escritura general suponiendo que los checks actuales bloquean cambios.
