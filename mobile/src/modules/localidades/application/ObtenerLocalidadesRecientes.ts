// Archivo: mobile/src/modules/localidades/application/ObtenerLocalidadesRecientes.ts
import type { LocalidadArgentina } from '../domain/LocalidadArgentina';
import type { LocalidadRecienteRepository } from '../domain/LocalidadRecienteRepository';

/** Recupera las localidades utilizadas recientemente. */
export class ObtenerLocalidadesRecientes {
  constructor(private readonly repositorio: LocalidadRecienteRepository) {}

  ejecutar(): Promise<LocalidadArgentina[]> {
    return this.repositorio.listar();
  }
}
