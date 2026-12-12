// Archivo: mobile/src/presentation/components/IconoVehiculo.tsx
/** Representa cada categoría de transporte con una silueta reconocible. */
import React from 'react';
import type { TipoVehiculo } from '../../data/datasources/ViajesApi';
import { Icono } from './Icono';

export type NombreIconoVehiculo = 'car-front' | 'bus-front';

/** Devuelve el icono semánticamente más cercano a la categoría publicada. */
export function obtenerNombreIconoVehiculo(tipo?: TipoVehiculo | null): NombreIconoVehiculo {
  return tipo === 'colectivo' ? 'bus-front' : 'car-front';
}

interface Props {
  tipo?: TipoVehiculo | null;
  tamano?: number;
  color?: string;
}

/** Usa un auto frontal en autos y utilitarios, y un frente de bus en colectivos. */
export function IconoVehiculo({ tipo, tamano = 24, color }: Props) {
  return <Icono nombre={obtenerNombreIconoVehiculo(tipo)} tamano={tamano} color={color} />;
}
