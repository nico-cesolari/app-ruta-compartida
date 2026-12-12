<!-- Archivo: docs/operaciones/migrar-a-repositorio-nuevo.md -->
# Migración a un repositorio GitHub nuevo

## Estrategia recomendada

Crear un repositorio **privado y vacío** y trasladar únicamente el snapshot verificado de la rama `main`. La migración genera un historial Git nuevo de un solo commit inicial.

No usar `git clone --mirror`, `git push --mirror` ni copiar todas las ramas: trasladarían ramas antiguas, referencias, tags e historial que no hacen falta para empezar con el equipo. El procedimiento de este documento tampoco elimina el repositorio de origen.

La migración limpia no sustituye la auditoría: antes de exportar, el script analiza todos los archivos actuales del origen con Gitleaks y vuelve a analizar el snapshot nuevo. También conviene ejecutar `bash scripts/auditar_secretos.sh` para revisar el historial completo del repositorio viejo. Ese historial no se copia. Si aparecen credenciales antiguas, hay que identificar si fueron reales y revocarlas/rotarlas antes de retirar el repositorio; si la detección está solo en el historial y los archivos actuales ya están limpios, el export de historial nuevo no las arrastra.

## 1. Preparar el repositorio destino

Desde GitHub, crear un repositorio nuevo con estas opciones:

- Visibilidad: **Private**.
- Inicialización: ninguna. No agregar README, licencia ni `.gitignore`; debe quedar vacío.
- Rama principal prevista: `main`.
- No agregar colaboradores todavía.
- No copiar Actions secrets, environments, deploy keys ni webhooks del repositorio anterior.

El conector de GitHub usado para esta preparación no tiene una acción disponible para crear repositorios nuevos. Por eso, el alta del repositorio vacío debe hacerse desde GitHub.

## 2. Preparar el origen

En una terminal de Mac:

```bash
cd ~/Proyectos/ruta-compartida
git switch main
git pull --ff-only origin main
git status --short
```

Antes de migrar, integrar en `main` la guía de contribución y el script incluidos en este cambio. No migrar desde una rama de trabajo ni desde un directorio con cambios sin commit. Como GitHub Actions todavía no ha ejecutado los jobs de este repositorio, verificá localmente la sintaxis del script:

```bash
bash -n scripts/migrar_a_repo_nuevo.sh
```

Ejecutar también la auditoría manual si todavía no se hizo:

```bash
bash scripts/auditar_secretos.sh
```

Si Gitleaks detecta una credencial en archivos actuales, no pegar el valor en un issue, PR o chat. Revocar/rotar con el proveedor, revisar actividad y volver a ejecutar la auditoría. Si la detección aparece solo en el historial anterior, el script de migración no transfiere esos commits, pero igual hay que verificar si el valor fue real y rotarlo si corresponde.

## 3. Ejecutar el export limpio

El script requiere Git, Python 3 y Docker Desktop iniciado. El destino tiene que ser un repositorio GitHub vacío al que la cuenta pueda hacer push.

Con HTTPS:

```bash
bash scripts/migrar_a_repo_nuevo.sh https://github.com/PROPIETARIO/REPOSITORIO-NUEVO.git
```

O con SSH:

```bash
bash scripts/migrar_a_repo_nuevo.sh git@github.com:PROPIETARIO/REPOSITORIO-NUEVO.git
```

El script:

1. Comprueba que el árbol de trabajo esté limpio y obtiene el último `main` remoto.
2. Ejecuta Gitleaks sobre todos los archivos actuales del origen. Para revisar también commits históricos del repositorio viejo, ejecutá por separado `bash scripts/auditar_secretos.sh` y revisá su resumen.
3. Exporta solo archivos versionados del commit elegido, no directorios locales ni ramas antiguas.
4. Excluye archivos `.env` locales, bases SQLite, dumps/backups, adjuntos locales de chat, keystores, certificados, claves privadas y perfiles de firma. Conserva plantillas `.env*.example`.
5. Actualiza enlaces de clonación del repositorio anterior al destino nuevo.
6. Crea un repositorio Git nuevo con rama `main` y un único commit inicial. El script exige el correo `noreply` exacto que GitHub muestra en Settings → Emails; usá como nombre público el usuario o nombre que quieras mostrar en los commits.
7. Vuelve a ejecutar Gitleaks sobre el snapshot.
8. Comprueba que el repositorio destino esté vacío.
9. Solo hace push cuando se escribe literalmente `MIGRAR`.

El script no elimina ni modifica el origen. Tampoco copia ramas, tags, releases, issues, Pull Requests, wikis, colaboradores, secrets o variables de Actions, reglas, deploy keys, webhooks ni configuración del hosting. El primer commit nuevo usa una identidad de autor configurada manualmente y un email `noreply`, por lo que no arrastra los emails de autor/committer de los commits históricos anteriores.

## 4. Configuración inmediata del nuevo repositorio

Antes de dar permisos de escritura:

- Verificar que la visibilidad sea Private y que `main` sea la rama predeterminada.
- Revisar que GitHub Actions esté permitido y ejecutar los workflows. Confirmar una ejecución exitosa de los jobs de backend, móvil, web/dashboard y Gitleaks.
- Configurar protección de `main`: PR obligatorio, aprobación independiente, conversaciones resueltas, checks exitosos y bloqueo de force-push/eliminación. Según la documentación vigente de GitHub, las reglas/rulesets para repositorios privados requieren Pro, Team o Enterprise Cloud; Free las ofrece para repositorios públicos. No hagas público el código para obtener esta protección: mantenelo privado y actualizá el plan o centralizá los pushes hasta poder proteger `main`.
- Mantener `.github/CODEOWNERS` actualizado con el usuario o equipo que revisará el código.
- Invitar a cada persona desde su propia cuenta GitHub y asignar el permiso mínimo.
- Activar 2FA en todas las cuentas.
- No dar acceso a Docker Engine, SSH del equipo personal, PostgreSQL, secrets de producción ni cuentas personales.

Si el plan no permite reglas de rama para el repositorio privado, no asumir que los PRs están protegidos. Para un equipo con permisos de escritura, cambiar al plan que habilite reglas o centralizar la integración en un mantenedor hasta poder establecer una protección efectiva.

## 5. Configurar las aplicaciones y servicios

### Web pública y dashboard

Mantener dos despliegues completamente independientes:

- Web pública: `cd web && npm ci && npm run build` → `web/dist`.
- Dashboard: `cd web && npm ci && npm run build:dashboard` → `web/dist-dashboard`.

Publicar en orígenes separados. No ubicar el dashboard bajo una ruta del dominio público. Configurar su ruta aleatoria fuera de Git mediante `VITE_DASHBOARD_ACCESS_PATH`, conservar usuario/contraseña/MFA y proteger todo el origen con Cloudflare Access o una barrera equivalente. La ruta no es autenticación.

Actualizar en el proveedor de hosting los enlaces al repositorio nuevo, la rama de despliegue, las variables de build y los permisos de despliegue. Revisar las reglas de rewrite/proxy para que `/mobile/*` llegue a la API HTTPS y configurar CORS con los dos orígenes exactos.

### Backend y entorno compartido

Provisionar un servidor y una base PostgreSQL nuevos y exclusivos de desarrollo/QA. No reutilizar la base de la Mac, bases personales ni producción. La guía está en [Base compartida de desarrollo y QA](base-compartida-desarrollo.md).

- Crear roles separados de runtime y migraciones.
- Guardar `DATABASE_URL`, `DATABASE_MIGRATOR_URL`, `JWT_SECRET` y claves de proveedores únicamente en el servidor.
- Exponer la API por HTTPS; no publicar PostgreSQL, Docker ni puertos internos.
- Mantener el modo piloto y datos sintéticos.
- Configurar backups y probar restauración.
- Ejecutar migraciones desde el mantenedor, una sola vez por despliegue.

### Expo / EAS y cuentas de proveedores

El snapshot mantiene los identificadores actuales de Expo/EAS y el bundle ID iOS porque modificarlos sin completar una transferencia puede romper builds o distribución. El nuevo repositorio **no transfiere** el proyecto EAS, Apple Developer, Google Cloud, Mercado Pago, Supabase, SMTP ni credenciales de proveedor.

Antes de delegar builds, decidir si se conserva el proyecto Expo personal o se migra a una organización de equipo. La transferencia de EAS debe realizarse desde Expo, verificar permisos y builds, y recién entonces actualizar `owner`/configuración del proyecto. No compartir `EXPO_TOKEN`, sesiones Apple, certificados ni credenciales personales.

Revisar también los identificadores de paquete iOS/Android antes de publicar; cambiar un bundle ID ya distribuido puede afectar actualización y continuidad de la app.

## 6. Verificación antes de retirar el repositorio viejo

No borrar el repositorio anterior al terminar el push. Mantenerlo privado y archivarlo temporalmente hasta comprobar:

- [ ] El nuevo repositorio contiene el código esperado y solo la rama `main`.
- [ ] Gitleaks terminó sin detecciones.
- [ ] CI completó todos los jobs correctamente.
- [ ] Web pública y dashboard compilan y se despliegan por separado.
- [ ] Login administrativo y MFA funcionan detrás de la barrera de identidad.
- [ ] API HTTPS, CORS, PostgreSQL y backups de QA están verificados.
- [ ] Expo/EAS y los proveedores mantienen builds y credenciales operativos.
- [ ] Colaboradores clonaron el nuevo remoto y pudieron abrir un Pull Request de prueba.
- [ ] Los deploys ya no dependen del repositorio anterior.

Solo después de estas verificaciones decidir si eliminar definitivamente el repositorio antiguo. Eliminar un repositorio no revoca credenciales que hayan quedado expuestas en el pasado: esas credenciales se rotan con su proveedor.

## Resultado esperado

Un repositorio privado nuevo con un solo `main` limpio, sin ramas históricas ni credenciales locales, un flujo de Pull Requests documentado y los dos frontends preparados para compilarse y desplegarse por separado. La infraestructura y los accesos externos se vuelven a configurar deliberadamente; no se copian a ciegas del proyecto anterior.
