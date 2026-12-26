// Archivo: mobile/src/presentation/components/atajos/configuracionAtajos.ts
import type { NombreIcono } from '../Icono';

export type ModoAtajos = 'pasajero' | 'conductor';

export type IdAtajo =
  | 'buscar-viaje'
  | 'mi-viaje'
  | 'mis-paquetes'
  | 'conductor'
  | 'habilitar-conductor'
  | 'mis-documentos'
  | 'mis-vehiculos'
  | 'metodos-cobro'
  | 'metodos-pago'
  | 'mis-reservas'
  | 'alertas-ruta'
  | 'eventos'
  | 'mensajes'
  | 'invitar-amigos'
  | 'ayuda'
  | 'publicar-viaje'
  | 'mis-viajes'
  | 'solicitudes'
  | 'cobrar-qr'
  | 'asientos'
  | 'seguimiento'
  | 'cobros-ganancias'
  | 'repetir-ultimo-viaje'
  | 'viajes-recurrentes'
  | 'mis-calificaciones'
  | 'verificacion-perfil'
  | 'contactos-confianza'
  | 'compartir-viaje'
  | 'historial'
  | 'notificaciones'
  | 'configuracion'
  | 'idioma';

export interface ConfiguracionAtajo {
  id: IdAtajo;
  etiqueta: string;
  icono: NombreIcono;
  destino: string;
  modosPermitidos: ModoAtajos[];
  visiblePorDefecto: boolean;
  condicion?: 'reserva-por-pagar' | 'viaje-proximo' | 'viaje-en-curso';
  requiereBackend?: boolean;
}

const AMBOS_MODOS: ModoAtajos[] = ['pasajero', 'conductor'];

export const CATALOGO_ATAJOS: Record<IdAtajo, ConfiguracionAtajo> = {
  'buscar-viaje': {
    id: 'buscar-viaje', etiqueta: 'Buscar viaje', icono: 'search',
    destino: 'viajes/buscador', modosPermitidos: ['pasajero'], visiblePorDefecto: true,
  },
  'mi-viaje': {
    id: 'mi-viaje', etiqueta: 'Mi viaje', icono: 'navigation',
    destino: 'viajes/seguimiento', modosPermitidos: ['pasajero'], visiblePorDefecto: false,
    condicion: 'viaje-en-curso',
  },
  'mis-reservas': {
    id: 'mis-reservas', etiqueta: 'Mis reservas', icono: 'calendar',
    destino: 'reservas/mias', modosPermitidos: ['pasajero'], visiblePorDefecto: true,
  },
  'alertas-ruta': {
    id: 'alertas-ruta', etiqueta: 'Alertas de viaje', icono: 'bell',
    destino: 'viajes/crear-alerta', modosPermitidos: ['pasajero'], visiblePorDefecto: true,
    requiereBackend: true,
  },
  eventos: {
    id: 'eventos', etiqueta: 'Eventos', icono: 'music',
    destino: 'eventos', modosPermitidos: ['pasajero'], visiblePorDefecto: true,
  },
  'mis-paquetes': {
    id: 'mis-paquetes', etiqueta: 'Mis paquetes', icono: 'package',
    destino: 'paquetes', modosPermitidos: ['pasajero'], visiblePorDefecto: false,
  },
  conductor: {
    id: 'conductor', etiqueta: 'Conductor', icono: 'user-check',
    destino: 'habilitacion-conductor', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: false,
  },
  'habilitar-conductor': {
    id: 'habilitar-conductor', etiqueta: 'Habilitar conductor', icono: 'user-check',
    destino: 'habilitacion-conductor', modosPermitidos: ['pasajero'], visiblePorDefecto: true,
  },
  'mis-documentos': {
    id: 'mis-documentos', etiqueta: 'Mis documentos', icono: 'file-text',
    destino: 'documentos', modosPermitidos: ['conductor'], visiblePorDefecto: true,
  },
  mensajes: {
    id: 'mensajes', etiqueta: 'Mensajes', icono: 'message-circle',
    destino: 'mensajes', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: true,
  },
  'invitar-amigos': {
    id: 'invitar-amigos', etiqueta: 'Invitar amigos', icono: 'users',
    destino: 'amigos', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: true,
  },
  ayuda: {
    id: 'ayuda', etiqueta: 'Ayuda', icono: 'help-circle',
    destino: 'soporte', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: true,
  },
  'publicar-viaje': {
    id: 'publicar-viaje', etiqueta: 'Publicar viaje', icono: 'plus-circle',
    destino: 'viajes/publicar', modosPermitidos: ['conductor'], visiblePorDefecto: true,
  },
  'mis-viajes': {
    id: 'mis-viajes', etiqueta: 'Mis viajes', icono: 'navigation',
    destino: 'viajes/mis-viajes', modosPermitidos: ['conductor'], visiblePorDefecto: true,
  },
  'mis-vehiculos': {
    id: 'mis-vehiculos', etiqueta: 'Mis vehículos', icono: 'car-front',
    destino: 'vehiculos', modosPermitidos: ['conductor'], visiblePorDefecto: true,
  },
  solicitudes: {
    id: 'solicitudes', etiqueta: 'Solicitudes', icono: 'inbox',
    destino: 'reservas/recibidas', modosPermitidos: ['conductor'], visiblePorDefecto: true,
  },
  'cobrar-qr': {
    id: 'cobrar-qr', etiqueta: 'Cobrar con QR', icono: 'maximize',
    destino: 'pagos/cobro', modosPermitidos: ['conductor'], visiblePorDefecto: true,
    condicion: 'viaje-proximo',
  },
  'metodos-cobro': {
    id: 'metodos-cobro', etiqueta: 'Métodos de cobro', icono: 'credit-card',
    destino: 'pagos/metodos-cobro', modosPermitidos: ['conductor'], visiblePorDefecto: true,
  },
  'metodos-pago': {
    id: 'metodos-pago', etiqueta: 'Métodos de pago', icono: 'credit-card',
    destino: 'pagos/metodos-pago', modosPermitidos: ['pasajero'], visiblePorDefecto: true,
  },
  asientos: {
    id: 'asientos', etiqueta: 'Asientos', icono: 'grid',
    destino: 'viajes/mis-viajes', modosPermitidos: ['conductor'], visiblePorDefecto: true,
  },
  seguimiento: {
    id: 'seguimiento', etiqueta: 'Seguimiento', icono: 'map-pin',
    destino: 'viajes/seguimiento', modosPermitidos: ['conductor'], visiblePorDefecto: true,
    condicion: 'viaje-en-curso', requiereBackend: true,
  },
  'cobros-ganancias': {
    id: 'cobros-ganancias', etiqueta: 'Ganancias', icono: 'dollar-sign',
    destino: 'pagos/cobro', modosPermitidos: ['conductor'], visiblePorDefecto: true,
  },
  'repetir-ultimo-viaje': {
    id: 'repetir-ultimo-viaje', etiqueta: 'Repetir viaje', icono: 'repeat',
    destino: 'viajes/repetir-ultimo', modosPermitidos: ['conductor'], visiblePorDefecto: false,
    requiereBackend: true,
  },
  'viajes-recurrentes': {
    id: 'viajes-recurrentes', etiqueta: 'Viajes recurrentes', icono: 'calendar',
    destino: 'viajes/recurrentes', modosPermitidos: ['conductor'], visiblePorDefecto: false,
    requiereBackend: true,
  },
  'mis-calificaciones': {
    id: 'mis-calificaciones', etiqueta: 'Mis calificaciones', icono: 'star',
    destino: 'actividades/calificaciones', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: false,
  },
  'verificacion-perfil': {
    id: 'verificacion-perfil', etiqueta: 'Verificación', icono: 'shield',
    destino: 'perfil/verificacion', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: false,
  },
  'contactos-confianza': {
    id: 'contactos-confianza', etiqueta: 'Contactos', icono: 'users',
    destino: 'perfil/contactos-confianza', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: false,
    requiereBackend: true,
  },
  'compartir-viaje': {
    id: 'compartir-viaje', etiqueta: 'Compartir viaje', icono: 'share-2',
    destino: 'viajes/compartir-en-vivo', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: false,
    condicion: 'viaje-en-curso', requiereBackend: true,
  },
  historial: {
    id: 'historial', etiqueta: 'Mi actividad', icono: 'activity',
    destino: 'actividades', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: true,
  },
  notificaciones: {
    id: 'notificaciones', etiqueta: 'Notificaciones', icono: 'bell',
    destino: 'notificaciones', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: false,
  },
  configuracion: {
    id: 'configuracion', etiqueta: 'Configuración', icono: 'settings',
    destino: 'configuracion', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: false,
  },
  idioma: {
    id: 'idioma', etiqueta: 'Idioma', icono: 'globe',
    destino: 'configuracion/idioma', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: false,
  },
};

export const ATAJOS_POR_MODO: Record<ModoAtajos, IdAtajo[]> = {
  pasajero: ['alertas-ruta', 'metodos-pago', 'historial', 'habilitar-conductor'],
  conductor: ['mis-vehiculos', 'mis-documentos', 'metodos-cobro', 'historial'],
};

// Estos destinos pertenecen a acciones principales o secciones propias de cada viaje.
// Se conservan en el catálogo para reconocer preferencias antiguas, pero no se ofrecen como atajos.
const ATAJOS_RESERVADOS_EN_OTRAS_SECCIONES: IdAtajo[] = [
  'buscar-viaje', 'eventos', 'mi-viaje', 'mis-reservas',
  'mensajes', 'mis-viajes',
  'mis-paquetes', 'conductor',
  'invitar-amigos', 'ayuda', 'cobros-ganancias', 'mis-calificaciones',
  'verificacion-perfil', 'contactos-confianza', 'compartir-viaje',
  'notificaciones', 'configuracion', 'idioma',
  'repetir-ultimo-viaje', 'viajes-recurrentes',
  'publicar-viaje', 'asientos', 'cobrar-qr', 'seguimiento', 'solicitudes'
];

export const MAXIMO_ATAJOS = 10;

// Catálogo recuperable: permite volver a agregar cualquier atajo válido que el usuario quite.
// Se normaliza aquí para que nunca pueda ofrecer pestañas principales ni acciones reservadas.
export const CATALOGO_EXTRA_POR_MODO: Record<ModoAtajos, IdAtajo[]> = {
  pasajero: normalizarAtajos(ATAJOS_POR_MODO.pasajero, 'pasajero'),
  conductor: normalizarAtajos(ATAJOS_POR_MODO.conductor, 'conductor'),
};

/** La nueva organización reemplaza los accesos anteriores por el orden definido para cada rol. */
export function migrarAtajosGuardados(_ids: string[], modo: ModoAtajos): IdAtajo[] {
  return [...ATAJOS_POR_MODO[modo]];
}

/** Oculta la invitación a habilitar conductor cuando la cuenta ya tiene ese rol. */
export function filtrarAtajosPorEstadoRol(
  ids: IdAtajo[],
  mostrarHabilitarConductor: boolean,
): IdAtajo[] {
  return mostrarHabilitarConductor
    ? ids
    : ids.filter(id => id !== 'habilitar-conductor');
}

export function normalizarAtajos(ids: string[], modo: ModoAtajos): IdAtajo[] {
  const permitidos = new Set<IdAtajo>();
  return ids.reduce<IdAtajo[]>((resultado, valor) => {
    if (
      Object.prototype.hasOwnProperty.call(CATALOGO_ATAJOS, valor)
      && CATALOGO_ATAJOS[valor as IdAtajo].modosPermitidos.includes(modo)
      && !ATAJOS_RESERVADOS_EN_OTRAS_SECCIONES.includes(valor as IdAtajo)
      && !permitidos.has(valor as IdAtajo)
      && resultado.length < MAXIMO_ATAJOS
    ) {
      const id = valor as IdAtajo;
      permitidos.add(id);
      resultado.push(id);
    }
    return resultado;
  }, []);
}