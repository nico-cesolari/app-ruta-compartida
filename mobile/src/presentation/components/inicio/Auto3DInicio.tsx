// Archivo: mobile/src/presentation/components/inicio/Auto3DInicio.tsx
import React, { Suspense, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Asset } from 'expo-asset';
import { Canvas, useLoader } from '@react-three/fiber/native';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { colors } from '../../../core/theme/theme';
import { CarSilhouette } from '../AutoSilueta';

const MODELO_AUTO = require('../../../assets/auto-low-poly.glb');

/**
 * La entrada nativa de @react-three/fiber publica una declaración CanvasProps
 * compartida que no refleja todos los props aceptados por su Canvas RN.
 * Este adaptador deja explícitos los únicos props que usamos desde la app.
 */
interface CanvasNativoProps {
  camera: { position: [number, number, number]; fov: number };
  frameloop: 'demand';
  dpr: number;
  gl: { alpha: boolean; antialias: boolean };
  children?: React.ReactNode;
}

const CanvasNativo = Canvas as unknown as React.ComponentType<CanvasNativoProps>;

function ModeloAuto({ uri }: { uri: string }) {
  const modelo = useLoader(GLTFLoader, uri);
  return (
    <primitive
      object={modelo.scene}
      scale={1.12}
      position={[0, -0.28, 0]}
      rotation={[0, -0.55, 0]}
    />
  );
}

/** Presenta el modelo local del auto en una escena estática de bajo consumo. */
export function Auto3DInicio() {
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    void Asset.fromModule(MODELO_AUTO).downloadAsync()
      .then(asset => {
        if (vigente) setUri(asset.localUri ?? asset.uri);
      })
      .catch(() => {
        // La silueta vectorial permanece visible si el dispositivo no puede cargar el GLB.
      });
    return () => {
      vigente = false;
    };
  }, []);

  return (
    <View style={styles.contenedor} accessible={false}>
      <CarSilhouette
        width={134}
        height={47}
        backgroundColor={colors.primarySoft}
      />
      {uri ? (
        <View style={StyleSheet.absoluteFill}>
          <CanvasNativo
            camera={{ position: [3.6, 2.2, 4.4], fov: 38 }}
            frameloop="demand"
            dpr={1}
            gl={{ alpha: true, antialias: true }}
          >
            <ambientLight intensity={1.55} />
            <directionalLight position={[4, 5, 4]} intensity={2.1} />
            <Suspense fallback={null}>
              <ModeloAuto uri={uri} />
            </Suspense>
          </CanvasNativo>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    width: 142,
    height: 98,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
