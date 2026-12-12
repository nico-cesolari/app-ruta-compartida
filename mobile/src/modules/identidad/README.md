<!-- Archivo: mobile/src/modules/identidad/README.md -->
# Módulo Identidad

Identidad concentra el ciclo de vida de acceso a la cuenta: registro y confirmación
de correo, recuperación de contraseña, autenticación social, restauración de sesión
y cierre de sesión.

- `domain/`: User, Session, puertos y reglas puras de credenciales.
- `application/`: casos de uso sin React ni SDK de autenticación.
- `data/`: adaptador del backend, almacenamiento del token y proveedores Google/Apple.
- `index.ts`: contratos y operaciones públicas.

`di/container.ts` construye los adaptadores y casos de uso. El contexto global de
sesión permanece en presentación porque también coordina notificaciones push y
seguimientos de ubicación; se desacoplará cuando esos efectos tengan puertos propios.
Las rutas anteriores bajo `domain/` y `data/` quedan como fachadas de compatibilidad.

Identidad comparte proceso, bundle y raíz de composición con los demás módulos.
