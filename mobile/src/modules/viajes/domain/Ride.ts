// Archivo: mobile/src/modules/viajes/domain/Ride.ts
// ¿Para qué sirve? Define la entidad de viaje que consume la aplicación.
// ¿Qué hace? Representa información de ruta, conductor, asientos y condiciones publicadas por el backend.

export interface LayoutAsiento {
  id: string;
  etiqueta: string;
  rol: 'conductor' | 'pasajero';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Ride {
  id: string;
  conductor: string;
  conductorId?: string;
  conductorFoto?: string | null;
  conductorVerificado?: boolean;
  conductorViajes?: number;
  vehiculoMarcaModelo?: string | null;
  tipoVehiculo?: 'auto' | 'colectivo' | 'trafic' | 'camion' | null;
  vehiculoAnio?: number | null;
  vehiculoColor?: string | null;
  /** Variante del vehículo congelada al publicar el viaje. */
  vehiculoVersion?: string | null;
  vehiculoFoto?: string | null;
  /** Patente del vehículo, cuando la informa el perfil del conductor. */
  vehiculoPatente?: string | null;
  /** Medio de pago asociado a la reserva, si el backend lo conoce. */
  metodoPago?: string | null;
  /** Métodos que el conductor acepta y entre los que el pasajero puede elegir. */
  metodosPago?: string[];
  layoutAsientos?: LayoutAsiento[];
  asientosOcupados?: string[];
  asientosOcupadosConductor?: string[];
  asientosNoDisponibles?: string[];
  asientosReservados?: string[];
  asientosReservadosPendientes?: string[];
  asientosBloqueados?: string[];
  /** Punto de encuentro confirmado para esta solicitud, si ya fue acordado. */
  puntoEncuentro?: string | null;
  origen: string;
  destino: string;
  /** Localidades intermedias en el orden real del recorrido. */
  paradas?: string[];
  salida: string;
  fechaSalidaISO?: string;
  /** Duración estimada de la ruta en minutos, si la informa la API. */
  duracionMinutos?: number | null;
  /** Estado publicado por el backend, para excluir viajes cancelados o terminados de resultados. */
  estado?: string;
  asientosLibres: number;
  /** Capacidad total de plazas publicadas, sin contar estados de ocupación. */
  asientosTotales?: number;
  precio: number;
  /** Código ISO de la moneda informada por el backend; ARS por compatibilidad. */
  monedaCodigo?: string;
  monedaSimbolo?: string;
  monedaDecimales?: number;
  aceptaPaquetes: boolean;
  aceptaEquipaje?: boolean;
  aceptaMascotas?: boolean;
  condicionesMascotas?: string | null;
  aceptaBebes?: boolean;
  condicionesBebes?: string | null;
  /** Precio opcional del envío de paquetes, si lo informa el backend. */
  precioEnvio?: number | null;
  valoracion: number;
  esDemo?: boolean | number;
  origenTipo?: 'lugar' | 'evento';
  destinoTipo?: 'lugar' | 'evento';
  /** Ubicación real del evento cuando el punto de la ruta es un evento. */
  origenEventoUbicacion?: string | null;
  destinoEventoUbicacion?: string | null;
  /** Nombre original del evento para mostrarlo como distintivo separado de la localidad. */
  origenEventoNombre?: string | null;
  destinoEventoNombre?: string | null;
  /** Ícono opcional del evento, normalizado por el backend si existe. */
  origenEventoIcono?: string | null;
  destinoEventoIcono?: string | null;
  descripcion?: string;
  origenLatitud?: number | null;
  origenLongitud?: number | null;
  destinoLatitud?: number | null;
  destinoLongitud?: number | null;
}
