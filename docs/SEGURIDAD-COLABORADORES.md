<!-- Archivo: docs/SEGURIDAD-COLABORADORES.md -->
# Seguridad y colaboración

## Acceso al repositorio GitHub

La configuración consultada el 5 de diciembre de 2026 confirma que el repositorio tiene visibilidad **privada**. El acceso al código queda limitado a la cuenta propietaria y a las cuentas o aplicaciones autorizadas explícitamente; no es un repositorio público.

La API de GitHub devuelve `allow_forking: true`. Esto no vuelve público el repositorio: el acceso sigue limitado a cuentas autorizadas. La documentación de GitHub indica que el control para prohibir forks de repositorios privados está disponible para repositorios propiedad de organizaciones; este repositorio pertenece a una cuenta personal, por lo que esa opción puede no estar disponible aquí. Verificá si aparece **Settings → General → Features → Allow forking**, pero no des por hecho que podés desactivarla desde una cuenta personal. En cualquier caso, una persona con permiso de lectura puede clonar el código a su computadora; no invites cuentas que no deban conservar una copia.

Antes de incorporar a alguien y periódicamente:
- Revisá **Settings → Collaborators** y eliminá cuentas que no reconozcas o que ya no trabajen en el proyecto.
- Mantené solo permisos individuales necesarios; no compartas tu cuenta.
- Revisá **Settings → Applications** (GitHub Apps autorizadas) y las claves de despliegue; revocá las que no reconozcas.
- No habilites Pages, releases públicos, mirrors ni repositorios espejo para este código.

La lista efectiva de colaboradores no pudo consultarse con la conexión GitHub disponible. Verificala manualmente en la pantalla indicada antes de invitar al equipo.


## Modelo de trabajo compartido

El equipo comparte **una única base PostgreSQL de desarrollo/QA**, alojada fuera de las computadoras personales, en infraestructura dedicada al proyecto. La base no es producción y solo contiene datos sintéticos.

Los colaboradores usan la aplicación a través de una API central por HTTPS. **No reciben la URL ni las credenciales PostgreSQL**, no acceden al servidor por SSH y no controlan su Docker Engine. El servidor ejecuta una sola API, un worker y un proceso de migraciones; así se evita que cada laptop migre el mismo esquema al mismo tiempo.

La API es el único punto de entrada de la aplicación. Cada cuenta de la app mantiene sus propios permisos y datos; compartir la base no significa compartir usuarios ni contraseñas.

## Regla principal: no compartir el Docker Engine de la Mac propietaria

No agregues colaboradores al grupo `docker`, no compartas el socket `/var/run/docker.sock`, Docker Desktop, acceso remoto TCP al daemon ni sesiones de escritorio con control de tu Mac.

Quien controla el daemon puede crear contenedores privilegiados, montar rutas del host y leer archivos accesibles para tu usuario. Los límites de Compose, redes y volúmenes no protegen al host frente a alguien con control del daemon.

**Flujo recomendado:** cada colaborador clona el repositorio y ejecuta la web/móvil en su propia computadora. El backend y la base compartida se alojan en un servidor/VM dedicado. Solo el propietario o un mantenedor de infraestructura administra ese servidor.

## Separación de la web pública y el dashboard

La web pública y el dashboard administrativo se compilan como dos aplicaciones distintas:

- `npm run build` genera `web/dist` para la comunidad.
- `npm run build:dashboard` genera `web/dist-dashboard` para el equipo interno.
- Publicá cada artefacto en un origen distinto. No configures una ruta administrativa dentro del dominio público.
- La web pública no incorpora el bundle administrativo ni un enlace de acceso al panel.
- El dashboard usa una ruta opaca de 256 bits configurada mediante `VITE_DASHBOARD_ACCESS_PATH`; generala fuera de Git con `openssl rand -hex 32`. No la guardes en archivos versionados ni en issues.
- El HTML y las respuestas del dashboard incluyen `noindex`, pero eso no constituye una barrera de acceso. La ruta opaca también puede descubrirse inspeccionando el JavaScript que recibe un visitante del sitio administrativo.
- En producción, protegé el **origen completo** del dashboard con Cloudflare Access u otro proxy de identidad que permita únicamente emails del equipo. Mantené además la autenticación propia con contraseña, MFA y sesiones revocables del backend.
- Configurá el proxy del hosting del dashboard para reenviar `/mobile/*` a la API HTTPS. Agregá ambos orígenes web, exactos, a `CORS_ALLOWED_ORIGINS`.

La ruta privada solo evita que el dashboard sea obvio o aparezca como una opción pública. Nunca compartas esa ruta como si fuera una contraseña ni la uses como sustituto de MFA.

## PostgreSQL compartido

- Usar un PostgreSQL exclusivo de desarrollo/QA, separado de producción y de cualquier base personal.
- Preferir red privada/VPN o un proveedor administrado con TLS. No publicar el puerto 5432 en Internet.
- La URL runtime usa un rol de aplicación con permisos DML mínimos; la URL de migraciones usa otro rol con permisos DDL. Ambas quedan solamente en el `.env` del servidor.
- No entregar `DATABASE_URL`, `DATABASE_MIGRATOR_URL`, `SUPABASE_SERVICE_ROLE_KEY` ni secretos de infraestructura a los colaboradores.
- Las migraciones se ejecutan desde una sola instancia central antes de iniciar/actualizar la API. No ejecutar `migrate.py` desde las laptops contra la base compartida.
- Los seeds remotos permanecen deshabilitados salvo operación explícita, revisada y autorizada por el responsable del entorno.
- Cargar datos ficticios. No copiar personas, correos, documentos, ubicaciones, viajes, pagos, sesiones ni backups de producción.
- Programar backups automáticos y probar la restauración antes de incorporar datos de pruebas que deban conservarse.
- La base compartida puede ser modificada por todos a través de la API. Acordar datos de prueba y evitar limpiezas masivas o resets sin coordinación.

## Colaboradores en GitHub

- Con `main` todavía sin protección, mantené a los nuevos colaboradores en `Read` si solo necesitan revisar el código. No les des `Write` hasta que `main` tenga una regla de PR/revisión activa; después otorgá `Write` a quienes realmente deban contribuir. No otorgues `Admin` ni `Maintain` salvo necesidad justificada.
- Protegé `main`: exigir Pull Request, una aprobación de otra persona, resolución de conversaciones y checks de CI; bloquear force-push y borrado.
- No permitas que los colaboradores administren Actions secrets, entornos de producción, deploy keys ni la configuración del repositorio.
- Activá 2FA obligatoria en la cuenta y pedí lo mismo al equipo.
- Revisá periódicamente colaboradores, tokens, GitHub Apps y claves de despliegue.
- No compartas cuentas personales ni tokens PAT; cada persona usa su propia cuenta GitHub.

## Secretos y archivos locales

Los Client ID de Google/Apple no son claves privadas ni contraseñas, pero identifican proyectos OAuth y pueden vincular el desarrollo con una cuenta/proyecto del propietario. Usá un cliente OAuth de desarrollo separado; no reutilices el cliente de producción o personal. La plantilla raíz contiene un placeholder, no un Client ID real.

El identificador iOS `com.nicocesolari.rutacompartida` también queda visible en `mobile/app.json` y en los metadatos del proyecto. No es una credencial; identifica el namespace de la app y puede estar ligado a la cuenta Apple/EAS del propietario. No lo cambies sin planificar una migración de bundle ID, builds y distribución.


- Nunca subir `.env`, `.env.*` reales, claves privadas, certificados, keystores de firma, bases SQLite, backups, logs o dumps.
- Los archivos `*.example` deben contener solo valores vacíos, placeholders o identificadores públicos.
- Cada desarrollador crea sus propios archivos locales a partir de las plantillas.
- No copiar secretos de producción a desarrollo, issues, PR, chats, capturas, logs ni archivos de configuración del cliente.
- Las variables `EXPO_PUBLIC_*` y `VITE_*` se consideran públicas: nunca colocar secretos en ellas.
- No usar credenciales personales de Mercado Pago, OpenAI, Expo, Google o SMTP en un entorno compartido. Crear credenciales separadas de desarrollo con alcance mínimo.
- Los colaboradores no reciben la contraseña del panel administrativo, acceso al proveedor de base de datos ni los secretos del servidor.
- Rotá inmediatamente cualquier credencial que haya sido expuesta. Borrar el archivo del último commit no invalida el secreto.

### Expo / EAS

El archivo `mobile/app.json` conserva `owner: nicocesolari` y el identificador del proyecto EAS del propietario. No son contraseñas ni tokens, pero revelan qué cuenta personal administra los builds. No entregues `EXPO_TOKEN`, credenciales de Apple ni acceso a la cuenta EAS a los colaboradores. Para delegar builds y distribución, conviene migrar el proyecto a una organización/cuenta de equipo de Expo y revisar los permisos allí; no borres el `owner` ni el `projectId` sin completar esa migración porque podrías romper los builds existentes.

## Datos y Docker

- La base local `datos-sqlite` y los volúmenes de adjuntos pueden contener datos personales. No compartirlos ni copiarlos a equipos de colaboradores.
- No montar el directorio HOME, llaveros, carpetas SSH, repositorios ajenos ni sockets del host dentro de contenedores.
- No ejecutar contenedores de colaboradores con `privileged: true`, montajes del host innecesarios o Docker socket.
- En el servidor compartido, publicar la API solamente en loopback detrás de un proxy HTTPS. La web interna debe quedar privada o detrás de autenticación.
- El puerto PostgreSQL nunca se publica al host ni a Internet cuando la API y la DB están en una red privada.
- No dar acceso SSH o Docker a colaboradores para que “usen la misma base”; deben entrar por la URL HTTPS de la API.

## Auditoría local antes de incorporar colaboradores

Para activar el hook en una copia local:

```bash
python -m pip install pre-commit
pre-commit install
pre-commit run --all-files
```

El repositorio incluye Gitleaks como workflow de CI y hook de pre-commit. Al revisar el estado de GitHub Actions, los jobs de este workflow terminaban antes de obtener un runner (sin pasos ejecutados ni logs); por eso el análisis automático todavía no está validado. Mientras se resuelve la asignación de runners, el propietario debe ejecutar el script local, que revisa el historial completo y el .env que existe en su Mac. Ese archivo local no está disponible desde GitHub.

Desde la raíz del repositorio, ejecutar la auditoría preparada. Escanea todos los commits alcanzables y los archivos actuales, incluidos los .env ignorados por Git. No hace falta compartir el Docker Engine con nadie:

```bash
bash scripts/auditar_secretos.sh
```

El script usa la imagen oficial de Gitleaks y no guarda un informe con valores detectados. Si aparece una detección, no pegues el secreto en un issue o chat. Primero revocá/rotá la credencial con su proveedor, revisá su actividad y después decidí si hace falta limpiar el historial. Eliminar el archivo de un commit nuevo no invalida la credencial ni elimina su copia de commits anteriores.

### Privacidad del email de los commits

En el historial actual hay commits cuyo metadato de autor/committer contiene una dirección de correo personal. Cualquier colaborador que tenga acceso al repositorio puede verla en los commits. Cambiar el email para commits futuros no modifica ese historial anterior.

Para los próximos commits:

1. En GitHub, abrí **Settings → Emails** y activá **Keep my email addresses private**. Copiá de esa misma pantalla tu dirección noreply; no la inventes ni uses la de otra cuenta.
2. En el repositorio local, ejecutá:

```bash
git config --local user.email "TU_DIRECCION_ID+USUARIO@users.noreply.github.com"
git config --local user.useConfigOnly true
git config --local user.email
```

3. En GitHub, activá también el bloqueo de pushes desde línea de comandos que expongan el correo personal, si aparece disponible en esa pantalla.

GitHub indica que los commits anteriores conservan su email histórico incluso después de cambiar la configuración. No reescribí el historial: cambia los SHA, puede romper clones existentes y requiere coordinar con todo el equipo. [Documentación oficial sobre email de commits](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address).

`mobile/android/app/debug.keystore` es el keystore de **debug** usado por el build de desarrollo con la contraseña estándar de Android. No es una clave de firma release. La firma release se toma de credenciales EAS o de propiedades locales `MYAPP_UPLOAD_*`; nunca reutilices el debug keystore para publicar la aplicación.

## Respuesta ante una exposición

1. Revocar/rotar el secreto en el proveedor que lo emitió; borrar el archivo del último commit no invalida el secreto.
2. Revisar logs de acceso y actividad del proveedor.
3. Si estuvo en Git, limpiar el historial solo después de revocar el secreto y coordinar el cambio con todo el equipo.
4. Si se compartió el Docker Engine de la Mac, asumir que los archivos y secretos accesibles a tu usuario pudieron quedar expuestos; rotar las credenciales afectadas y revisar el equipo.

## Diagnóstico de GitHub Actions

Los últimos jobs de validación y Gitleaks aparecen fallidos sin runner asignado y sin pasos ejecutados. Eso no permite distinguir desde la API si Actions está deshabilitado, si existe una política de acciones restrictiva, si hay una restricción de cuenta o si GitHub no está asignando runners por otro motivo.

Revisá en **Settings → Actions → General**:
- que GitHub Actions esté habilitado para este repositorio;
- que la política permita las acciones requeridas por los workflows, incluidas las acciones de GitHub;
- si hay una política de la cuenta/organización que sobrescribe la configuración.

Si GitHub muestra que Actions está deshabilitado por una restricción de cuenta administrada por GitHub, la configuración del repositorio no lo reactiva; corresponde contactar a GitHub Support. No marques checks como obligatorios mientras no tengan ejecuciones exitosas. [Guía oficial de configuración de Actions](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository).

## Protección de la rama `main`

La rama fue verificada como **no protegida**. No pude activar la regla desde la conexión GitHub disponible. Además, GitHub limita las reglas de protección y rulesets en repositorios privados a planes Pro, Team o Enterprise; en GitHub Free están disponibles para repositorios públicos. No hagas público este repositorio para resolverlo.

Cuando el plan del repositorio lo permita, ir a **Settings → Rules → Rulesets → New branch ruleset** y crear una regla activa para `main` con:
- exigir Pull Request antes de integrar;
- exigir al menos una aprobación de otra persona;
- exigir resolución de conversaciones;
- bloquear force-push y eliminación de `main`;
- activar status checks obligatorios solo después de que los workflows hayan ejecutado correctamente.

El estado de checks debe configurarse después de resolver la asignación de runners de GitHub Actions; no marques como obligatorio un check que todavía no haya podido ejecutarse.

## Checklist de incorporación

- [ ] Invitación individual a GitHub con permiso mínimo y 2FA.
- [ ] Workflow de Gitleaks con al menos una ejecución exitosa; hasta entonces ejecutar `bash scripts/auditar_secretos.sh` antes de incorporar el equipo.
- [ ] Pre-commit instalado en cada equipo (`python -m pip install pre-commit` y `pre-commit install`).
- [ ] `main` protegida con PR, aprobación y checks obligatorios.
- [ ] Sin acceso al Docker Engine ni a la sesión de la Mac propietaria.
- [ ] Sin SSH, acceso Docker ni credenciales de PostgreSQL para colaboradores.
- [ ] API central accesible exclusivamente por HTTPS.
- [ ] Una sola base de desarrollo/QA aislada, con datos sintéticos.
- [ ] Migraciones ejecutadas por el mantenedor desde el servidor central.
- [ ] Variables `EXPO_PUBLIC_API_BASE_URL` y `VITE_API_PROXY_TARGET` apuntan a la API compartida.
- [ ] Sin secretos productivos ni credenciales personales.
- [ ] Backups automáticos y procedimiento de restauración probado.
