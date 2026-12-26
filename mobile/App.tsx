// Archivo: mobile/App.tsx
// Punto de entrada: registra providers globales y el estado visual de la app.

import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import './src/core/location/ChatLocationTask';
// Apaga servicios GPS de viaje heredados; el seguimiento actual funciona solo en primer plano.
import './src/core/location/SeguimientoViajeTask';

import { AuthProvider } from './src/presentation/context/AuthContext';
import { TemaProvider, useTema } from './src/presentation/context/TemaContext';
import { IdiomaProvider } from './src/presentation/context/IdiomaContext';
import { AppNavigator } from './src/presentation/navigation/NavegadorAplicacion';
import { ErrorBoundaryAplicacion } from './src/presentation/components/errors/ErrorBoundaryAplicacion';
import { useFonts } from '@expo-google-fonts/montserrat/useFonts';
import { Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat/800ExtraBold';

import {
  EntradaProvider,
  useEntradaSplash,
} from './src/presentation/components/auth/Entrada';

// Evita que Expo oculte el splash antes de cargar los recursos iniciales.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Gestiona los recursos iniciales y habilita las animaciones al ocultar el splash. */
function ContenidoApp() {
  const { oscuro } = useTema();
  const { marcarSplashOculto } = useEntradaSplash();

  const [fuentesCargadas, errorFuentes] = useFonts({
    Montserrat_800ExtraBold,
  });

  // Oculta el splash cuando las fuentes están disponibles e inicia las entradas.
  useEffect(() => {
    if (!fuentesCargadas && !errorFuentes) return;

    let activo = true;

    async function ocultarSplash() {
      try {
        await SplashScreen.hideAsync();
      } finally {
        if (activo) {
          marcarSplashOculto();
        }
      }
    }

    void ocultarSplash();

    return () => {
      activo = false;
    };
  }, [fuentesCargadas, errorFuentes, marcarSplashOculto]);

  return (
    <>
      <StatusBar barStyle={oscuro ? 'light-content' : 'dark-content'} />

      <AuthProvider>
        <AppNavigator />
      </AuthProvider>
    </>
  );
}

/** Mantiene tema, autenticación y animaciones disponibles en toda la navegación. */
export default function App() {
  return (
    <SafeAreaProvider>
      <ErrorBoundaryAplicacion>
        <IdiomaProvider>
          <TemaProvider>
            <EntradaProvider>
              <ContenidoApp />
            </EntradaProvider>
          </TemaProvider>
        </IdiomaProvider>
      </ErrorBoundaryAplicacion>
    </SafeAreaProvider>
  );
}
