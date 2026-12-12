// Archivo: mobile/src/modules/localidades/application/RegistrarLocalidadReciente.ts
import type { LocalidadArgentina } from '../domain/LocalidadArgentina';
import type { LocalidadRecienteRepository } from '../domain/LocalidadRecienteRepository';

/** Registra una localidad válida y devuelve la lista actualizada. */
export class RegistrarLocalidadReciente {
  constructor(private readonly repositorio: LocalidadRecienteRepository) {}

  ejecutar(localidad: LocalidadArgentina): Promise<LocalidadArgentina[]> {
    return this.repositorio.guardar(localidad);
  }
}
