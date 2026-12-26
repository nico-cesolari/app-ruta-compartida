// Archivo: mobile/src/modules/actividades/index.ts
/** API pública para construir y filtrar cronologías que combinan actividades de varios módulos. */
export { prepararCronologiaActividades } from './application/PrepararCronologiaActividades';
export {
  actividadEstaCancelada,
  actividadEstaPasada,
  coincideBusquedaActividad,
  filtrarActividades,
  normalizarTextoActividad,
} from './application/FiltrarActividades';
export type {
  ActividadCronologica,
  DetalleViajeActividad,
  FiltroActividad,
  PaqueteActividad,
  SolicitudActividad,
} from './application/TiposActividad';

export {
  categorizarActividad,
  filtrarHistorialActividad,
  agruparHistorialActividad,
} from './application/PrepararHistorialVisual';
export type {
  FiltroHistorialActividad,
  CategoriaHistorialActividad,
  RegistroHistorialActividad,
  GrupoHistorialActividad,
} from './application/PrepararHistorialVisual';

export { useCronologiaActividades } from './presentation/hooks/useCronologiaActividades';
export type { OpcionesCronologiaActividades } from './presentation/hooks/useCronologiaActividades';
