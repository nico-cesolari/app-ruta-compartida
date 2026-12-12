// Archivo: mobile/src/modules/viajes/application/PrepararSugerenciasLocalidadInicio.ts
import type { LocalidadArgentina } from '../../localidades';
import { normalizarLocalidad, sameRoute } from '../../../core/utils/localidad';
import { CIUDADES_FRECUENTES } from '../../localidades';
import type { Ride } from '../domain/Ride';

export type CampoLocalidadInicio = 'origen' | 'destino' | null;

interface OpcionesSugerenciasLocalidadInicio {
  campo: CampoLocalidadInicio;
  origenSeleccionado: LocalidadArgentina | null;
  localidadesPersistidas: LocalidadArgentina[];
  viajes: Ride[];
  ocultarSugerencias: boolean;
}

export interface SugerenciaLocalidadConCantidad {
  localidad: LocalidadArgentina;
  cantidad: number;
}

/** Convierte una etiqueta de ruta en una localidad y conserva sus coordenadas si están disponibles. */
export function localidadDesdeEtiqueta(
  etiqueta: string,
  coordenadas?: { latitud?: number | null; longitud?: number | null },
): LocalidadArgentina {
  const partes = etiqueta.split(',').map(parte => parte.trim()).filter(Boolean);
  const nombre = partes[0] || etiqueta.trim();
  const provincia = partes.slice(1).join(', ');
  const latitud = coordenadas?.latitud;
  const longitud = coordenadas?.longitud;
  const base: LocalidadArgentina = {
    id: 'viaje-' + normalizarLocalidad(etiqueta),
    nombre,
    provincia,
    etiqueta: provincia && normalizarLocalidad(nombre) !== normalizarLocalidad(provincia)
      ? nombre + ', ' + provincia
      : nombre,
  };
  if (
    typeof latitud === 'number'
    && Number.isFinite(latitud)
    && latitud >= -90
    && latitud <= 90
    && typeof longitud === 'number'
    && Number.isFinite(longitud)
    && longitud >= -180
    && longitud <= 180
  ) {
    return { ...base, latitud, longitud };
  }
  return base;
}

/**
 * Construye sugerencias para el selector de origen/destino.
 * Prioriza recientes, después localidades con viajes y completa con ciudades frecuentes.
 */
export function prepararSugerenciasLocalidadInicio({
  campo,
  origenSeleccionado,
  localidadesPersistidas,
  viajes,
  ocultarSugerencias,
}: OpcionesSugerenciasLocalidadInicio) {
  const localidadesRecientesModal = (ocultarSugerencias ? [] : localidadesPersistidas)
    .filter(localidad => !(campo === 'destino' && origenSeleccionado
      && sameRoute(localidad.etiqueta, origenSeleccionado.etiqueta)))
    .slice(0, 8);

  const sugerenciasConViajes: SugerenciaLocalidadConCantidad[] = [];
  if (!ocultarSugerencias) {
    const candidatas = viajes.filter(viaje =>
      campo !== 'destino'
      || !origenSeleccionado
      || sameRoute(viaje.origen, origenSeleccionado.etiqueta),
    );
    const agrupadas = new Map<string, SugerenciaLocalidadConCantidad>();
    candidatas.forEach(viaje => {
      const etiqueta = campo === 'destino' ? viaje.destino : viaje.origen;
      const localidad = localidadDesdeEtiqueta(
        etiqueta,
        campo === 'destino'
          ? { latitud: viaje.destinoLatitud, longitud: viaje.destinoLongitud }
          : { latitud: viaje.origenLatitud, longitud: viaje.origenLongitud },
      );
      if (campo === 'destino' && origenSeleccionado
        && sameRoute(localidad.etiqueta, origenSeleccionado.etiqueta)) return;
      const clave = normalizarLocalidad(localidad.etiqueta);
      const actual = agrupadas.get(clave);
      if (actual) actual.cantidad += 1;
      else agrupadas.set(clave, { localidad, cantidad: 1 });
    });
    sugerenciasConViajes.push(...[...agrupadas.values()]
      .filter(sugerencia => !localidadesRecientesModal.some(reciente =>
        sameRoute(reciente.etiqueta, sugerencia.localidad.etiqueta)))
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, 8));
  }

  const ciudadesFrecuentesModal = (ocultarSugerencias ? [] : CIUDADES_FRECUENTES)
    .filter(localidad => !(campo === 'destino' && origenSeleccionado
      && sameRoute(localidad.etiqueta, origenSeleccionado.etiqueta)))
    .filter(localidad => !localidadesRecientesModal.some(reciente =>
      sameRoute(reciente.etiqueta, localidad.etiqueta)))
    .filter(localidad => !sugerenciasConViajes.some(sugerencia =>
      sameRoute(sugerencia.localidad.etiqueta, localidad.etiqueta)));

  const candidatasRapidas = [
    ...localidadesRecientesModal.slice(0, 3),
    ...sugerenciasConViajes.map(sugerencia => sugerencia.localidad),
    ...ciudadesFrecuentesModal,
  ];
  const sugerenciasRapidasModal = candidatasRapidas
    .filter((localidad, indice, lista) =>
      lista.findIndex(otra => sameRoute(otra.etiqueta, localidad.etiqueta)) === indice,
    )
    .slice(0, 5);

  return {
    localidadesRecientesModal,
    sugerenciasConViajes,
    ciudadesFrecuentesModal,
    sugerenciasRapidasModal,
  };
}
