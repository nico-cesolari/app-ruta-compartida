// Archivo: mobile/src/presentation/utils/LimpiarFiltrosInicio.ts
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { Animated } from 'react-native';
import type { Evento } from '../../modules/eventos';
import type { LocalidadArgentina } from '../../modules/localidades';
import type { useRides } from '../../modules/viajes';
import type { FranjaHorarioSalida, TipoVehiculoFiltro } from '../../modules/viajes';

interface Referencias {
  revisionOrigen: MutableRefObject<number>;
  secuenciaOrigen: MutableRefObject<boolean>;
  intercambioRotado: MutableRefObject<boolean>;
  origenLimpiadoManualmente: MutableRefObject<boolean>;
  origenFueUbicacionActual: MutableRefObject<boolean>;
  origenSeleccionado: MutableRefObject<LocalidadArgentina | null>;
  destinoSeleccionado: MutableRefObject<LocalidadArgentina | null>;
}

interface Acciones {
  setUsandoUbicacion: Dispatch<SetStateAction<boolean>>;
  setSecuenciaOrigenActiva: Dispatch<SetStateAction<boolean>>;
  setOrigenConfirmadoAnimado: Dispatch<SetStateAction<boolean>>;
  setDestinoConfirmadoAnimado: Dispatch<SetStateAction<boolean>>;
  setErrorUbicacion: Dispatch<SetStateAction<string | null>>;
  setLocalidadEditando: Dispatch<SetStateAction<'origen' | 'destino' | null>>;
  setMasFiltros: Dispatch<SetStateAction<boolean>>;
  setSelectorResetKey: Dispatch<SetStateAction<number>>;
  setSugerenciasOcultasTrasBorrar: Dispatch<SetStateAction<boolean>>;
  setCalendarResetKey: Dispatch<SetStateAction<number>>;
  setSolicitudAbrirCalendario: Dispatch<SetStateAction<number>>;
  setOrigenSeleccionado: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setDestinoSeleccionado: Dispatch<SetStateAction<LocalidadArgentina | null>>;
  setEvento: Dispatch<SetStateAction<string>>;
  setEventoElegido: Dispatch<SetStateAction<Evento | null>>;
  setFecha: Dispatch<SetStateAction<string>>;
  setDesde: Dispatch<SetStateAction<string>>;
  setHasta: Dispatch<SetStateAction<string>>;
  setFechaManual: Dispatch<SetStateAction<boolean>>;
  setAsientosMinimos: Dispatch<SetStateAction<string>>;
  setPrecioMaximo: Dispatch<SetStateAction<string>>;
  setFranjaHorario: Dispatch<SetStateAction<FranjaHorarioSalida | ''>>;
  setTipoVehiculo: Dispatch<SetStateAction<TipoVehiculoFiltro | ''>>;
  setAceptaMascotas: Dispatch<SetStateAction<boolean>>;
  setSoloVerificados: Dispatch<SetStateAction<boolean>>;
  setAceptaPaquetes: Dispatch<SetStateAction<boolean>>;
  setClaveUltimaBusqueda: Dispatch<SetStateAction<string | null>>;
}

interface Props {
  referencias: Referencias;
  acciones: Acciones;
  animaciones: Animated.Value[];
  limpiarTemporizadoresOrigen: () => void;
  limpiarRechazoRuta: () => void;
  recargar: ReturnType<typeof useRides>['recargar'];
}

/** Invalida tareas pendientes y restaura el formulario de búsqueda a su estado inicial. */
export function limpiarFiltrosInicio({
  referencias,
  acciones,
  animaciones,
  limpiarTemporizadoresOrigen,
  limpiarRechazoRuta,
  recargar,
}: Props): void {
  // Una respuesta de ubicación anterior al borrado no puede restaurar el origen.
  referencias.revisionOrigen.current += 1;
  acciones.setUsandoUbicacion(false);

  limpiarTemporizadoresOrigen();
  referencias.secuenciaOrigen.current = false;
  acciones.setSecuenciaOrigenActiva(false);
  acciones.setOrigenConfirmadoAnimado(false);
  acciones.setDestinoConfirmadoAnimado(false);

  animaciones.forEach(animacion => {
    animacion.stopAnimation();
    animacion.setValue(0);
  });
  limpiarRechazoRuta();

  acciones.setErrorUbicacion(null);
  acciones.setLocalidadEditando(null);
  acciones.setMasFiltros(false);
  acciones.setSelectorResetKey(actual => actual + 1);
  acciones.setSugerenciasOcultasTrasBorrar(true);
  acciones.setCalendarResetKey(actual => actual + 1);
  acciones.setSolicitudAbrirCalendario(0);

  referencias.intercambioRotado.current = false;
  referencias.origenLimpiadoManualmente.current = true;
  referencias.origenFueUbicacionActual.current = false;
  referencias.origenSeleccionado.current = null;
  referencias.destinoSeleccionado.current = null;

  acciones.setOrigenSeleccionado(null);
  acciones.setDestinoSeleccionado(null);
  acciones.setEvento('');
  acciones.setEventoElegido(null);
  acciones.setFecha('');
  acciones.setDesde('');
  acciones.setHasta('');
  acciones.setFechaManual(false);
  acciones.setAsientosMinimos('1');
  acciones.setPrecioMaximo('');
  acciones.setFranjaHorario('');
  acciones.setTipoVehiculo('');
  acciones.setAceptaMascotas(false);
  acciones.setSoloVerificados(false);
  acciones.setAceptaPaquetes(false);
  acciones.setClaveUltimaBusqueda(null);

  void recargar({});
}
