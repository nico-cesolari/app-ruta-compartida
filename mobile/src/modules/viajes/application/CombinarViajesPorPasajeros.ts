// Archivo: mobile/src/modules/viajes/application/CombinarViajesPorPasajeros.ts
import type { Ride } from '../domain/Ride';

export interface AsignacionViajePasajeros {
  viaje: Ride;
  cantidadPasajeros: number;
}

export interface AlternativaViajesPasajeros {
  cantidadSolicitada: number;
  minutosEntreSalidas: number;
  asignaciones: AsignacionViajePasajeros[];
}

interface Candidato {
  viaje: Ride;
  instante: number;
  fechaLocal: string;
  ruta: string;
  conductor: string;
}

const TOLERANCIA_ENTRE_SALIDAS_MINUTOS = 90;

/** Normaliza nombres para comparar localidades con o sin acentos. */
function normalizarTexto(valor: string): string {
  return valor.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es-AR');
}

/** Usa el día civil argentino, aunque el dispositivo esté en otra zona horaria. */
function obtenerDiaLocalArgentina(instante: number): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(instante));
  const obtener = (tipo: string) => partes.find(parte => parte.type === tipo)?.value ?? '';
  return obtener('year') + '-' + obtener('month') + '-' + obtener('day');
}

function prepararCandidatos(viajes: Ride[]): Candidato[] {
  const unicos = new Map<string, Ride>();
  for (const viaje of viajes) {
    if (!Number.isFinite(viaje.asientosLibres) || viaje.asientosLibres <= 0 || !viaje.fechaSalidaISO) continue;
    const instante = new Date(viaje.fechaSalidaISO).getTime();
    if (!Number.isFinite(instante)) continue;
    unicos.set(viaje.id, viaje);
  }

  return [...unicos.values()].map(viaje => {
    const instante = new Date(viaje.fechaSalidaISO as string).getTime();
    return {
      viaje,
      instante,
      fechaLocal: obtenerDiaLocalArgentina(instante),
      ruta: normalizarTexto(viaje.origen) + '|' + normalizarTexto(viaje.destino),
      conductor: viaje.conductorId || 'viaje:' + viaje.id,
    };
  }).sort((a, b) => a.instante - b.instante);
}

function elegirViajeDelConductor(actual: Candidato, anterior: Candidato): boolean {
  if (actual.viaje.asientosLibres !== anterior.viaje.asientosLibres) {
    return actual.viaje.asientosLibres > anterior.viaje.asientosLibres;
  }
  if (actual.viaje.precio !== anterior.viaje.precio) {
    return actual.viaje.precio < anterior.viaje.precio;
  }
  return actual.instante < anterior.instante;
}

function asignarPasajeros(
  candidatos: Candidato[],
  cantidadSolicitada: number,
): { asignaciones: AsignacionViajePasajeros[]; costo: number } | null {
  let restantes = cantidadSolicitada;
  let costo = 0;
  const asignaciones: AsignacionViajePasajeros[] = [];
  const porPrecio = [...candidatos].sort((a, b) =>
    a.viaje.precio - b.viaje.precio || a.instante - b.instante,
  );

  for (const candidato of porPrecio) {
    if (restantes <= 0) break;
    const cantidad = Math.min(restantes, candidato.viaje.asientosLibres);
    if (cantidad <= 0) continue;
    asignaciones.push({ viaje: candidato.viaje, cantidadPasajeros: cantidad });
    costo += cantidad * Math.max(0, candidato.viaje.precio);
    restantes -= cantidad;
  }
  if (restantes > 0) return null;
  asignaciones.sort((a, b) =>
    new Date(a.viaje.fechaSalidaISO as string).getTime()
    - new Date(b.viaje.fechaSalidaISO as string).getTime(),
  );
  return { asignaciones, costo };
}

interface Propuesta {
  asignaciones: AsignacionViajePasajeros[];
  cantidadVehiculos: number;
  diferencia: number;
  costo: number;
  primeraSalida: number;
}

/**
 * Combina viajes de la misma ruta y día, con salidas cercanas y conductores distintos.
 * Evalúa ventanas móviles de 90 minutos para contemplar todas las publicaciones del día.
 */
export function buscarCombinacionViajesPasajeros(
  viajes: Ride[],
  cantidadSolicitada: number,
): AlternativaViajesPasajeros | null {
  const cantidad = Math.floor(cantidadSolicitada);
  if (!Number.isSafeInteger(cantidad) || cantidad < 2 || cantidad > 20) return null;

  const candidatos = prepararCandidatos(viajes);
  if (candidatos.some(candidato => candidato.viaje.asientosLibres >= cantidad)) return null;

  const grupos = new Map<string, Candidato[]>();
  for (const candidato of candidatos) {
    const clave = candidato.ruta + '|' + candidato.fechaLocal;
    const grupo = grupos.get(clave) ?? [];
    grupo.push(candidato);
    grupos.set(clave, grupo);
  }

  let mejor: Propuesta | null = null;
  const maximoVehiculos = Math.min(cantidad, 4);
  const toleranciaMs = TOLERANCIA_ENTRE_SALIDAS_MINUTOS * 60000;

  for (const grupo of grupos.values()) {
    for (let inicio = 0; inicio < grupo.length; inicio += 1) {
      const ancla = grupo[inicio];
      const porConductor = new Map<string, Candidato>();

      for (let indice = inicio; indice < grupo.length; indice += 1) {
        const candidato = grupo[indice];
        if (candidato.instante - ancla.instante > toleranciaMs) break;
        const anterior = porConductor.get(candidato.conductor);
        if (!anterior || elegirViajeDelConductor(candidato, anterior)) {
          porConductor.set(candidato.conductor, candidato);
        }
      }

      const opciones = [...porConductor.values()].sort((a, b) =>
        b.viaje.asientosLibres - a.viaje.asientosLibres
        || a.viaje.precio - b.viaje.precio
        || a.instante - b.instante,
      );
      const seleccionados: Candidato[] = [];
      let capacidad = 0;

      for (const opcion of opciones) {
        if (seleccionados.length >= maximoVehiculos) break;
        seleccionados.push(opcion);
        capacidad += opcion.viaje.asientosLibres;
        if (capacidad >= cantidad) break;
      }

      if (capacidad < cantidad || seleccionados.length < 2) continue;
      const asignacion = asignarPasajeros(seleccionados, cantidad);
      if (!asignacion) continue;

      const primeraSalida = Math.min(...seleccionados.map(item => item.instante));
      const ultimaSalida = Math.max(...seleccionados.map(item => item.instante));
      const diferencia = Math.round((ultimaSalida - primeraSalida) / 60000);
      if (diferencia > TOLERANCIA_ENTRE_SALIDAS_MINUTOS) continue;

      const propuesta: Propuesta = {
        asignaciones: asignacion.asignaciones,
        cantidadVehiculos: seleccionados.length,
        diferencia,
        costo: asignacion.costo,
        primeraSalida,
      };

      if (
        !mejor
        || propuesta.cantidadVehiculos < mejor.cantidadVehiculos
        || (propuesta.cantidadVehiculos === mejor.cantidadVehiculos
          && propuesta.diferencia < mejor.diferencia)
        || (propuesta.cantidadVehiculos === mejor.cantidadVehiculos
          && propuesta.diferencia === mejor.diferencia
          && propuesta.costo < mejor.costo)
        || (propuesta.cantidadVehiculos === mejor.cantidadVehiculos
          && propuesta.diferencia === mejor.diferencia
          && propuesta.costo === mejor.costo
          && propuesta.primeraSalida < mejor.primeraSalida)
      ) {
        mejor = propuesta;
      }
    }
  }

  if (!mejor) return null;
  return {
    cantidadSolicitada: cantidad,
    minutosEntreSalidas: mejor.diferencia,
    asignaciones: mejor.asignaciones,
  };
}
