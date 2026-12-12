// Archivo: mobile/src/modules/localidades/index.ts
/** API pública del módulo Localidades: modelo, contrato, operaciones y hook. */
export type { LocalidadArgentina } from './domain/LocalidadArgentina';
export { CIUDADES_FRECUENTES } from './data/CiudadesFrecuentes';
export type { LocalidadRecienteRepository } from './domain/LocalidadRecienteRepository';
export { ObtenerLocalidadesRecientes } from './application/ObtenerLocalidadesRecientes';
export { RegistrarLocalidadReciente } from './application/RegistrarLocalidadReciente';
export { useLocalidadesRecientes } from './presentation/useLocalidadesRecientes';
export type { ServiciosLocalidadesRecientes } from './presentation/useLocalidadesRecientes';

/** Adaptador local del módulo para la raíz de composición. */
export { LocalidadRecienteRepositoryLocal } from './data/LocalidadRecienteRepositoryLocal';
