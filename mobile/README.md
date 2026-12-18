# Aplicación móvil de Ruta Compartida

`mobile/` contiene la única app cliente para iOS y Android. Está desarrollada con React Native + Expo y TypeScript.

## Estructura

- `App.tsx`, `index.js`, `app.json` y `app.config.js`: entrada y configuración de Expo.
- `src/`: presentación, dominio, aplicación, datos, dependencias y utilidades.
- `__tests__/` y `__mocks__/`: pruebas y mocks.
- `ios/` y `android/`: proyectos nativos requeridos por autenticación, mapas, permisos y Development Client.
- `package.json` y `package-lock.json`: dependencias JavaScript.

## Ejecución

La app depende de la API y el worker ubicados en `../backend`. Prepará e iniciá todo desde la raíz del proyecto:

```bash
cd ..
./preparar_entorno.sh
./iniciar_todo.sh
```

No hace falta Docker. La app usa la URL local detectada por el script. El archivo `.env` de la raíz es la única configuración compartida del proyecto; no crees archivos `.env` adicionales dentro de `mobile/` o `backend/`.

Para Google Sign-In necesitás **Ruta Compartida Development Client**, no Expo Go. Para cambios en plugins, permisos o identificadores nativos tenés que regenerar y recompilar el Development Client.

## Validaciones

Desde esta carpeta:

```bash
npm run typecheck
npm run lint
npm test -- --runInBand
npx expo-doctor
```

Para compilar en macOS:

```bash
npm run ios
```

Para Android:

```bash
npm run android
```
