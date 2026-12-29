// Archivo: mobile/src/modules/viajes/domain/FiltrosViaje.ts
/**
 * Criterios de búsqueda de viajes y filtros polimórficos del dominio.
 *
 * Cada regla conoce cómo evaluar un viaje mediante cumpleFiltro().
 * La composición no necesita conocer el tipo concreto de cada filtro.
 */
import type { Ride } from './Ride';

// Se reutiliza en todos los viajes; crear Intl.DateTimeFormat en cada evaluación
// repetía el mismo trabajo al aplicar el filtro sobre listas paginadas.
const FORMATEADOR_HORA_ARGENTINA = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'America/Argentina/Cordoba',
  hour: '2-digit',
  hourCycle: 'h23',
});

export interface FiltrosViaje {
  fecha?: string;
  desde?: string;
  hasta?: string;
  origen?: string;
  destino?: string;
  evento?: string;
  /** Se aplican en el servidor antes de generar cada página. */
  asientos_minimos?: number;
  franja_horaria?: FranjaHorarioSalida;
  tipo_vehiculo?: TipoVehiculoFiltro;
  acepta_mascotas?: boolean;
  acepta_paquetes?: boolean;
}

export interface FiltroViajePolimorfico {
  cumpleFiltro(viaje: Ride): boolean;
}

export type FranjaHorarioSalida = 'manana' | 'tarde' | 'noche';
export type TipoVehiculoFiltro = 'auto' | 'colectivo' | 'trafic' | 'camion';


export class FiltroAsientosDisponibles implements FiltroViajePolimorfico {
  constructor(private readonly minimo: number) {}

  cumpleFiltro(viaje: Ride): boolean {
    return viaje.asientosLibres >= Math.max(1, this.minimo);
  }
}

export class FiltroPrecioMaximo implements FiltroViajePolimorfico {
  constructor(private readonly maximo: number) {}

  cumpleFiltro(viaje: Ride): boolean {
    return !Number.isFinite(this.maximo) || viaje.precio <= this.maximo;
  }
}

/** Conserva viajes cuyo horario local pertenece a la franja solicitada. */
export class FiltroFranjaHorario implements FiltroViajePolimorfico {
  constructor(private readonly franja: FranjaHorarioSalida) {}

  cumpleFiltro(viaje: Ride): boolean {
    if (!viaje.fechaSalidaISO) return false;
    const fechaSalida = new Date(viaje.fechaSalidaISO);
    if (!Number.isFinite(fechaSalida.getTime())) return false;
    // La franja se interpreta siempre en Argentina, independientemente de la zona del dispositivo.
    const horaLocal = FORMATEADOR_HORA_ARGENTINA.format(fechaSalida);
    const hora = Number(horaLocal);
    if (!Number.isFinite(hora)) return false;

    if (this.franja === 'manana') return hora >= 5 && hora < 12;
    if (this.franja === 'tarde') return hora >= 12 && hora < 19;
    return hora >= 19 || hora < 5;
  }
}

/** Filtra por el tipo de vehículo declarado al publicar el viaje. */
export class FiltroTipoVehiculo implements FiltroViajePolimorfico {
  constructor(private readonly tipo: TipoVehiculoFiltro) {}

  cumpleFiltro(viaje: Ride): boolean {
    return viaje.tipoVehiculo === this.tipo;
  }
}

/** Muestra solo viajes que informan explícitamente que aceptan mascotas. */
export class FiltroAceptaMascotas implements FiltroViajePolimorfico {
  cumpleFiltro(viaje: Ride): boolean {
    return viaje.aceptaMascotas === true;
  }
}

/** Muestra solo viajes que aceptan el envío de paquetes. */
export class FiltroAceptaPaquetes implements FiltroViajePolimorfico {
  cumpleFiltro(viaje: Ride): boolean {
    return viaje.aceptaPaquetes === true;
  }
}

export function aplicarFiltrosPolimorficos(
  viajes: Ride[],
  filtros: FiltroViajePolimorfico[],
): Ride[] {
  return viajes.filter(viaje => filtros.every(filtro => filtro.cumpleFiltro(viaje)));
}
