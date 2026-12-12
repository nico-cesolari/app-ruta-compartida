<!-- Archivo: docs/operaciones/base-compartida-desarrollo.md -->
# Entorno compartido de desarrollo y QA

## Objetivo

Todos los integrantes prueban los mismos usuarios y registros de desarrollo sin conectarse al Docker Engine de la Mac propietaria ni recibir credenciales de PostgreSQL.

La arquitectura propuesta es una única API central conectada a una única base PostgreSQL de desarrollo/QA. Cada colaborador ejecuta la web y/o la aplicación móvil localmente y consume la API central mediante HTTPS.

```mermaid
flowchart LR
  subgraph Equipos["Computadoras de colaboradores"]
    M["Expo / app móvil"]
    W["Web Vite"]
  end
  HTTPS["HTTPS · api.<dominio>"]
  subgraph Servidor["VM dedicada · administrada por mantenedor"]
    RP["Proxy TLS (Caddy)"]
    API["FastAPI · una instancia"]
    WK["Worker · una instancia"]
    MIG["Migraciones · ejecución única"]
  end
  DB[("PostgreSQL compartido<br/>desarrollo/QA")]
  M --> HTTPS
  W --> HTTPS
  HTTPS --> RP --> API
  API --> DB
  WK --> DB
  MIG --> DB
```

Los colaboradores no acceden a PostgreSQL directamente ni al servidor. La API aplica autenticación y autorización por usuario. Esto permite compartir datos de pruebas sin compartir credenciales de infraestructura.

## Requisitos de infraestructura

Preparar fuera de la Mac personal:

- Una VM/servidor Linux dedicado al proyecto, administrado solo por el propietario y mantenedores de infraestructura.
- Una base PostgreSQL nueva, exclusiva de desarrollo/QA, en red privada o en un proveedor que requiera TLS.
- Un dominio o subdominio para la API, por ejemplo `api-dev.tudominio.com`, con DNS apuntando al servidor.
- Un proxy HTTPS como Caddy en el servidor.
- Firewall: permitir 80/443 para HTTPS y 22 solo desde IPs administrativas; no publicar 8102, 5173, 5432 ni 9000.
- Backups diarios de la base y política de retención definida.

No usar la Mac como host, no restaurar producción y no habilitar acceso remoto al Docker daemon.

## Roles de base de datos

Crear dos usuarios PostgreSQL distintos en la base vacía:

- `ruta_app`: rol runtime de API/worker. Solo `SELECT`, `INSERT`, `UPDATE`, `DELETE` y uso de secuencias.
- `ruta_migrador`: rol utilizado exclusivamente por el servicio `migraciones`. Puede crear y alterar objetos del esquema.

Ejemplo orientativo para ejecutar como administrador de PostgreSQL, adaptando el nombre de la base y generando contraseñas únicas:

```sql
CREATE ROLE ruta_migrador LOGIN PASSWORD 'REEMPLAZAR_POR_SECRETO_UNICO';
CREATE ROLE ruta_app LOGIN PASSWORD 'REEMPLAZAR_POR_OTRO_SECRETO_UNICO';

GRANT CONNECT ON DATABASE ruta_compartida_dev TO ruta_migrador, ruta_app;

-- Conectarse a ruta_compartida_dev antes de ejecutar lo siguiente.
ALTER SCHEMA public OWNER TO ruta_migrador;
GRANT USAGE ON SCHEMA public TO ruta_app;

GRANT SELECT, INSERT, UPDATE, DELETE
ON ALL TABLES IN SCHEMA public TO ruta_app;

GRANT USAGE, SELECT, UPDATE
ON ALL SEQUENCES IN SCHEMA public TO ruta_app;

ALTER DEFAULT PRIVILEGES FOR ROLE ruta_migrador IN SCHEMA public
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ruta_app;

ALTER DEFAULT PRIVILEGES FOR ROLE ruta_migrador IN SCHEMA public
GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO ruta_app;
```

Las URLs deben usar conexión PostgreSQL con TLS. El backend fuerza TLS para conexiones remotas y conserva `verify-full`/ `verify-ca` cuando el proveedor las configura. No uses `sslmode=disable` en una conexión remota.

## Configuración del servidor

1. Clonar el repositorio en la VM con una identidad de despliegue administrada por el propietario.
2. Crear el archivo `.env` desde `.env.colaboracion.example` y restringirlo: `chmod 600 .env`.
3. Completar `DATABASE_URL` con el usuario runtime `ruta_app` y `DATABASE_MIGRATOR_URL` con `ruta_migrador`. No copiar estas URLs a equipos de colaboradores.
4. Definir `JWT_SECRET` aleatorio y fuerte, `ALLOWED_HOSTS` con el dominio de API y los hosts de loopback `127.0.0.1,localhost` (necesarios para el healthcheck local), `CORS_ALLOWED_ORIGINS` con los orígenes web realmente utilizados y `TRUSTED_PROXY_IPS` con el gateway Docker exacto.
5. Mantener `RUTA_COMPARTIDA_MODO_PILOTO=true` mientras sea un entorno de QA.
6. Configurar `GOOGLE_CLIENT_ID` con un cliente OAuth de desarrollo propio y agregar el origen local `http://localhost:5173` a `CORS_ALLOWED_ORIGINS`. Los IDs OAuth del cliente móvil deben corresponder al mismo proyecto de QA.
7. Validar la configuración y desplegar:

```bash
docker compose -f docker-compose.yml -f docker-compose.colaboracion.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.colaboracion.yml build api worker
docker compose -f docker-compose.yml -f docker-compose.colaboracion.yml up -d api worker
docker compose -f docker-compose.yml -f docker-compose.colaboracion.yml ps
docker compose -f docker-compose.yml -f docker-compose.colaboracion.yml logs -f api
```

El overlay exige `API_BIND_ADDRESS=127.0.0.1`, `WEB_BIND_ADDRESS=127.0.0.1` y `DASHBOARD_BIND_ADDRESS=127.0.0.1` en el `.env` del servidor. Así la API y el dashboard quedan publicados solo en loopback. La web pública no se inicia en el servidor por defecto; el perfil `web-publica` se reserva para cuando se decida desplegarla allí.

El dashboard se inicia únicamente cuando lo necesita un mantenedor:

```bash
# En el .env del servidor, generar una ruta de 64 caracteres hexadecimales:
openssl rand -hex 32
# Guardar el resultado como VITE_DASHBOARD_ACCESS_PATH=/EL_RESULTADO
# y definir VITE_PUBLIC_SITE_URL con el dominio público real.

docker compose -f docker-compose.yml -f docker-compose.colaboracion.yml --profile panel-interno up -d --build dashboard
```

El puerto `5174` permanece enlazado a `127.0.0.1`. Para acceder sin publicarlo en Internet, abrir un túnel SSH desde la computadora del mantenedor:

```bash
ssh -N -L 5174:127.0.0.1:5174 USUARIO@SERVIDOR
```

Después, abrir `http://localhost:5174/EL_RESULTADO`. Este túnel no convierte la ruta en autenticación: el dashboard sigue requiriendo usuario, contraseña y MFA. Si más adelante se publica detrás de un proxy, usar una barrera de identidad delante de todo el origen.

### Proxy Caddy en el host

Instalar Caddy en la VM y adaptar `infra/caddy/Caddyfile.example` al dominio real. Caddy debe escuchar en 80/443 y reenviar a `127.0.0.1:8102`. Obtener el gateway de la red Docker del proyecto con `docker network inspect ruta-compartida_default --format '{{(index .IPAM.Config 0).Gateway}}'`. Configurar esa IP exacta en `TRUSTED_PROXY_IPS`: el tráfico que llega desde Caddy al puerto publicado puede entrar al contenedor con la IP gateway, no como `127.0.0.1`. No confiar en rangos amplios. Después del primer arranque, verificar el origen real desde los logs/telemetría antes de habilitar el acceso del equipo.

No abrir el puerto 8102 desde el firewall. Verificar que el certificado HTTPS funciona antes de entregar la URL al equipo.

## Configuración de cada colaborador

Cada integrante clona el repositorio en su equipo y genera sus propios archivos locales:

```bash
git clone https://github.com/nico-cesolari/ruta-compartida.git
cd ruta-compartida
cp .env.docker.example .env
```

Editar en el `.env` local solamente estas variables públicas de destino (la plantilla ya incluye ambas):

```dotenv
EXPO_PUBLIC_API_BASE_URL=https://api-dev.tudominio.com/mobile
VITE_API_PROXY_TARGET=https://api-dev.tudominio.com
```

No agregar `DATABASE_URL`, `DATABASE_MIGRATOR_URL`, contraseñas, claves JWT del servidor ni tokens de proveedores.

Para levantar la web local contra la API compartida:

```bash
docker compose up --build web
```

Para levantar Metro/Expo local contra la misma API:

```bash
docker compose --profile mobile run --rm expo-dev-client
```

La app móvil y la web ven los mismos registros porque ambas consultan la misma API central. No ejecutar `./iniciar_todo.sh` para esta modalidad porque ese flujo inicia también una API local y una base SQLite local. Para desarrollar backend, usar las pruebas automáticas con PostgreSQL efímero de GitHub Actions; la integración de cambios backend a QA se hace desplegando desde el mantenedor.

## Migraciones y cambios de esquema

- Solo el servicio central `migraciones` aplica migraciones al iniciar/actualizar el despliegue.
- Los colaboradores no ejecutan `python migrate.py` ni el servicio `migraciones` contra el entorno compartido.
- Todo cambio de esquema se revisa en un Pull Request y se valida primero en CI contra PostgreSQL.
- Desplegar una versión de backend por vez. No ejecutar dos despliegues simultáneos.
- El usuario de runtime no recibe permisos DDL; la URL de migrador permanece únicamente en el servidor.

## Datos, backups y uso del entorno

- Solo datos sintéticos. No incorporar datos personales reales, credenciales, medios privados ni pagos reales.
- No ejecutar seeds remotos por defecto. Los seeds de demo existentes están bloqueados para bases remotas salvo permiso explícito; mantenerlo deshabilitado.
- Crear cuentas de prueba individuales para los colaboradores; nunca compartir una única cuenta de usuario.
- Definir quién puede reiniciar datos y hacerlo solo después de backup y aviso al equipo.
- Hacer backup automático diario, cifrado, con retención acordada. Probar recuperación periódicamente.
- Registrar accesos al servidor y a la base; no registrar URLs de conexión ni secretos.

## Límites pendientes antes de invitar al equipo

Este repositorio deja preparada la configuración, pero la VM, PostgreSQL, DNS, certificado TLS, firewall, backups y los secretos deben provisionarse en infraestructura externa. No se han creado automáticamente desde GitHub y no deben apuntar a tu Mac.

La protección obligatoria de `main` también debe activarse en la configuración de GitHub del repositorio; revisá la sección correspondiente en `docs/SEGURIDAD-COLABORADORES.md`.
