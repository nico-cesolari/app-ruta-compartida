// Archivo: mobile/src/data/datasources/viajesApi/endpoints/ViajesEndpoints.ts
import type { AuthorizedApi } from '../../AuthorizedApi';
import type * as DTO from '../dto';
import type { FiltrosViaje } from '../../../../domain/value-objects/FiltrosViaje';

function serializarFiltros(filtros: FiltrosViaje): string[] {
  return Object.entries(filtros).flatMap(([clave, valor]) => {
    if (valor === undefined || valor === null) return [];
    const texto = typeof valor === 'string' ? valor.trim() : String(valor);
    if (!texto) return [];
    return [`${encodeURIComponent(clave)}=${encodeURIComponent(texto)}`];
  });
}

export function crearViajesEndpoints(api: AuthorizedApi) {
  return {
    async crearSolicitudViaje(solicitud: {
      origen: string;
      destino: string;
      fecha_salida: string;
      hora_salida?: string | null;
      cantidad_pasajeros?: number;
      origen_latitud?: number | null;
      origen_longitud?: number | null;
      destino_latitud?: number | null;
      destino_longitud?: number | null;
      evento_id?: string | null;
    }): Promise<{
      id: string; origen: string; destino: string; fecha_salida: string;
      hora_salida?: string | null; cantidad_pasajeros?: number; codigo_compartir?: string | null;
      estado: string; creado: string; conductores_notificados?: number;
    }> {
      return api.post('/solicitudes-viaje', solicitud);
    },

    async obtenerSolicitudesViaje(modo?: 'pasajero' | 'conductor'): Promise<{ solicitudes: Array<{
      id: string; origen: string; destino: string; fecha_salida: string;
      hora_salida?: string | null; cantidad_pasajeros?: number; codigo_compartir?: string | null;
      estado: string; creado: string; pasajero_nombre?: string | null;
      evento_id?: string | null; evento_nombre?: string | null; evento_ubicacion?: string | null;
    }> }> {
      const ruta = modo ? `/solicitudes-viaje?modo=${modo}` : '/solicitudes-viaje';
      return api.get(ruta);
    },

    /** Cancela una alerta de ruta individual, conservando su historial. */
    cancelarSolicitudViaje(alertaId: string): Promise<{ ok: boolean; estado: string }> {
      return api.delete(`/solicitudes-viaje/${encodeURIComponent(alertaId)}`);
    },

    /** Crea o recupera el código corto persistente del viaje. */
    crearEnlaceCompartirViaje(viajeId: string): Promise<{ codigo: string }> {
      return api.post<{ codigo: string }>(
        `/viajes/${encodeURIComponent(viajeId)}/enlace-compartir`,
        {},
      );
    },

    /** Retira todas las alertas propias sin borrar los registros históricos. */
    limpiarSolicitudesViaje(): Promise<{ ok: boolean; retiradas: number }> {
      return api.delete('/solicitudes-viaje');
    },

    /** Recupera la ficha mínima de viajes publicados sin exigir que el destinatario tenga sesión. */
    async obtenerViajesCompartidosPublicos(ids: string[]): Promise<DTO.ViajeCompartidoPublicoDto[]> {
      const unicos = [...new Set(ids.map(id => id.trim()).filter(Boolean))].slice(0, 8);
      if (unicos.length === 0) return [];
      const parametros = unicos.map(id => `ids=${encodeURIComponent(id)}`).join('&');
      const respuesta = await api.getPublic<{ viajes: DTO.ViajeCompartidoPublicoDto[] }>(
        `/viajes/compartidos?${parametros}`,
      );
      return respuesta.viajes;
    },

    async buscarViajes(filtros: FiltrosViaje = {}, signal?: AbortSignal): Promise<DTO.ViajeDto[]> {
      const parametros = serializarFiltros(filtros);
      const ruta = `/viajes${parametros.length ? `?${parametros.join('&')}` : ''}`;
      const respuesta = signal
        ? await api.get<{ viajes: DTO.ViajeDto[] }>(ruta, { signal })
        : await api.get<{ viajes: DTO.ViajeDto[] }>(ruta);
      return respuesta.viajes;
    },

    /** Búsqueda pública paginada por cursor; evita descargar cientos de viajes de golpe. */
    async buscarViajesPagina(
      filtros: FiltrosViaje = {},
      cursor?: string | null,
      limite = 30,
      signal?: AbortSignal,
    ): Promise<{ viajes: DTO.ViajeDto[]; siguienteCursor: string | null }> {
      const cantidad = Number.isFinite(limite)
        ? Math.max(1, Math.min(200, Math.floor(limite)))
        : 30;
      const parametros = [`limit=${cantidad}`];
      parametros.push(...serializarFiltros(filtros));
      if (cursor) parametros.push(`cursor=${encodeURIComponent(cursor)}`);
      const ruta = `/viajes?${parametros.join('&')}`;
      const respuesta = signal
        ? await api.get<{
            viajes: DTO.ViajeDto[];
            siguiente_cursor?: string | null;
          }>(ruta, { signal })
        : await api.get<{
            viajes: DTO.ViajeDto[];
            siguiente_cursor?: string | null;
          }>(ruta);
      return {
        viajes: respuesta.viajes,
        siguienteCursor: respuesta.siguiente_cursor ?? null,
      };
    },

    async obtenerViajesDeEvento(eventoId: string): Promise<DTO.EventoViajesDto> {
      return api.get<DTO.EventoViajesDto>(`/eventos/${encodeURIComponent(eventoId)}/viajes`);
    },

    async obtenerEventos(buscar?: string, signal?: AbortSignal): Promise<DTO.EventoDto[]> {
      const ruta = buscar && buscar.trim()
        ? `/eventos?buscar=${encodeURIComponent(buscar.trim())}`
        : '/eventos';
      const respuesta = signal
        ? await api.get<{ eventos: DTO.EventoDto[] }>(ruta, { signal })
        : await api.get<{ eventos: DTO.EventoDto[] }>(ruta);
      return respuesta.eventos;
    },

    async crearEvento(evento: {
      nombre: string;
      ubicacion: string;
      fecha_inicio?: string;
      descripcion?: string;
      imagen_url?: string;
      icono?: string;
    }): Promise<DTO.EventoDto> {
      return api.post<DTO.EventoDto>('/eventos', evento);
    },

    iniciarSeguimientoViaje(
      viajeId: string,
      prevencion: DTO.ConfirmacionPrevencionViajeDto,
    ): Promise<{ activo: boolean; iniciado: string }> {
      return api.post(
        `/viajes/${encodeURIComponent(viajeId)}/seguimiento/iniciar`,
        prevencion,
      );
    },

    enviarUbicacionViaje(viajeId: string, ubicacion: {
      latitud: number;
      longitud: number;
      rumbo?: number | null;
      velocidad?: number | null;
      precision_m?: number | null;
    }): Promise<{ ok: boolean; actualizado?: string | null; eta_segundos?: number | null; distancia_restante_m?: number | null; polyline?: string | null; fuente_eta?: string }> {
      return api.post(`/viajes/${encodeURIComponent(viajeId)}/ubicacion`, ubicacion);
    },

    obtenerSeguimientoViaje(viajeId: string): Promise<DTO.SeguimientoViajeDto> {
      return api.get(`/viajes/${encodeURIComponent(viajeId)}/seguimiento`);
    },

    obtenerUbicacionViaje(viajeId: string): Promise<DTO.SeguimientoViajeDto> {
      return api.get(`/viajes/${encodeURIComponent(viajeId)}/ubicacion`);
    },

    finalizarViaje(viajeId: string): Promise<{ ok: boolean; estado: string }> {
      return api.post(`/viajes/${encodeURIComponent(viajeId)}/finalizar`, {});
    },

    async obtenerViaje(id: string): Promise<DTO.ViajeDto> {
      return api.get<DTO.ViajeDto>(`/viajes/${encodeURIComponent(id)}`);
    },

    async obtenerViajesPorIds(ids: string[]): Promise<Record<string, DTO.ViajeDto>> {
      const unicos = [...new Set(ids.map(id => id.trim()).filter(Boolean))];
      if (unicos.length === 0) return {};
      if (unicos.length > 100) {
        throw new Error('No se pueden consultar más de 100 viajes por lote.');
      }
      const parametros = unicos.map(id => `ids=${encodeURIComponent(id)}`).join('&');
      const respuesta = await api.get<{ viajes: Record<string, DTO.ViajeDto> }>(
        `/viajes/detalles?${parametros}`,
      );
      return respuesta.viajes;
    },

    async obtenerMisViajes(): Promise<DTO.ViajeDto[]> {
      const respuesta = await api.get<{ viajes: DTO.ViajeDto[] }>('/mis-viajes-conductor');
      return respuesta.viajes;
    },

    async obtenerMisViajesPagina(
      cursor?: string | null, limite = 30,
    ): Promise<{ viajes: DTO.ViajeDto[]; siguienteCursor: string | null }> {
      const cantidad = Number.isFinite(limite)
        ? Math.max(1, Math.min(100, Math.floor(limite)))
        : 30;
      const parametros = [`limit=${cantidad}`];
      if (cursor) parametros.push(`cursor=${encodeURIComponent(cursor)}`);
      const respuesta = await api.get<{
        viajes: DTO.ViajeDto[];
        siguiente_cursor?: string | null;
      }>(`/mis-viajes-conductor/pagina?${parametros.join('&')}`);
      return {
        viajes: respuesta.viajes,
        siguienteCursor: respuesta.siguiente_cursor ?? null,
      };
    },

    async publicarViaje(viaje: DTO.CrearViaje): Promise<DTO.ViajeDto> {
      return api.post<DTO.ViajeDto>('/viajes', viaje);
    },

    async publicarViajes(
      lote: { viaje: DTO.CrearViaje; fechas_salida: string[] },
    ): Promise<DTO.ViajeDto[]> {
      const respuesta = await api.post<{ viajes: DTO.ViajeDto[] }>('/viajes/lote', lote);
      return respuesta.viajes;
    },

    async obtenerRutasAlternativas(datos: {
      origen: { nombre: string; latitud?: number; longitud?: number };
      destino: { nombre: string; latitud?: number; longitud?: number };
    }): Promise<DTO.RutaAlternativaPublicacionDto[]> {
      const respuesta = await api.post<{ rutas: DTO.RutaAlternativaPublicacionDto[] }>(
        '/viajes/rutas/alternativas', datos,
      );
      return respuesta.rutas;
    },

    async buscarUbicacionesPublicacion(consulta: string): Promise<DTO.SugerenciaUbicacionPublicacionDto[]> {
      const texto = consulta.trim();
      if (texto.length < 3) return [];
      const respuesta = await api.get<{ sugerencias: DTO.SugerenciaUbicacionPublicacionDto[] }>(
        `/viajes/ubicaciones/autocompletar?consulta=${encodeURIComponent(texto)}`,
      );
      return respuesta.sugerencias;
    },

    async obtenerDetalleUbicacionPublicacion(placeId: string): Promise<DTO.UbicacionPublicacionDto> {
      const respuesta = await api.get<{ ubicacion: DTO.UbicacionPublicacionDto }>(
        `/viajes/ubicaciones/detalle?place_id=${encodeURIComponent(placeId)}`,
      );
      return respuesta.ubicacion;
    },

    async obtenerUbicacionPorCoordenadasPublicacion(
      latitud: number,
      longitud: number,
    ): Promise<DTO.UbicacionPublicacionDto> {
      const parametros = `latitud=${encodeURIComponent(String(latitud))}&longitud=${encodeURIComponent(String(longitud))}`;
      const respuesta = await api.get<{ ubicacion: DTO.UbicacionPublicacionDto }>(
        `/viajes/ubicaciones/reversa?${parametros}`,
      );
      return respuesta.ubicacion;
    },

    async actualizarAsientosViaje(
      viajeId: string,
      estado: { asientos_no_disponibles: string[]; asientos_ocupados_conductor: string[] },
    ): Promise<DTO.ViajeDto> {
      return api.put<DTO.ViajeDto>(`/viajes/${encodeURIComponent(viajeId)}/asientos`, estado);
    },

    async obtenerParadasViaje(viajeId: string): Promise<DTO.ParadaViajeDto[]> {
      const respuesta = await api.get<{ paradas: DTO.ParadaViajeDto[] }>(`/viajes/${encodeURIComponent(viajeId)}/paradas`);
      return respuesta.paradas;
    },

    agregarParadaViaje(viajeId: string, parada: { nombre: string; latitud?: number; longitud?: number }): Promise<DTO.ParadaViajeDto> {
      return api.post<DTO.ParadaViajeDto>(`/viajes/${encodeURIComponent(viajeId)}/paradas`, parada);
    },

    actualizarEstadoParada(viajeId: string, paradaId: string, estado: 'pendiente' | 'completada'): Promise<DTO.ParadaViajeDto> {
      return api.post<DTO.ParadaViajeDto>(
        `/viajes/${encodeURIComponent(viajeId)}/paradas/${encodeURIComponent(paradaId)}/estado`,
        { estado },
      );
    },

    eliminarParadaViaje(viajeId: string, paradaId: string): Promise<{ ok: boolean }> {
      return api.delete(`/viajes/${encodeURIComponent(viajeId)}/paradas/${encodeURIComponent(paradaId)}`);
    },

    cancelarViaje(viajeId: string): Promise<{ ok: boolean; estado: string }> {
      return api.post(`/viajes/${encodeURIComponent(viajeId)}/cancelar`, {});
    },
  };
}
