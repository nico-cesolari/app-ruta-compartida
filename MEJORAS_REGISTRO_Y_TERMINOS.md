# Mejoras del registro: navegación entre pasos y aceptación legal

Este paquete contiene únicamente los archivos modificados para el flujo de registro de Ruta Compartida.

## Archivos incluidos

- `mobile/src/presentation/navigation/NavegadorAplicacion.tsx`
  - Conserva en memoria los datos personales y el borrador de correo/contraseña/confirmación/aceptación.
  - Permite volver del paso de correo al paso de datos personales y regresar sin perder lo escrito.
- `mobile/src/presentation/screens/PantallaCompletarDatos.tsx`
  - Restaura nombres, apellidos y fecha al volver al primer paso.
- `mobile/src/presentation/screens/PantallaCorreo.tsx`
  - Desde verificación vuelve al formulario de correo; desde el formulario vuelve a datos personales.
  - El botón Atrás físico de Android sigue el mismo recorrido.
- `mobile/src/presentation/hooks/useFormularioCorreo.ts`
  - Inicializa el formulario desde el borrador que conserva el navegador.
- `mobile/src/presentation/components/auth/TerminosCheck.tsx`
  - Presenta una sola casilla con el texto conjunto y dos enlaces independientes dentro de la frase.
- `mobile/src/core/config/EnlacesLegales.ts`
  - Resuelve enlaces HTTPS configurados.
- `mobile/app.config.js`
  - Expone las URLs legales como `extra.enlacesLegales`.

## Aplicar

Extraé el ZIP desde la raíz del repositorio, para que se sobrescriban las mismas rutas:

```bash
cd ~/Proyectos/app-ruta-compartida
unzip -o ~/Downloads/mejoras-registro-y-terminos.zip
```

Reiniciá Metro para que Expo vuelva a leer `app.config.js`:

```bash
cd mobile
npx expo start --go --lan --port 9000
```

## URLs legales

El repositorio recibido no contiene URLs públicas publicadas para los documentos legales. Por eso no se inventaron direcciones.

Si ya publicaste los documentos en tu dominio, creá `mobile/.env.local` con sus URLs HTTPS reales:

```dotenv
EXPO_PUBLIC_TERMINOS_URL=https://TU-DOMINIO-REAL/terminos
EXPO_PUBLIC_PRIVACIDAD_URL=https://TU-DOMINIO-REAL/privacidad
```

Reemplazá los ejemplos por las direcciones reales. Si las variables quedan ausentes o no son HTTPS, los enlaces abren el contenido correspondiente que ya existe en `TerminosModal.tsx` dentro de la aplicación.

## Comportamiento de navegación

1. Paso de datos personales → continuar → correo y contraseña.
2. Correo y contraseña → continuar → verificación.
3. Verificación → volver → correo y contraseña, conservando los campos.
4. Correo y contraseña → volver → datos personales, conservando nombres, apellidos y fecha.
5. Al continuar otra vez, se restaura el borrador de correo, contraseña, confirmación y checkbox.

En iOS se utiliza el botón de volver del encabezado. En Android también se intercepta el botón Atrás del sistema en `CorreoScreen`.

## Alcance de la aceptación legal

La casilla única es obligatoria en la interfaz antes de enviar el registro. El contrato actual del backend `POST /auth/register` no recibe ni persiste la versión y fecha/hora de aceptación. Este cambio visual no debe interpretarse como un registro probatorio de consentimiento en el servidor; para eso se necesita ampliar el contrato y la persistencia del backend en una tarea separada.
