// Archivo: mobile/src/presentation/components/AutoSedanCenitalSvg.tsx
import React, { useEffect, useState } from 'react';
import { Asset } from 'expo-asset';
import { SvgCssUri } from 'react-native-svg/css';

// Metro entrega un ID numérico para los assets. Expo Asset lo resuelve a una URI local.
const moduloSvg = require('../../assets/auto-mapa.svg');
const assetSvg = typeof moduloSvg === 'number' ? Asset.fromModule(moduloSvg) : null;

interface Props {
  width?: number;
  height?: number;
  onLoad?: () => void;
}

/** Renderiza el SVG local como vector, sin convertirlo a PNG ni tratar su ID como componente. */
export function AutoSedanCenitalSvg({ width = 24, height = 48, onLoad }: Props) {
  const [uri, setUri] = useState<string | null>(assetSvg?.localUri ?? assetSvg?.uri ?? null);

  useEffect(() => {
    if (!assetSvg) return;
    let vigente = true;
    assetSvg.downloadAsync()
      .then(asset => {
        if (vigente) setUri(asset.localUri ?? asset.uri);
      })
      .catch(() => {
        if (vigente) setUri(assetSvg.uri);
      });
    return () => { vigente = false; };
  }, []);

  if (!uri) return null;

  return <SvgCssUri uri={uri} width={width} height={height} onLoad={onLoad} />;
}
