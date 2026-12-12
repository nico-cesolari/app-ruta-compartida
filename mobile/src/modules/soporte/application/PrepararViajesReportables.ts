// Archivo: mobile/src/modules/soporte/application/PrepararViajesReportables.ts
import type { ViajeReportable } from '../domain/AyudaSoporte';

/** Elimina duplicados y prioriza los recorridos más recientes para reportar. */
export function prepararViajesReportables(viajes: ViajeReportable[]): ViajeReportable[] {
  return viajes
    .filter(viaje => viaje.id)
    .filter((viaje, indice, lista) => (
      lista.findIndex(otro => otro.id === viaje.id && otro.rol === viaje.rol) === indice
    ))
    .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
    .slice(0, 20);
}
