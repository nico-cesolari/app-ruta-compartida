// Archivo: mobile/src/presentation/components/ModeloVehiculo2D.tsx
/**
 * Selector visual compacto del tipo de vehículo para un viaje publicado.
 * Reutiliza exactamente la silueta que se muestra en el mapa de seguimiento.
 */
import React from 'react';
import { SvgXml } from 'react-native-svg';
import type { TipoVehiculo } from '../../data/datasources/ViajesApi';
import { crearAutoMarcadorMapaSvg } from './AutoMarcadorMapa';

interface Props {
  tipo: TipoVehiculo;
  tamano?: number;
  color?: string | null;
}

export function ModeloVehiculo2D({ tipo, tamano = 64, color = 'Blanco' }: Props) {
  return (
    <SvgXml
      xml={crearAutoMarcadorMapaSvg(color, tipo)}
      width={tamano}
      height={tamano}
    />
  );
}
