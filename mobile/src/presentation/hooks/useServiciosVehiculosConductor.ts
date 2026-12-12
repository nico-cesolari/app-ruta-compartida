// Archivo: mobile/src/presentation/hooks/useServiciosVehiculosConductor.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptadores exclusivos para la administración de la flota del usuario. */
export function useServiciosVehiculosConductor() {
  return useMemo(() => ({
    listarVehiculosConductor: () => container.viajesApi.listarVehiculosConductor(),
    crearVehiculoConductor: (datos: Parameters<typeof container.viajesApi.crearVehiculoConductor>[0]) =>
      container.viajesApi.crearVehiculoConductor(datos),
    actualizarVehiculoConductor: (
      id: string, datos: Parameters<typeof container.viajesApi.actualizarVehiculoConductor>[1],
    ) => container.viajesApi.actualizarVehiculoConductor(id, datos),
    darDeBajaVehiculoConductor: (id: string) =>
      container.viajesApi.darDeBajaVehiculoConductor(id),
    reactivarVehiculoConductor: (id: string) =>
      container.viajesApi.reactivarVehiculoConductor(id),
    establecerVehiculoPrincipal: (id: string) =>
      container.viajesApi.establecerVehiculoPrincipal(id),
    elegirFoto: () => container.fotos.elegirFoto(),
  }), []);
}
