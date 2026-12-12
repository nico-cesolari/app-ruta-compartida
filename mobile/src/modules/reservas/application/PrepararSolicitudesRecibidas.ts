// Archivo: mobile/src/modules/reservas/application/PrepararSolicitudesRecibidas.ts
import { normalizarTextoBusqueda } from '../../../core/utils/texto';

/**
 * Reglas de consulta para las solicitudes que recibe un conductor.
 * Mantiene búsqueda, estados visibles y contadores fuera de la pantalla.
 */
export type FiltroSolicitudesRecibidas = 'pendientes' | 'confirmadas' | 'cerradas';

export interface PasajeroSolicitudBuscable {
  nombre_completo?: string | null;
  nombre?: string | null;
  apellido?: string | null;
  metodo_pago?: string | null;
}

export interface SolicitudRecibidaFiltrable {
  estado: string;
  viaje_id?: string | null;
  pasajero_nombre?: string | null;
  viajeResumen?: string | null;
  conductor_nombre?: string | null;
  punto_encuentro?: string | null;
  pasajeros?: readonly PasajeroSolicitudBuscable[] | null;
  metodo_pago?: string | null;
  viaja_con_mascota?: boolean | null;
  detalle_mascotas?: string | null;
  viaja_con_bebe?: boolean | null;
  detalle_bebes?: string | null;
}

export interface ResultadoSolicitudesRecibidas<TSolicitud> {
  coincidentes: TSolicitud[];
  filtradas: TSolicitud[];
  conteos: {
    pendientes: number;
    confirmadas: number;
    cerradas: number;
  };
}

/** Descarta filas nulas o sin estado antes de aplicar filtros y contadores. */
function solicitudValida<T extends SolicitudRecibidaFiltrable>(
  solicitud: T | null | undefined,
): solicitud is T {
  return Boolean(
    solicitud
    && typeof solicitud === 'object'
    && typeof solicitud.estado === 'string',
  );
}

function metodoPagoVisible(metodo: string | null | undefined): string {
  const normalizado = metodo?.trim().toLocaleLowerCase('es-AR') ?? '';
  if (normalizado === 'mercadopago') return 'Mercado Pago';
  if (normalizado === 'efectivo') return 'Efectivo';
  if (normalizado === 'transferencia') return 'Transferencia';
  return normalizado;
}

/** Reúne los datos útiles de la solicitud sin alterar el objeto recibido. */
function camposBusquedaSolicitud(solicitud: SolicitudRecibidaFiltrable): string[] {
  const pasajeros = (solicitud.pasajeros ?? []).flatMap(pasajero => [
    pasajero.nombre_completo,
    [pasajero.nombre, pasajero.apellido].filter(Boolean).join(' '),
    pasajero.metodo_pago,
    metodoPagoVisible(pasajero.metodo_pago),
  ]);
  return [
    solicitud.pasajero_nombre,
    solicitud.viajeResumen,
    solicitud.conductor_nombre,
    solicitud.punto_encuentro,
    solicitud.metodo_pago,
    metodoPagoVisible(solicitud.metodo_pago),
    ...pasajeros,
    solicitud.viaja_con_mascota ? 'mascota' : '',
    solicitud.detalle_mascotas,
    solicitud.viaja_con_bebe ? 'bebé bebe sillita' : '',
    solicitud.detalle_bebes,
  ].filter((valor): valor is string => typeof valor === 'string' && valor.trim().length > 0);
}

/**
 * Cada palabra escrita debe aparecer en alguno de los datos indexados.
 * Así se encuentran solicitudes aunque se busque nombre + localidad,
 * o un pasajero declarado + punto de encuentro, en distinto orden.
 */
function coincideBusquedaSolicitud(solicitud: SolicitudRecibidaFiltrable, busqueda: string): boolean {
  const consulta = normalizarTextoBusqueda(busqueda);
  if (!consulta) return true;
  const terminos = consulta.split(/\s+/).filter(Boolean);
  const textoSolicitud = normalizarTextoBusqueda(camposBusquedaSolicitud(solicitud).join(' '));
  return terminos.every(termino => textoSolicitud.includes(termino));
}

/** Aplica recorrido, búsqueda y categoría en una pasada y calcula contadores sobre el conjunto válido. */
export function prepararSolicitudesRecibidas<TSolicitud extends SolicitudRecibidaFiltrable>(
  solicitudes: readonly (TSolicitud | null | undefined)[],
  busqueda: string,
  filtro: FiltroSolicitudesRecibidas,
  viajeId?: string | null,
): ResultadoSolicitudesRecibidas<TSolicitud> {
  const solicitudesValidas = solicitudes
    .filter(solicitudValida)
    .filter(solicitud => !viajeId || solicitud.viaje_id === viajeId);
  const coincidentes = solicitudesValidas.filter(solicitud =>
    coincideBusquedaSolicitud(solicitud, busqueda),
  );

  const filtradas = coincidentes.filter(solicitud => {
    if (filtro === 'pendientes') return solicitud.estado === 'pendiente';
    if (filtro === 'confirmadas') return solicitud.estado === 'aceptada';
    return solicitud.estado === 'rechazada' || solicitud.estado === 'cancelada';
  });

  return {
    coincidentes,
    filtradas,
    conteos: {
      pendientes: solicitudesValidas.filter(s => s.estado === 'pendiente').length,
      confirmadas: solicitudesValidas.filter(s => s.estado === 'aceptada').length,
      cerradas: solicitudesValidas.filter(s => s.estado === 'rechazada' || s.estado === 'cancelada').length,
    },
  };
}
