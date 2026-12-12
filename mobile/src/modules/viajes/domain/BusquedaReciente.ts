// Archivo: mobile/src/modules/viajes/domain/BusquedaReciente.ts
import type { Evento } from '../../eventos';
import type { LocalidadArgentina } from '../../localidades';

/** Criterios completos que permiten reconstruir una búsqueda reciente de viajes. */
export interface BusquedaReciente {
  origen: LocalidadArgentina;
  destino: LocalidadArgentina;
  fecha: string;
  desde: string;
  hasta: string;
  fechaManual?: boolean;
  evento: string;
  eventoElegido: Evento | null;
  asientosMinimos: string;
  precioMaximo: string;
}
