/**
 * Archivo: mobile/App.tsx
 * Responsabilidad: Define configuración de herramientas («app»).
 * Diseño de sistemas: Configuración declarativa versionada.
 * Principio SOLID: SRP: un objetivo de configuración por archivo.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
// Archivo: mobile/App.tsx
// Punto de entrada: registra providers globales y el estado visual de la app.

import React from 'react';
// Registra la tarea antes de montar la navegación para que sobreviva al cambio de pantalla.
import './src/core/location/ChatLocationTask';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/presentation/context/AuthContext';
import { TemaProvider, useTema } from './src/presentation/context/TemaContext';
import { IdiomaProvider } from './src/presentation/context/IdiomaContext';
import { AppNavigator } from './src/presentation/navigation/NavegadorAplicacion';
import { ErrorBoundaryAplicacion } from './src/presentation/components/errors/ErrorBoundaryAplicacion';
import { useFonts } from '@expo-google-fonts/montserrat/useFonts';
import { Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat/800ExtraBold';

function ContenidoApp() {
  const { oscuro } = useTema();
  useFonts({
    Montserrat_800ExtraBold,
  });
  return (
    <>
      <StatusBar barStyle={oscuro ? 'light-content' : 'dark-content'} />
      <AuthProvider>
        <AppNavigator />
      </AuthProvider>
    </>
  );
}

/** Mantiene tema y autenticación disponibles en toda la navegación. */
export default function App() {
  return (
    <SafeAreaProvider>
      <ErrorBoundaryAplicacion>
        <IdiomaProvider>
          <TemaProvider>
            <ContenidoApp />
          </TemaProvider>
        </IdiomaProvider>
      </ErrorBoundaryAplicacion>
    </SafeAreaProvider>
  );
}
