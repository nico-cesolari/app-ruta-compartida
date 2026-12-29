// Archivo: mobile/src/presentation/components/AlertaBuscarAutoSvg.tsx
import React, { useEffect, useState } from 'react';
import { Asset } from 'expo-asset';
import { SvgCssUri } from 'react-native-svg/css';

const moduloSvg = require('../../assets/alerta-buscar-auto.svg');
const assetSvg = typeof moduloSvg === 'number'
  ? Asset.fromModule(moduloSvg)
  : null;

interface Props {
  width?: number;
  height?: number;
}

export function AlertaBuscarAutoSvg({
  width = 18,
  height = 18,
}: Props) {
  const [uri, setUri] = useState<string | null>(
    assetSvg?.localUri ?? assetSvg?.uri ?? null,
  );

  useEffect(() => {
    if (!assetSvg) return;

    let vigente = true;

    assetSvg.downloadAsync()
      .then(asset => {
        if (vigente) {
          setUri(asset.localUri ?? asset.uri);
        }
      })
      .catch(() => {
        if (vigente) {
          setUri(assetSvg.uri);
        }
      });

    return () => {
      vigente = false;
    };
  }, []);

  if (!uri) return null;

  return (
    <SvgCssUri
      uri={uri}
      width={width}
      height={height}
    />
  );
}