/**
 * Archivo: mobile/src/modules/localidades/domain/LocalidadRecienteRepository.ts
 * Responsabilidad: Define reglas o contratos del dominio («localidad reciente repository»).
 * Diseño de sistemas: Clean Architecture / dominio independiente.
 * Principio SOLID: DIP: depender de modelos y contratos propios.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import type { LocalidadArgentina } from './LocalidadArgentina';

/** Define las operaciones necesarias para conservar y recuperar localidades recientes. */
export interface LocalidadRecienteRepository {
  listar(): Promise<LocalidadArgentina[]>;
  guardar(localidad: LocalidadArgentina): Promise<LocalidadArgentina[]>;
}
