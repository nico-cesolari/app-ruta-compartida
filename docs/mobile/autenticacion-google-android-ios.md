<!-- Archivo: docs/mobile/autenticacion-google-android-ios.md -->
# Inicio de sesión con Google en Android e iOS

Ruta Compartida utiliza un proveedor nativo de Google. En Android se apoya en
**Credential Manager**; en iOS usa el SDK nativo de Google. El ID token se envía
al backend y allí se valida la firma, el emisor, la expiración y la audiencia.

Este módulo requiere Expo Development Client: no está incluido en Expo Go.
El proyecto sigue usando Expo, pero el flujo nativo se genera con prebuild.

## Google Cloud: clientes OAuth

Creá los tres clientes OAuth en **el mismo proyecto** de Google Cloud:

1. **Web application:** su Client ID se usa como `webClientId` en la app y como
   `GOOGLE_CLIENT_ID` en el backend. Es el identificador de servidor para el ID token.
2. **Android:** registrá el package exacto `com.nicocesolari.rutacompartida` y la huella SHA-1 del
   certificado que firma cada variante que vayas a probar. El cliente Android
   vincula package + certificado; no se copia en el código JavaScript.
3. **iOS:** registrá el Bundle ID exacto `com.nicocesolari.rutacompartida`. Su Client ID se configura
   como `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`; Expo agrega el esquema URL inverso.

Para Android registrá las huellas de los certificados de desarrollo y producción.
En EAS Build revisá las credenciales de Android. Para la versión de Play Store,
agregá también la huella del certificado **App signing key certificate** que
muestra Play Console (no confundirla con la upload key).

## Variables de entorno

En el `.env` de la raíz del proyecto:

```dotenv
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=...apps.googleusercontent.com
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=...apps.googleusercontent.com
```

En el mismo `.env` raíz:

```dotenv
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_ID_IOS=...apps.googleusercontent.com
```

`GOOGLE_CLIENT_ID` y `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` deben apuntar al mismo
cliente Web de Google. No agregues client secrets ni claves privadas al bundle
móvil. El Client ID de Android se registra en Google Cloud con package y SHA-1;
no se usa como `webClientId`.

## Generar e instalar el build de desarrollo

**Google no funciona dentro de Expo Go.** El SDK de este proyecto usa código
nativo; el botón solo puede completar el acceso desde la app Development Client
de Ruta Compartida. No alcanza con reiniciar Metro ni con actualizar JavaScript.

### iOS (incluye iPhone físico)

Desde la raíz del repositorio, este comando carga el `.env` raíz antes de
resolver `app.config.js`, aplica el esquema URL inverso del cliente OAuth iOS,
y compila e instala el Development Client:

```bash
backend/.venv/bin/python scripts/ejecutar_con_entorno.py .env bash -c '
  export EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID="${EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:-$GOOGLE_CLIENT_ID}"
  export EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID="${EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID:-$GOOGLE_CLIENT_ID_IOS}"
  export RUTA_COMPARTIDA_IOS_PERSONAL_TEAM=true
  cd mobile
  npx expo prebuild --platform ios
  npx expo run:ios --device --no-bundler
'
```

Conectá el iPhone por USB, aceptá el dispositivo en Xcode y completá la firma
con tu Personal Team. La variable de prueba desactiva en ese build
local las capacidades de Apple Sign-In, push remoto y Associated Domains, que
requieren una cuenta de pago; el acceso con Google permanece habilitado. El
botón Apple se oculta solo en esa instalación. EAS/producción conserva las
capacidades porque no define esa variable. El plugin genera el esquema URL
inverso de Google y el puente de retorno OAuth desde el Client ID iOS del
`.env`; por eso hay que ejecutar Prebuild antes de compilar. El comando
actualiza el proyecto iOS sin borrar la carpeta nativa.

### Android

Desde `mobile/`:

```bash
npx expo prebuild --platform android
npx expo run:android
```

O generá un APK de desarrollo con EAS:

```bash
eas build --profile development --platform android
```

Después de instalar el Development Client, iniciá API, worker y Metro con
`./iniciar_todo.sh` desde la raíz. Abrí el QR con **Ruta Compartida** (el
Development Client), no con Expo Go.

Después de cambiar un módulo nativo, plugins, package name, Bundle ID o
credenciales de firma, generá e instalá un nuevo build; reiniciar Metro u
over-the-air no incorpora código nativo nuevo.

## Diagnóstico de Android

Si Google no aparece o devuelve un error:

- Confirmá que abriste el Development Client, no Expo Go.
- Confirmá que el package siga siendo `com.nicocesolari.rutacompartida`.
- Verificá que la SHA-1 corresponda exactamente al APK instalado.
- Verificá que Web, Android e iOS OAuth pertenezcan al mismo proyecto Google.
- Asegurate de que el dispositivo tenga Google Play Services actualizado.
- Confirmá que el Web Client ID de la app coincida con `GOOGLE_CLIENT_ID` en backend.
- Si aparece `CREDENTIAL_PROVIDER_UNAVAILABLE` o `NoCredentialException`,
  revisá primero el cliente OAuth Android: package + SHA-1 del certificado
  exacto que firmó el APK instalado. No se corrige agregando el Client ID
  Android a `webClientId`.
- En el Development Client, buscá el prefijo `[GoogleAuth]` en la consola
  de Metro. El adaptador registra el código nativo y el diagnóstico de
  Credential Manager solo en desarrollo; no registra tokens de sesión.

Para consultar la huella del APK debug local de este repositorio, ejecutá
desde `mobile/`:

```bash
keytool -list -v -alias androiddebugkey \
  -keystore "android/app/debug.keystore" \
  -storepass android -keypass android
```

Ese keystore solo corresponde al build local debug. Para builds EAS, consultá
la credencial Android del perfil con `eas credentials` y registrá su SHA-1.
Para Play Store, agregá además la huella del **App signing key certificate**
de Play Console: Google valida el package y el certificado que firmó el APK
instalado, no el nombre del perfil de build.

Los builds `release` ya no usan el keystore debug. EAS inyecta sus credenciales
remotas durante la compilación; para compilar release localmente, configurá
las propiedades `MYAPP_UPLOAD_STORE_FILE`, `MYAPP_UPLOAD_STORE_PASSWORD`,
`MYAPP_UPLOAD_KEY_ALIAS` y `MYAPP_UPLOAD_KEY_PASSWORD` en
`~/.gradle/gradle.properties`. No las guardes en Git.

La configuración de certificados es propia de cada ambiente. No compartas
keystores, client secrets ni tokens de firma dentro del repositorio.


## Enlaces de recuperación (Universal Links / Android App Links)

El reset de contraseña usa el formato HTTPS
`https://TU_DOMINIO/auth/reset-password/TOKEN`. No se usa un esquema URI
personalizado para credenciales. Configurá el mismo hostname controlado en
`EXPO_PUBLIC_APP_LINK_DOMAIN` (sin protocolo ni barras), tanto al compilar
como al generar la configuración nativa. El backend recibe
`PASSWORD_RESET_URL=https://TU_DOMINIO/auth/reset-password`.

Después de configurar el dominio:

- iOS genera `applinks:TU_DOMINIO` en Associated Domains.
- Android genera un intent filter HTTPS verificado para
  `/auth/reset-password/`.
- Publicá en el dominio el archivo
  `/.well-known/apple-app-site-association` con el Team ID y Bundle ID reales.
- Publicá en `/.well-known/assetlinks.json` el package `com.nicocesolari.rutacompartida` y los
  fingerprints SHA-256 de los certificados de firma correctos (desarrollo y
  Play App Signing según corresponda).

Los archivos de asociación requieren identificadores de Apple Developer y
huellas reales de los certificados. No se pueden inventar ni generar desde el
repositorio. Hasta que ambos archivos respondan públicamente por HTTPS y se
reconstruya la app, el enlace abrirá la web en lugar de abrir la app; la web
deberá ofrecer una página segura que permita continuar el restablecimiento.
