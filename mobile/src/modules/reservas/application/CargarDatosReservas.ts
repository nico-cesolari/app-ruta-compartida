// Archivo: mobile/src/modules/reservas/application/CargarDatosReservas.ts
/**
 * Carga los datos propios de la bandeja de reservas según los roles habilitados.
 * Los envíos y paquetes se consultan desde su módulo propietario.
 */
export interface ServiciosCargaReservas<
  TRol extends string,
  TViaje extends { id: string; origen: string; destino: string },
  TSolicitud extends { viaje_id: string },
  TDetalle,
> {
  obtenerRoles: () => Promise<TRol[]>;
  esConductor: (roles: TRol[]) => boolean;
  esPasajero: (roles: TRol[]) => boolean;
  obtenerMisViajes: () => Promise<TViaje[]>;
  obtenerMisSolicitudes: () => Promise<TSolicitud[]>;
  obtenerDetalleViaje: (viajeId: string) => Promise<TDetalle>;
  /** Consulta opcional por lote para evitar una petición HTTP por reserva. */
  obtenerDetallesViajes?: (viajeIds: string[]) => Promise<Record<string, TDetalle>>;
  obtenerSolicitudes: (viaje: TViaje) => Promise<TSolicitud[]>;
  /** Una sola lectura agrega las solicitudes de todos los viajes del conductor. */
  obtenerSolicitudesRecibidas?: () => Promise<TSolicitud[]>;
  resumenViaje: (viaje: TViaje) => string;
}

const MAX_CONSULTAS_SOLICITUDES_POR_LOTE = 4;

/**
 * Ejecuta lecturas independientes con concurrencia acotada.
 * Conserva el orden de entrada para no alterar el orden visible de los viajes.
 */
async function mapearConConcurrencia<T, R>(
  elementos: readonly T[],
  limite: number,
  procesar: (elemento: T) => Promise<R>,
): Promise<R[]> {
  const resultados = new Array<R>(elementos.length);
  let siguiente = 0;
  const trabajadores = Math.min(elementos.length, Math.max(1, Math.floor(limite)));

  await Promise.all(Array.from({ length: trabajadores }, async () => {
    while (true) {
      const indice = siguiente;
      siguiente += 1;
      if (indice >= elementos.length) return;
      resultados[indice] = await procesar(elementos[indice]);
    }
  }));

  return resultados;
}

export interface DatosReservas<
  TRol extends string,
  TViaje,
  TSolicitud extends { viaje_id: string },
  TDetalle,
> {
  roles: TRol[];
  viajesPropios: TViaje[];
  solicitudesPropias: TSolicitud[];
  detallesViajes: Record<string, TDetalle>;
  solicitudesRecibidas: (TSolicitud & { viajeResumen: string })[];
}

/** Descarta registros nulos o incompletos en el límite entre API y aplicación. */
function filtrarRegistros<T extends object>(
  registros: readonly (T | null | undefined)[] | null | undefined,
  validar: (registro: T) => boolean,
): T[] {
  if (!Array.isArray(registros)) return [];
  return registros.filter(
    (registro): registro is T => registro !== null && registro !== undefined && validar(registro),
  );
}

/** Comprueba las claves que necesita el enriquecimiento de viajes. */
function viajeValido<T extends { id: string; origen: string; destino: string }>(viaje: T): boolean {
  return typeof viaje.id === 'string'
    && viaje.id.trim().length > 0
    && typeof viaje.origen === 'string'
    && typeof viaje.destino === 'string';
}

/** Comprueba la clave de relación necesaria para asociar una solicitud con su viaje. */
function solicitudValida<T extends { viaje_id: string }>(solicitud: T): boolean {
  return typeof solicitud.viaje_id === 'string' && solicitud.viaje_id.trim().length > 0;
}

/** Carga datos por rol y tolera fallos parciales al enriquecer las solicitudes. */
export async function cargarDatosReservas<
  TRol extends string,
  TViaje extends { id: string; origen: string; destino: string },
  TSolicitud extends { viaje_id: string },
  TDetalle,
>(
  servicios: ServiciosCargaReservas<TRol, TViaje, TSolicitud, TDetalle>,
): Promise<DatosReservas<TRol, TViaje, TSolicitud, TDetalle>> {
  const roles = await servicios.obtenerRoles();
  const [viajesRespuesta, solicitudesRespuesta] = await Promise.all([
    servicios.esConductor(roles) ? servicios.obtenerMisViajes() : Promise.resolve([] as TViaje[]),
    servicios.esPasajero(roles) ? servicios.obtenerMisSolicitudes() : Promise.resolve([] as TSolicitud[]),
  ]);
  const viajesPropios = filtrarRegistros(viajesRespuesta, viajeValido);
  const solicitudesPropias = filtrarRegistros(solicitudesRespuesta, solicitudValida);

  const idsViajes = [...new Set(solicitudesPropias.map(solicitud => solicitud.viaje_id))];
  let detallesViajes: Record<string, TDetalle> = {};
  if (idsViajes.length > 0) {
    if (servicios.obtenerDetallesViajes) {
      // Una sola solicitud de red para todos los viajes citados por las reservas.
      try {
        detallesViajes = await servicios.obtenerDetallesViajes(idsViajes);
      } catch {
        // El resto de la bandeja sigue visible si falla el enriquecimiento secundario.
      }
    } else {
      // Compatibilidad temporal con adaptadores antiguos. El fallback también
      // limita la concurrencia para evitar ráfagas si recibe muchas reservas.
      const detalles = await mapearConConcurrencia(
        idsViajes,
        MAX_CONSULTAS_SOLICITUDES_POR_LOTE,
        async viajeId => {
          try {
            return [viajeId, await servicios.obtenerDetalleViaje(viajeId)] as [string, TDetalle];
          } catch {
            return null;
          }
        },
      );
      detallesViajes = Object.fromEntries(
        detalles.filter((detalle): detalle is [string, TDetalle] => detalle !== null),
      ) as Record<string, TDetalle>;
    }
  }

  let recibidas: (TSolicitud & { viajeResumen: string })[] = [];
  if (servicios.esConductor(roles)) {
    let cargadaPorLote = false;
    if (servicios.obtenerSolicitudesRecibidas) {
      try {
        const respuesta = await servicios.obtenerSolicitudesRecibidas();
        const viajesPorId = new Map<string, TViaje>(viajesPropios.map(viaje => [viaje.id, viaje] as const));
        recibidas = filtrarRegistros(respuesta, solicitudValida)
          // No se muestran relaciones que no pertenecen a los viajes recuperados del conductor.
          .filter(solicitud => viajesPorId.has(solicitud.viaje_id))
          .map(solicitud => {
            const viaje = viajesPorId.get(solicitud.viaje_id)!;
            return { ...solicitud, viajeResumen: servicios.resumenViaje(viaje) };
          });
        cargadaPorLote = true;
      } catch {
        // Compatibilidad: si el batch no está disponible, usamos el adaptador por viaje.
      }
    }

    if (!cargadaPorLote) {
      const solicitudesPorViaje = await mapearConConcurrencia<
        TViaje,
        (TSolicitud & { viajeResumen: string })[]
      >(
        viajesPropios,
        MAX_CONSULTAS_SOLICITUDES_POR_LOTE,
        async viaje => {
          try {
            const respuesta = await servicios.obtenerSolicitudes(viaje);
            const solicitudes = filtrarRegistros(respuesta, solicitudValida);
            const viajeResumen = servicios.resumenViaje(viaje);
            return solicitudes.map(solicitud => ({ ...solicitud, viajeResumen }));
          } catch {
            // Un viaje sin respuesta no debe ocultar las solicitudes de los demás.
            return [];
          }
        },
      );
      recibidas = solicitudesPorViaje.reduce<
        (TSolicitud & { viajeResumen: string })[]
      >((acumuladas, solicitudes) => {
        acumuladas.push(...solicitudes);
        return acumuladas;
      }, []);
    }
  }

  return {
    roles,
    viajesPropios,
    solicitudesPropias,
    detallesViajes,
    solicitudesRecibidas: recibidas,
  };
}
