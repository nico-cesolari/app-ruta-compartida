/**
 * Archivo: mobile/src/modules/localidades/domain/LocalidadArgentina.ts
 * Responsabilidad: Define reglas o contratos del dominio («localidad argentina»).
 * Diseño de sistemas: Clean Architecture / dominio independiente.
 * Principio SOLID: DIP: depender de modelos y contratos propios.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
/** Representa una localidad del catálogo nacional y sus coordenadas opcionales. */
export interface LocalidadArgentina {
  id: string;
  nombre: string;
  provincia: string;
  etiqueta: string;
  latitud?: number;
  longitud?: number;
}
