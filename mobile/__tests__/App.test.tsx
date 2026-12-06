/**
 * Archivo: mobile/__tests__/App.test.tsx
 * Responsabilidad: Verifica el comportamiento de «app.test».
 * Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
 * Principio SOLID: SRP: un escenario observable por prueba.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
// Archivo: mobile/__tests__/App.test.tsx
// Prueba de montaje del punto de entrada y sus providers globales.

// El smoke test no ejecuta animaciones nativas: solo necesita los contenedores visuales.
jest.mock('react-native-reanimated', () => {
  const Native = jest.requireActual('react-native');
  const entrada = {
    delay: () => entrada,
    duration: () => entrada,
    springify: () => entrada,
    damping: () => entrada,
  };
  return {
    __esModule: true,
    default: { View: Native.View },
    FadeInDown: entrada,
  };
});

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

// En el smoke test, SafeAreaProvider conserva a sus hijos sin depender de
// mediciones de ventanas nativas que no existen en Jest.
jest.mock('react-native-safe-area-context', () => {
  const ReactNative = jest.requireActual('react');
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) =>
      ReactNative.createElement(ReactNative.Fragment, null, children),
    SafeAreaView: ({ children }: { children: React.ReactNode }) =>
      ReactNative.createElement(ReactNative.Fragment, null, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

// Aislamos la navegación: las pantallas integran SDK nativos (mapas, GPS,
// captura y compartir), que se prueban por separado y no forman parte de este smoke test.
jest.mock('../src/presentation/navigation/NavegadorAplicacion', () => {
  // No importar componentes reales de React Native: este smoke test no necesita
  // módulos nativos y el preset puede resolver Text hacia interfaces privadas.
  const React = jest.requireActual('react');

  return {
    AppNavigator: () =>
      React.createElement(React.Fragment, null, 'Navegación de prueba'),
  };
});

test('renderiza la app y sus providers globales', async () => {
  const referenciaRenderer: { current: ReactTestRenderer.ReactTestRenderer | null } = {
    current: null,
  };

  await ReactTestRenderer.act(async () => {
    referenciaRenderer.current = ReactTestRenderer.create(<App />);
  });

  // React 19 confirma el montaje al terminar act: recién acá debe consultarse el árbol.
  const renderizado = referenciaRenderer.current;
  expect(renderizado).not.toBeNull();
  if (renderizado === null) return;
  expect(renderizado.toJSON()).not.toBeNull();
});
