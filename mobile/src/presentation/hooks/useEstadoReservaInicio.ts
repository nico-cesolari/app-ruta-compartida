// Archivo: mobile/src/presentation/hooks/useEstadoReservaInicio.ts
/**
 * Estado y reglas de presentación del formulario de reserva en Inicio.
 * Mantiene la selección, los pasajeros y los cálculos derivados de asientos.
 */
import { useCallback, useMemo, useReducer, useRef, useState } from 'react';
import type { User } from '../../modules/identidad';
import {
  ESTADO_RESERVA_VIAJE_INICIAL,
  reducirEstadoReservaViaje,
  pasajeroReservaCompleto,
} from '../../modules/reservas';
import { crearLayoutAsientosPorVehiculo, numerarAsientos } from '../components/SelectorAsientos';
import { useMetodoPagoPreferido } from './useMetodoPagoPreferido';
import { usePasajerosReserva } from './usePasajerosReserva';

interface OpcionesEstadoReservaInicio {
  usuario: User | null;
}

/** Expone un modelo único para el wizard de reserva y su modal. */
export function useEstadoReservaInicio({ usuario }: OpcionesEstadoReservaInicio) {
  const [estadoReserva, dispatchReserva] = useReducer(
    reducirEstadoReservaViaje,
    ESTADO_RESERVA_VIAJE_INICIAL,
  );
  const enviandoReservaRef = useRef(false);
  const { metodoPagoPreferido, setMetodoPagoPreferido } = useMetodoPagoPreferido();
  const [mismoMetodoPagoParaTodos, setMismoMetodoPagoParaTodos] = useState(false);

  const viajeReserva = estadoReserva.tipo === 'cerrada' ? null : estadoReserva.viaje;
  const asientosSeleccionados = useMemo(
    () => estadoReserva.tipo === 'cerrada' ? [] : estadoReserva.asientos,
    [estadoReserva],
  );
  const errorSeleccionAsientos = estadoReserva.tipo === 'error' ? estadoReserva.mensaje : null;
  const enviandoReserva = estadoReserva.tipo === 'enviando';

  const metodosPagoDisponiblesReserva = useMemo(() => {
    if (viajeReserva?.metodosPago?.length) return viajeReserva.metodosPago;
    return viajeReserva?.metodoPago ? [viajeReserva.metodoPago] : ['efectivo'];
  }, [viajeReserva]);

  const mostrarErrorValidacion = useCallback((mensaje: string) => {
    dispatchReserva({ tipo: 'error-validacion', mensaje });
  }, []);

  const pasajeros = usePasajerosReserva({
    usuario,
    metodoPagoPreferido,
    setMetodoPagoPreferido,
    metodosPagoDisponibles: metodosPagoDisponiblesReserva,
    mostrarErrorValidacion,
  });

  const layoutAsientosReserva = viajeReserva?.layoutAsientos?.length
    ? viajeReserva.layoutAsientos
    : crearLayoutAsientosPorVehiculo(
      viajeReserva?.asientosTotales ?? 4,
      viajeReserva?.vehiculoMarcaModelo ?? viajeReserva?.tipoVehiculo,
    );
  const numerosAsientosReserva = numerarAsientos(layoutAsientosReserva);
  const asientosBloqueadosReserva = viajeReserva
    ? Array.from(new Set([
      ...(viajeReserva.asientosBloqueados ?? viajeReserva.asientosOcupados ?? []),
      ...(viajeReserva.asientosOcupados ?? []),
      ...(viajeReserva.asientosOcupadosConductor ?? []),
      ...(viajeReserva.asientosNoDisponibles ?? []),
      ...(viajeReserva.asientosReservados ?? []),
      ...(viajeReserva.asientosReservadosPendientes ?? []),
    ]))
    : [];
  const idsAsientosPasajeros = layoutAsientosReserva
    .filter(asiento => asiento.rol !== 'conductor')
    .map(asiento => asiento.id);
  const asientosLibresPorMapa = idsAsientosPasajeros
    .filter(id => !asientosBloqueadosReserva.includes(id)).length;
  const asientosDisponiblesReserva = viajeReserva
    ? Math.max(0, Math.min(viajeReserva.asientosLibres, asientosLibresPorMapa))
    : 0;
  const cantidadSeleccionadaReserva = asientosSeleccionados.length;
  const pasajerosListosParaEnviar = cantidadSeleccionadaReserva > 0
    && pasajeros.pasajerosReserva.length >= cantidadSeleccionadaReserva
    && pasajeros.pasajerosReserva
      .slice(0, cantidadSeleccionadaReserva)
      .every(pasajero => pasajeroReservaCompleto(pasajero) && Boolean(pasajero.metodoPago));

  const mensajeEstadoReserva = asientosDisponiblesReserva <= 0
    ? 'Este viaje no tiene asientos disponibles.'
    : cantidadSeleccionadaReserva === 0
      ? 'Elegí al menos un asiento para continuar.'
      : !pasajerosListosParaEnviar
        ? 'Completá los datos y el método de pago de cada pasajero.'
        : null;

  return {
    estadoReserva,
    dispatchReserva,
    enviandoReservaRef,
    viajeReserva,
    asientosSeleccionados,
    errorSeleccionAsientos,
    enviandoReserva,
    metodosPagoDisponiblesReserva,
    mismoMetodoPagoParaTodos,
    setMismoMetodoPagoParaTodos,
    layoutAsientosReserva,
    numerosAsientosReserva,
    asientosBloqueadosReserva,
    asientosDisponiblesReserva,
    cantidadSeleccionadaReserva,
    pasajerosListosParaEnviar,
    mensajeEstadoReserva,
    ...pasajeros,
  };
}

export type EstadoReservaInicio = ReturnType<typeof useEstadoReservaInicio>;
