// Archivo: mobile/src/presentation/components/atajos/configuracionAtajos.ts
import type { NombreIcono } from '../Icono';

export type ModoAtajos = 'pasajero' | 'conductor';

export type IdAtajo =
  | 'buscar-viaje'
  | 'mi-viaje'
  | 'mis-paquetes'
  | 'conductor'
  | 'mis-vehiculos'
  | 'metodos-cobro'
  | 'metodos-pago'
  | 'mis-reservas'
  | 'alertas-ruta'
  | 'eventos'
  | 'pagar-qr'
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
    id: 'alertas-ruta', etiqueta: 'Alertas de ruta', icono: 'bell',
    destino: 'viajes/crear-alerta', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: true,
    requiereBackend: true,
  },
  eventos: {
    id: 'eventos', etiqueta: 'Eventos', icono: 'music',
    destino: 'eventos', modosPermitidos: ['pasajero'], visiblePorDefecto: true,
  },
  'mis-paquetes': {
    id: 'mis-paquetes', etiqueta: 'Mis paquetes', icono: 'package',
    destino: 'paquetes', modosPermitidos: ['pasajero'], visiblePorDefecto: true,
  },
  conductor: {
    id: 'conductor', etiqueta: 'Conductor', icono: 'user-check',
    destino: 'habilitacion-conductor', modosPermitidos: AMBOS_MODOS, visiblePorDefecto: true,
  },
  'pagar-qr': {
    id: 'pagar-qr', etiqueta: 'Pagar con QR', icono: 'maximize',
    destino: 'pagos/escanear-qr', modosPermitidos: ['pasajero'], visiblePorDefecto: true,
    condicion: 'reserva-por-pagar',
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
  pasajero: ['alertas-ruta', 'mis-paquetes', 'conductor', 'metodos-pago', 'historial'],
  conductor: [
    'publicar-viaje', 'solicitudes', 'alertas-ruta', 'cobrar-qr', 'asientos',
    'seguimiento', 'mis-vehiculos', 'metodos-cobro', 'conductor', 'historial',
  ],
};

// La barra inferior varía por rol (pasajero: Reservas, QR y Mensajes; conductor: Mis viajes y Mensajes).
// Estos destinos, junto con otras secciones ya accesibles desde pantallas principales, no se duplican en atajos.
const ATAJOS_RESERVADOS_EN_OTRAS_SECCIONES: IdAtajo[] = [
  'buscar-viaje', 'eventos', 'mi-viaje', 'mis-reservas',
  'pagar-qr', 'mensajes', 'mis-viajes',
  'invitar-amigos', 'ayuda', 'cobros-ganancias', 'mis-calificaciones',
  'verificacion-perfil', 'contactos-confianza', 'compartir-viaje',
  'notificaciones', 'configuracion', 'idioma',
  'repetir-ultimo-viaje', 'viajes-recurrentes',
];

export const MAXIMO_ATAJOS = 10;

// Catálogo recuperable: permite volver a agregar cualquier atajo válido que el usuario quite.
// Se normaliza aquí para que nunca pueda ofrecer pestañas principales, aunque entren por error en los valores predeterminados.
export const CATALOGO_EXTRA_POR_MODO: Record<ModoAtajos, IdAtajo[]> = {
  pasajero: normalizarAtajos(ATAJOS_POR_MODO.pasajero, 'pasajero'),
  conductor: normalizarAtajos(ATAJOS_POR_MODO.conductor, 'conductor'),
};

/** Nuevos accesos agregados al catálogo v3; se suman una vez al migrar preferencias previas. */
export const ATAJOS_NUEVOS_V3: Record<ModoAtajos, IdAtajo[]> = {
  pasajero: ['metodos-pago', 'historial'],
  conductor: ['historial'],
};

/** Atajos nuevos de v4 que se incorporan al migrar preferencias guardadas en v1-v3. */
export const ATAJOS_NUEVOS_V4: Record<ModoAtajos, IdAtajo[]> = {
  pasajero: [],
  conductor: ['alertas-ruta'],
};

/** Migra preferencias antiguas reservando espacio para los atajos incorporados en v3 y v4. */
export function migrarAtajosGuardados(ids: string[], modo: ModoAtajos): IdAtajo[] {
  const nuevos = [...ATAJOS_NUEVOS_V3[modo], ...ATAJOS_NUEVOS_V4[modo]];
  const anteriores = ids.filter(id => !nuevos.includes(id as IdAtajo));
  const espaciosAnteriores = Math.max(0, MAXIMO_ATAJOS - nuevos.length);
  return normalizarAtajos([...anteriores.slice(0, espaciosAnteriores), ...nuevos], modo);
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
