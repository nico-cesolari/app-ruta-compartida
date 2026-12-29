// Archivo: mobile/src/presentation/utils/ConstruirSolicitudPublicarViaje.ts
import type { Evento } from '../../modules/eventos';
import type { LocalidadArgentina } from '../../modules/localidades';
import type { CrearViaje, TipoVehiculo } from '../../modules/viajes';
import type { TipoExtremoPublicacion } from './ValidarPublicacionViaje';
import { crearLayoutAsientosPorVehiculo } from '../components/asientos/ModeloSelectorAsientos';

export type MetodoPagoViaje =
  | 'efectivo'
  | 'transferencia'
  | 'mercadopago';

export interface DatosPublicacionViaje {
  fechaDia: string;
  horaSalida: string;
  origenTipo: TipoExtremoPublicacion;
  destinoTipo: TipoExtremoPublicacion;
  origenLocalidad: LocalidadArgentina | null;
  destinoLocalidad: LocalidadArgentina | null;
  origenDireccion?: string;
  destinoDireccion?: string;
  coordenadasRuta?: {
    origenLatitud: number;
    origenLongitud: number;
    destinoLatitud: number;
    destinoLongitud: number;
  } | null;
  origenEvento: Evento | null;
  destinoEvento: Evento | null;
  tipoVehiculo: TipoVehiculo;
  vehiculoId?: string | null;
  asientos: string;
  asientosNoDisponibles: string[];
  asientosOcupadosConductor: string[];
  precio: string;
  monedaCodigo?: string;
  monedaDecimales?: number;
  descripcion: string;
  aceptaPaquetes: boolean;
  aceptaEquipaje: boolean;
  aceptaMascotas: boolean;
  condicionesMascotas: string;
  aceptaBebes: boolean;
  condicionesBebes: string;
  metodosPagoSeleccionados: MetodoPagoViaje[];
  paradas: string[];
  fechasSeleccionadas?: string[];
  reservaAutomatica?: boolean;
  rutaPolyline?: string | null;
}

function nombrePuntoPublicacion(
  localidad: LocalidadArgentina | null,
  direccion?: string,
): string | undefined {
  if (!localidad) return undefined;
  const nombre = localidad.etiqueta?.trim() || localidad.nombre;
  return direccion?.trim() ? `${nombre} · ${direccion.trim()}` : localidad.nombre;
}

/** Traduce el borrador de UI al contrato que recibe el backend. */
export function construirSolicitudPublicarViaje(
  datos: DatosPublicacionViaje,
): CrearViaje {
  const cantidad = Number(datos.asientos);
  const precio = Number(datos.precio);
  const idsPasajeros = new Set(
    crearLayoutAsientosPorVehiculo(cantidad, datos.tipoVehiculo)
      .filter(asiento => asiento.rol === 'pasajero')
      .map(asiento => asiento.id),
  );

  return {
    tipo_vehiculo: datos.tipoVehiculo,
    vehiculo_id: datos.vehiculoId ?? undefined,
    fecha_salida: `${datos.fechaDia}T${datos.horaSalida}:00-03:00`,
    origen_tipo: datos.origenTipo,
    origen: datos.origenTipo === 'lugar' ? nombrePuntoPublicacion(datos.origenLocalidad, datos.origenDireccion) : undefined,
    origen_evento_id: datos.origenTipo === 'evento' ? datos.origenEvento?.id : undefined,
    destino_tipo: datos.destinoTipo,
    destino: datos.destinoTipo === 'lugar' ? nombrePuntoPublicacion(datos.destinoLocalidad, datos.destinoDireccion) : undefined,
    destino_evento_id: datos.destinoTipo === 'evento' ? datos.destinoEvento?.id : undefined,
    asientos_totales: cantidad,
    asientos_no_disponibles: datos.asientosNoDisponibles.filter(id => idsPasajeros.has(id)),
    asientos_ocupados_conductor: datos.asientosOcupadosConductor.filter(id => idsPasajeros.has(id) && !datos.asientosNoDisponibles.includes(id)),
    precio_por_asiento: precio,
    moneda_codigo: datos.monedaCodigo,
    descripcion: datos.descripcion.trim(),
    acepta_paquetes: datos.aceptaPaquetes,
    acepta_equipaje: datos.aceptaEquipaje,
    acepta_mascotas: datos.aceptaMascotas,
    condiciones_mascotas: datos.aceptaMascotas ? datos.condicionesMascotas.trim() : '',
    acepta_bebes: datos.aceptaBebes,
    condiciones_bebes: datos.aceptaBebes ? datos.condicionesBebes.trim() : '',
    metodos_pago: datos.metodosPagoSeleccionados,
    paradas: datos.paradas,
    reserva_automatica: Boolean(datos.reservaAutomatica),
    polyline_ruta: datos.rutaPolyline ?? undefined,
    origen_latitud: datos.origenTipo === 'lugar'
      ? datos.coordenadasRuta?.origenLatitud ?? datos.origenLocalidad?.latitud
      : undefined,
    origen_longitud: datos.origenTipo === 'lugar'
      ? datos.coordenadasRuta?.origenLongitud ?? datos.origenLocalidad?.longitud
      : undefined,
    destino_latitud: datos.destinoTipo === 'lugar'
      ? datos.coordenadasRuta?.destinoLatitud ?? datos.destinoLocalidad?.latitud
      : undefined,
    destino_longitud: datos.destinoTipo === 'lugar'
      ? datos.coordenadasRuta?.destinoLongitud ?? datos.destinoLocalidad?.longitud
      : undefined,
  };
}
