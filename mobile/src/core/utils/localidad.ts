/**
 * Archivo: mobile/src/core/utils/localidad.ts
 * Responsabilidad: Abstrae capacidad transversal («localidad»).
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: esconder SDK concretos detrás de contratos.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
/** Normaliza localidades para tarjetas aunque registros antiguos incluyan provincia o país. */
export function localidadVisible(valor?: string | null): string {
  const texto = (valor ?? '').trim().replace(/\s+/g, ' ');
  const sinDireccion = texto.split('·')[0].trim();
  return sinDireccion ? sinDireccion.split(',')[0].trim() : '';
}

/** Extrae la calle y altura agregadas al origen o destino de un viaje. */
export function direccionViajeVisible(valor?: string | null): string {
  const texto = (valor ?? '').trim();
  const separador = texto.indexOf('·');
  return separador >= 0 ? texto.slice(separador + 1).trim() : '';
}

/** Conserva la fecha de un envío y muestra solo localidad → localidad. */
export function resumenViajeVisible(valor?: string | null): string {
  const texto = (valor ?? '').trim();
  const separador = texto.indexOf('→');
  if (separador < 0) return localidadVisible(texto);
  const origen = texto.slice(0, separador);
  const resto = texto.slice(separador + 1);
  const fechaSeparador = resto.lastIndexOf('·');
  const destino = fechaSeparador < 0 ? resto : resto.slice(0, fechaSeparador);
  const fecha = fechaSeparador < 0 ? '' : resto.slice(fechaSeparador);
  return `${localidadVisible(origen)} → ${localidadVisible(destino)}${fecha ? ' ' + fecha.trim() : ''}`;
}


/** Normaliza nombres de localidad para comparar búsquedas sin diferencias de tildes, espacios o mayúsculas. */
export function normalizarLocalidad(valor?: string | null): string {
  return (valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Devuelve true cuando origen y destino identifican la misma localidad. */
export function sameRoute(origen?: string | null, destino?: string | null): boolean {
  if (!origen || !destino) return false;
  const separar = (valor: string) => {
    const partes = valor.split(',').map(parte => normalizarLocalidad(parte));
    const nombre = partes[0] ?? '';
    const provincia = partes.slice(1).filter(parte => Boolean(parte) && parte !== 'argentina').join(', ');
    return { nombre, provincia };
  };
  const a = separar(origen);
  const b = separar(destino);
  if (!a.nombre || a.nombre !== b.nombre) return false;
  // Si ambas etiquetas distinguen provincias, dos localidades homónimas no son la misma ruta.
  return !a.provincia || !b.provincia || a.provincia === b.provincia;
}
