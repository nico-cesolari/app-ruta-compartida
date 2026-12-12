// Archivo: mobile/src/presentation/hooks/repetirBusquedaRecienteInicio.ts
/**
 * Responsabilidad: restaura y ejecuta una búsqueda reciente con su transición visual.
 * Mantiene sincronizados formulario, consulta, referencias y desplazamiento.
 */
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { Animated } from 'react-native';
import type { Evento } from '../../modules/eventos';
import type { BusquedaReciente, FiltrosViaje, FranjaHorarioSalida, TipoVehiculoFiltro } from '../../modules/viajes';
import type { LocalidadArgentina } from '../../modules/localidades';
import { sameRoute } from '../../core/utils/localidad';

interface ReferenciasRuta {
  origen: MutableRefObject<LocalidadArgentina | null>;
  destino: MutableRefObject<LocalidadArgentina | null>;
  revisionOrigen: MutableRefObject<number>;
  origenLimpiadoManualmente: MutableRefObject<boolean>;
  origenFueUbicacionActual: MutableRefObject<boolean>;
  secuenciaOrigen: MutableRefObject<boolean>;
  precargando: MutableRefObject<boolean>;
  procesando: MutableRefObject<boolean>;
}

interface AnimacionesRuta {
  progresoFlujo: Animated.Value;
  progresoAltura: Animated.Value;
  progresoRellenoOrigen: Animated.Value;
  progresoRellenoDestino: Animated.Value;
  progresoConfirmacionOrigen: Animated.Value;
  progresoConfirmacionDestino: Animated.Value;
  progresoDestinoActivado: Animated.Value;
  limpiarTemporizadoresOrigen: () => void;
  establecerSecuenciaOrigen: (activa: boolean) => void;
  confirmarOrigen: () => void;
  confirmarDestino: (retrasoMs?: number) => void;
}

interface FormularioBusqueda {
  setOrigen: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setDestino: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setFecha: Dispatch<SetStateAction<string>>;
  setDesde: Dispatch<SetStateAction<string>>;
  setHasta: Dispatch<SetStateAction<string>>;
  setFechaManual: Dispatch<SetStateAction<boolean>>;
  setEvento: Dispatch<SetStateAction<string>>;
  setEventoElegido: Dispatch<SetStateAction<Evento | null>>;
  setAsientosMinimos: Dispatch<SetStateAction<string>>;
  setPrecioMaximo: Dispatch<SetStateAction<string>>;
  setFranjaHorario: Dispatch<SetStateAction<FranjaHorarioSalida | ''>>;
  setTipoVehiculo: Dispatch<SetStateAction<TipoVehiculoFiltro | ''>>;
  setAceptaMascotas: Dispatch<SetStateAction<boolean>>;
  setAceptaPaquetes: Dispatch<SetStateAction<boolean>>;
  setMasFiltros: Dispatch<SetStateAction<boolean>>;
  setSugerenciasOcultas: Dispatch<SetStateAction<boolean>>;
  setClaveUltimaBusqueda: Dispatch<SetStateAction<string | null>>;
}

interface DesplazamientoResultados {
  scrollToOffset: (offset: number) => void;
  desplazamiento: MutableRefObject<number>;
  margenSuperior: number;
  programarFrame: (callback: () => void) => void;
}

export interface OpcionesRepetirBusquedaReciente {
  busquedaEnCurso: boolean;
  referencias: ReferenciasRuta;
  animaciones: AnimacionesRuta;
  formulario: FormularioBusqueda;
  desplazamiento: DesplazamientoResultados;
  establecerBusquedaEnCurso: (activa: boolean) => void;
  rechazarRutaDuplicada: () => void;
  registrarBusquedaReciente: (busqueda: BusquedaReciente) => void;
  recargar: (filtros?: FiltrosViaje) => Promise<void>;
  alCompletarBusqueda?: () => void;
}

const esperar = (milisegundos: number) =>
  new Promise<void>(resolver => setTimeout(resolver, milisegundos));

function claveBusqueda(item: BusquedaReciente): string {
  return JSON.stringify([
    item.origen.etiqueta,
    item.destino.etiqueta,
    item.eventoElegido?.nombre || item.evento.trim(),
    item.fecha.trim(),
    item.desde.trim(),
    item.hasta.trim(),
    item.asientosMinimos,
    item.precioMaximo.trim(),
    '',
    '',
    false,
    false,
  ]);
}

/**
 * Reproduce la búsqueda desde el formulario vacío y conserva el bloqueo
 * durante el scroll de ida, la consulta y el desplazamiento a resultados.
 */
export async function repetirBusquedaReciente(
  item: BusquedaReciente,
  opciones: OpcionesRepetirBusquedaReciente,
): Promise<void> {
  const { referencias, animaciones, formulario, desplazamiento } = opciones;
  if (referencias.procesando.current || opciones.busquedaEnCurso) return;
  if (sameRoute(item.origen.etiqueta, item.destino.etiqueta)) {
    opciones.rechazarRutaDuplicada();
    return;
  }

  referencias.procesando.current = true;
  opciones.establecerBusquedaEnCurso(true);
  referencias.precargando.current = true;

  try {
    animaciones.progresoFlujo.stopAnimation();
    animaciones.progresoAltura.stopAnimation();
    animaciones.progresoRellenoOrigen.stopAnimation();
    animaciones.progresoRellenoDestino.stopAnimation();

    desplazamiento.scrollToOffset(0);
    await esperar(450);

    animaciones.limpiarTemporizadoresOrigen();
    referencias.secuenciaOrigen.current = false;
    animaciones.establecerSecuenciaOrigen(false);
    referencias.revisionOrigen.current += 1;
    referencias.origenLimpiadoManualmente.current = false;
    referencias.origenFueUbicacionActual.current = false;
    referencias.origen.current = item.origen;
    referencias.destino.current = null;

    formulario.setOrigen(item.origen);
    formulario.setDestino(null);
    formulario.setFecha('');
    formulario.setDesde('');
    formulario.setHasta('');
    formulario.setFechaManual(false);
    formulario.setEvento('');
    formulario.setEventoElegido(null);
    formulario.setAsientosMinimos('1');
    formulario.setPrecioMaximo('');
    formulario.setFranjaHorario('');
    formulario.setTipoVehiculo('');
    formulario.setAceptaMascotas(false);
    formulario.setAceptaPaquetes(false);
    formulario.setMasFiltros(false);
    formulario.setSugerenciasOcultas(false);

    animaciones.progresoConfirmacionOrigen.setValue(0);
    animaciones.progresoConfirmacionDestino.setValue(0);
    animaciones.progresoDestinoActivado.setValue(0);
    animaciones.progresoRellenoOrigen.setValue(0);
    animaciones.progresoRellenoDestino.setValue(0);
    animaciones.confirmarOrigen();

    await esperar(200);
    referencias.destino.current = item.destino;
    formulario.setDestino(item.destino);
    animaciones.confirmarDestino(120);

    await esperar(200);
    formulario.setFecha(item.fecha);
    formulario.setDesde(item.desde);
    formulario.setHasta(item.hasta);
    formulario.setFechaManual(Boolean(item.fechaManual));
    formulario.setEvento(item.evento);
    formulario.setEventoElegido(item.eventoElegido);
    formulario.setAsientosMinimos(item.asientosMinimos);
    formulario.setPrecioMaximo(item.precioMaximo);

    referencias.precargando.current = false;
    const clave = claveBusqueda(item);
    opciones.registrarBusquedaReciente(item);

    try {
      await opciones.recargar({
        origen: item.origen.etiqueta,
        destino: item.destino.etiqueta,
        evento: item.eventoElegido?.nombre || item.evento.trim() || undefined,
        fecha: item.fecha || undefined,
        desde: item.desde || undefined,
        hasta: item.hasta || undefined,
      });
      opciones.alCompletarBusqueda?.();
      formulario.setClaveUltimaBusqueda(clave);
    } catch {
      // useRides conserva y muestra el error; la transición visual no se interrumpe.
    }

    await esperar(650);
    desplazamiento.programarFrame(() => {
      desplazamiento.scrollToOffset(
        Math.max(0, desplazamiento.desplazamiento.current - desplazamiento.margenSuperior),
      );
    });
    await esperar(300);
  } finally {
    referencias.precargando.current = false;
    opciones.establecerBusquedaEnCurso(false);
    referencias.procesando.current = false;
  }
}
