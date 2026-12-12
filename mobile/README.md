<!-- Archivo: mobile/README.md -->
# Cliente móvil de Ruta Compartida

`mobile/` es la raíz única de la aplicación Expo/React Native. iOS y Android comparten el mismo código JavaScript/TypeScript, `package.json`, `package-lock.json`, Babel, Metro, Jest, TypeScript y ESLint.

## Documentación técnica

- [Arquitectura móvil](../docs/arquitectura/arquitectura-movil.md)
- [Autenticación Google en Android e iOS](../docs/mobile/autenticacion-google-android-ios.md)
- [Notificaciones push](../docs/mobile/notificaciones-push.md)

## Estructura

- `App.tsx`, `index.js` y `app.json`: entrada y configuración Expo común.
- `src/`: presentación, dominio, datos, DI y utilidades compartidas.
- `__tests__/` y `__mocks__/`: pruebas y mocks compartidos.
- `ios/`: proyecto Xcode, CocoaPods, recursos y código nativo Swift.
- `android/`: proyecto Gradle, recursos y módulos nativos Kotlin.
- `package.json` y `package-lock.json`: única fuente de dependencias JS.
- `metro.config.js`, `babel.config.js`, `jest.config.js` y `tsconfig.json`: una configuración para ambas plataformas.

## Desarrollo con Docker

Desde la raíz del repositorio:

```bash
./preparar_entorno.sh
./iniciar_todo.sh --seed
```

El servicio `expo-dev-client` monta únicamente esta carpeta y mantiene una sola instalación de `node_modules` en el volumen Docker `ruta-compartida-dependencias-mobile-v1`. El flujo de autenticación nativa requiere que el Development Client correspondiente ya esté compilado e instalado.

## Instalación local y comandos

Para trabajar fuera de Docker:

```bash
cd mobile
npm install
npm run start
npm run typecheck
npm run lint
npm test
```

Para generar builds nativos con el entorno local configurado:

```bash
npm run ios
npm run android
```

La configuración `app.json` y `app.config.js` conserva permisos compartidos y genera los plugins nativos, Universal Links y Android App Links según el ambiente. Los módulos nativos viven en `ios/` y `android/`, pero no mantienen copias de las dependencias JavaScript. Google Identity y los enlaces asociados requieren `npx expo prebuild` y una nueva compilación después de cambiar su configuración.

## Google Maps en Android

La vista de mapa de Android necesita una clave de Google Maps SDK for Android. Configurá `GOOGLE_MAPS_API_KEY` antes de compilar (variable de entorno o propiedad de Gradle). En Docker, declarala en el `.env` de la raíz; para builds EAS, cargala en el entorno de compilación correspondiente. Restringila en Google Cloud al paquete y a las firmas de la aplicación.

La clave se incorpora al manifiesto nativo durante el build. Después de configurarla o cambiarla, volvé a compilar e instalar el Development Client/la app Android; reiniciar Metro o recargar JavaScript no actualiza ese valor nativo.
