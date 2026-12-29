// Archivo: mobile/src/presentation/hooks/useServiciosPublicarViaje.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptadores de persistencia para la creación de eventos y publicación de viajes. */
export function useServiciosPublicarViaje() {
  return useMemo(() => ({
    buscarViajes: (criterios: Parameters<typeof container.viajesApi.buscarViajes>[0]) =>
      container.viajesApi.buscarViajes(criterios),
    listarEventos: (busqueda?: string) => container.eventos.listar.ejecutar(busqueda),
    crearEvento: (datos: Parameters<typeof container.eventos.crear.ejecutar>[0]) =>
      container.eventos.crear.ejecutar(datos),
    publicarViaje: (datos: Parameters<typeof container.viajesApi.publicarViaje>[0]) =>
      container.viajesApi.publicarViaje(datos),
    publicarViajes: (lote: Parameters<typeof container.viajesApi.publicarViajes>[0]) =>
      container.viajesApi.publicarViajes(lote),
    obtenerRutasAlternativas: (datos: Parameters<typeof container.viajesApi.obtenerRutasAlternativas>[0]) =>
      container.viajesApi.obtenerRutasAlternativas(datos),
    obtenerConfiguracionMoneda: () => container.configuracionMoneda.obtener(),
    listarVehiculosConductor: () => container.viajesApi.listarVehiculosConductor(),
    buscarUbicacionesPublicacion: (consulta: string) => container.viajesApi.buscarUbicacionesPublicacion(consulta),
    obtenerDetalleUbicacionPublicacion: (placeId: string) => container.viajesApi.obtenerDetalleUbicacionPublicacion(placeId),
    obtenerUbicacionPorCoordenadasPublicacion: (latitud: number, longitud: number) =>
      container.viajesApi.obtenerUbicacionPorCoordenadasPublicacion(latitud, longitud),
  }), []);
}
