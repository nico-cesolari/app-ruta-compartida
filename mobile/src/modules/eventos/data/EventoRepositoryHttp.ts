// Archivo: mobile/src/modules/eventos/data/EventoRepositoryHttp.ts
import type { ViajesApi, EventoDto, EventoViajesDto, ViajeDto } from '../../../data/datasources/ViajesApi';
import type { DetalleEvento, Evento, NuevoEvento, ViajeDeEvento } from '../domain/Evento';
import type { EventoRepository } from '../domain/EventoRepository';

function mapearEvento(dto: EventoDto): Evento {
  return {
    id: dto.id,
    nombre: dto.nombre,
    ubicacion: dto.ubicacion,
    fechaInicio: dto.fecha_inicio ?? null,
    descripcion: dto.descripcion,
    imagenUrl: dto.imagen_url ?? null,
    icono: dto.icono ?? null,
    esDemo: dto.es_demo,
  };
}

function mapearViaje(dto: ViajeDto & { sentido_evento: 'IDA' | 'VUELTA' }): ViajeDeEvento {
  return {
    id: dto.id,
    sentido: dto.sentido_evento,
    precioPorAsiento: dto.precio_por_asiento,
    origen: dto.origen,
    destino: dto.destino,
    fechaSalida: dto.fecha_salida || dto.fecha_salida_local || '',
    asientosDisponibles: dto.asientos_disponibles,
    conductorNombre: dto.conductor_nombre,
  };
}

/** Adaptador HTTP. El resto del cliente trabaja exclusivamente con modelos del módulo. */
export class EventoRepositoryHttp implements EventoRepository {
  constructor(private readonly api: ViajesApi) {}

  async listar(busqueda?: string): Promise<Evento[]> {
    const eventos = await this.api.obtenerEventos(busqueda);
    return eventos.map(mapearEvento);
  }

  async obtenerDetalle(eventoId: string): Promise<DetalleEvento> {
    const detalle: EventoViajesDto = await this.api.obtenerViajesDeEvento(eventoId);
    return {
      evento: mapearEvento(detalle.evento),
      viajes: detalle.viajes.map(mapearViaje),
    };
  }

  async crear(evento: NuevoEvento): Promise<Evento> {
    const creado = await this.api.crearEvento({
      nombre: evento.nombre,
      ubicacion: evento.ubicacion,
      fecha_inicio: evento.fechaInicio,
      descripcion: evento.descripcion,
      imagen_url: evento.imagenUrl,
      icono: evento.icono,
    });
    return mapearEvento(creado);
  }
}
