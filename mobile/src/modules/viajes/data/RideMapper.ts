// Archivo: mobile/src/modules/viajes/data/RideMapper.ts
// ¿Para qué sirve? Convierte los DTO de viajes en entidades que utiliza la aplicación.
// ¿Qué hace? Normaliza fechas, pagos, asientos y metadatos de eventos sin inventar datos ausentes.

/**
 * Adaptador entre los DTO de la API y la entidad de dominio Ride.
 * Centraliza la normalización de fechas, pagos, asientos y metadatos de eventos.
 */
import type { Ride } from '../domain/Ride';
import type { EventoDto, ViajeDto } from './dto/ViajesDtos';

/** Acepta únicamente números finitos y evita propagar NaN o infinitos al dominio. */
function numeroFinito(valor: unknown, fallback: number): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : fallback;
}

/** Normaliza cantidades enteras que nunca pueden ser negativas. */
function cantidadNoNegativa(valor: unknown, fallback = 0): number {
  return Math.max(0, Math.floor(numeroFinito(valor, fallback)));
}

/** Formatea una fecha de salida para mostrarla en una tarjeta de viaje. */
function fechaLegible(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  const dia = fecha.toLocaleDateString('es-AR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    timeZone: 'America/Argentina/Cordoba',
  }).replace(/[.,]/g, '');
  const hora = fecha.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Argentina/Cordoba',
  });
  return `${dia} · ${hora}`;
}

/** Convierte un viaje de la API en la entidad utilizada por la interfaz. */
export function mapearViaje(
  d: ViajeDto,
  eventosPorId: ReadonlyMap<string, EventoDto> = new Map(),
): Ride {
  // fecha_salida_local es solo YYYY-MM-DD y sirve para filtros; para hora y cuenta regresiva priorizamos el timestamp real.
  const fechaSalida = d.fecha_salida || d.fecha_salida_local || undefined;
  const metodosPago = Array.isArray(d.metodos_pago) && d.metodos_pago.length > 0
    ? d.metodos_pago
    : d.metodo_pago ? [d.metodo_pago] : ['efectivo'];
  const eventoOrigen = d.origen_evento_id ? eventosPorId.get(d.origen_evento_id) : undefined;
  const eventoDestino = d.destino_evento_id ? eventosPorId.get(d.destino_evento_id) : undefined;
  return {
    id: d.id,
    conductor: d.conductor_nombre || 'Conductor',
    conductorId: d.conductor_id,
    conductorFoto: d.conductor_foto,
    conductorVerificado: Boolean(d.conductor_verificado),
    conductorViajes: cantidadNoNegativa(d.conductor_viajes),
    vehiculoMarcaModelo: d.vehiculo_marca_modelo,
    tipoVehiculo: d.tipo_vehiculo ?? null,
    vehiculoAnio: d.vehiculo_anio,
    vehiculoColor: d.vehiculo_color,
    vehiculoVersion: d.vehiculo_version,
    vehiculoFoto: d.vehiculo_foto,
    vehiculoPatente: d.vehiculo_patente,
    metodoPago: d.metodo_pago ?? metodosPago[0] ?? null,
    metodosPago,
    layoutAsientos: d.layout_asientos ?? undefined,
    asientosOcupados: d.asientos_ocupados ?? [],
    asientosOcupadosConductor: d.asientos_ocupados_conductor ?? [],
    asientosNoDisponibles: d.asientos_no_disponibles ?? [],
    asientosReservados: d.asientos_reservados ?? [],
    asientosReservadosPendientes: d.asientos_reservados_pendientes ?? [],
    asientosBloqueados: d.asientos_bloqueados ?? d.asientos_ocupados ?? [],
    origen: d.origen,
    destino: d.destino,
    paradas: Array.isArray(d.paradas) ? d.paradas.filter((parada): parada is string => typeof parada === 'string') : [],
    salida: fechaSalida ? fechaLegible(fechaSalida) : 'Fecha pendiente',
    fechaSalidaISO: fechaSalida,
    duracionMinutos: d.duracion_minutos == null || !Number.isFinite(d.duracion_minutos) || d.duracion_minutos <= 0 ? null : Math.floor(d.duracion_minutos),
    estado: d.estado,
    asientosLibres: cantidadNoNegativa(d.asientos_disponibles),
    asientosTotales: cantidadNoNegativa(d.asientos_totales),
    precio: Math.max(0, numeroFinito(d.precio_por_asiento, 0)),
    monedaCodigo: d.moneda_codigo ?? 'ARS',
    monedaSimbolo: d.moneda_simbolo,
    monedaDecimales: d.moneda_decimales == null || !Number.isFinite(d.moneda_decimales) ? undefined : Math.max(0, Math.min(4, Math.floor(d.moneda_decimales))),
    precioEnvio: d.precio_envio == null ? null : Math.max(0, numeroFinito(d.precio_envio, 0)),
    aceptaPaquetes: Boolean(d.acepta_paquetes),
    aceptaEquipaje: d.acepta_equipaje == null ? undefined : Boolean(d.acepta_equipaje),
    // Si el backend todavía no informa una política, no la presentamos como un rechazo.
    aceptaMascotas: d.acepta_mascotas == null ? undefined : Boolean(d.acepta_mascotas),
    condicionesMascotas: d.condiciones_mascotas ?? null,
    aceptaBebes: d.acepta_bebes == null ? undefined : Boolean(d.acepta_bebes),
    condicionesBebes: d.condiciones_bebes ?? null,
    valoracion: Math.max(0, Math.min(5, numeroFinito(d.valoracion, 0))),
    esDemo: d.es_demo,
    origenTipo: d.origen_tipo,
    destinoTipo: d.destino_tipo,
    origenEventoUbicacion: d.origen_evento_ubicacion ?? eventoOrigen?.ubicacion ?? null,
    destinoEventoUbicacion: d.destino_evento_ubicacion ?? eventoDestino?.ubicacion ?? null,
    origenEventoNombre: eventoOrigen?.nombre ?? (d.origen_tipo === 'evento' ? d.origen : null),
    destinoEventoNombre: eventoDestino?.nombre ?? (d.destino_tipo === 'evento' ? d.destino : null),
    origenEventoIcono: eventoOrigen?.icono ?? d.origen_evento_icono ?? null,
    destinoEventoIcono: eventoDestino?.icono ?? d.destino_evento_icono ?? null,
    descripcion: d.descripcion,
    origenLatitud: d.origen_latitud,
    origenLongitud: d.origen_longitud,
    destinoLatitud: d.destino_latitud,
    destinoLongitud: d.destino_longitud,
  };
}
