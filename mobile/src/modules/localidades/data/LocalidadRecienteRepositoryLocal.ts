/**
 * Archivo: mobile/src/modules/localidades/data/LocalidadRecienteRepositoryLocal.ts
 * Responsabilidad: Implementa acceso a datos («localidad reciente repository impl»).
 * Diseño de sistemas: Repository Adapter.
 * Principio SOLID: DIP + ISP: contrato pequeño y sustituible.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import type { KeyValueStorage } from '../../../core/storage/KeyValueStorage';
import type { LocalidadArgentina } from '../domain/LocalidadArgentina';
import type { LocalidadRecienteRepository } from '../domain/LocalidadRecienteRepository';

const CLAVE_LOCALIDADES_RECIENTES = 'localidades-recientes';
const MAXIMO_LOCALIDADES = 8;

function esLocalidad(valor: unknown): valor is LocalidadArgentina {
  if (typeof valor !== 'object' || valor === null) return false;
  const localidad = valor as Record<string, unknown>;
  return typeof localidad.id === 'string'
    && typeof localidad.nombre === 'string'
    && typeof localidad.provincia === 'string'
    && typeof localidad.etiqueta === 'string'
    && (localidad.latitud === undefined || typeof localidad.latitud === 'number')
    && (localidad.longitud === undefined || typeof localidad.longitud === 'number');
}

/** Implementa el contrato con el almacenamiento persistente compartido de la aplicación. */
export class LocalidadRecienteRepositoryLocal implements LocalidadRecienteRepository {
  private colaGuardados: Promise<void> = Promise.resolve();

  constructor(private readonly almacenamiento: KeyValueStorage) {}

  async listar(): Promise<LocalidadArgentina[]> {
    const guardadas = await this.almacenamiento.get(CLAVE_LOCALIDADES_RECIENTES);
    if (!guardadas) return [];
    try {
      const valores: unknown = JSON.parse(guardadas);
      if (!Array.isArray(valores)) return [];
      return valores.filter(esLocalidad).slice(0, MAXIMO_LOCALIDADES);
    } catch {
      return [];
    }
  }

  guardar(localidad: LocalidadArgentina): Promise<LocalidadArgentina[]> {
    // Serializa el read-modify-write: dos selecciones rápidas no pueden pisarse entre sí.
    const operacion = this.colaGuardados.then(async () => {
      const actuales = await this.listar();
      const clave = normalizar(localidad.etiqueta);
      const actualizadas = [
        localidad,
        ...actuales.filter(item => normalizar(item.etiqueta) !== clave),
      ].slice(0, MAXIMO_LOCALIDADES);
      await this.almacenamiento.set(CLAVE_LOCALIDADES_RECIENTES, JSON.stringify(actualizadas));
      return actualizadas;
    });
    // Un fallo no debe dejar la cola bloqueada para las próximas selecciones.
    this.colaGuardados = operacion.then(() => undefined, () => undefined);
    return operacion;
  }
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR').trim();
}
