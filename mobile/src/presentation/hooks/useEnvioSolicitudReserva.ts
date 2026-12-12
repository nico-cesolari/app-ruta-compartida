// Archivo: mobile/src/presentation/hooks/useEnvioSolicitudReserva.ts
import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject } from 'react';
import * as Crypto from 'expo-crypto';
import type { Ride, LayoutAsiento } from '../../modules/viajes';
import {
  prepararDatosSolicitudReserva,
  type PasajeroReservaBorrador,
  type SolicitudCreada,
  type EstadoSolicitudReserva,
  type AccionEstadoReservaViaje,
} from '../../modules/reservas';
import type { MotivoViajeReserva } from '../../modules/reservas/domain/SolicitudReserva';
import type { ViajeDto, PasajeroReservaDto } from '../../data/datasources/ViajesApi';

export interface EntradaEnvioSolicitudReserva {
  viaje: Ride;
  asientosSeleccionados: string[];
  asientosDisponibles: number;
  pasajeros: PasajeroReservaBorrador[];
  motivoViaje: MotivoViajeReserva | null;
  detalleMotivoViaje: string;
  viajaConMascota: boolean;
  detalleMascotas: string;
  viajaConBebe: boolean;
  detalleBebes: string;
  confirmoCondicionesBebe: boolean;
}

interface OpcionesEnvioSolicitudReserva {
  dispatch: Dispatch<AccionEstadoReservaViaje>;
  enviandoRef: MutableRefObject<boolean>;
  validarAsientos: (ids: string[], disponibles: number) => string | null;
  layoutPredeterminado: LayoutAsiento[];
  solicitar: (
    datos: Parameters<import('../../modules/reservas').ReservaRepository['solicitar']>[0],
    claveIdempotencia?: string,
  ) => Promise<SolicitudCreada>;
  guardarPasajero: (pasajero: PasajeroReservaDto) => Promise<unknown>;
  obtenerViaje: (viajeId: string) => Promise<ViajeDto>;
  recargar: () => Promise<unknown>;
  animarCierre: () => Promise<void>;
  limpiarPasajeros: () => void;
  alConfirmar: (viaje: Ride, cantidad: number, estado: EstadoSolicitudReserva, solicitud: SolicitudCreada) => void;
}

/** Orquesta el envío, persistencia opcional de acompañantes y reconciliación ante conflictos de asientos. */
export function useEnvioSolicitudReserva({
  dispatch,
  enviandoRef,
  validarAsientos,
  layoutPredeterminado,
  solicitar,
  guardarPasajero,
  obtenerViaje,
  recargar,
  animarCierre,
  limpiarPasajeros,
  alConfirmar,
}: OpcionesEnvioSolicitudReserva) {
  const montadaRef = useRef(true);
  const claveIdempotenciaRef = useRef<{ huella: string; clave: string } | null>(null);

  useEffect(() => {
    montadaRef.current = true;
    return () => { montadaRef.current = false; };
  }, []);

  const reservar = useCallback(async (entrada: EntradaEnvioSolicitudReserva) => {
    if (enviandoRef.current) return;
    const errorAsientos = validarAsientos(entrada.asientosSeleccionados, entrada.asientosDisponibles);
    if (errorAsientos) {
      dispatch({ tipo: 'error-validacion', mensaje: errorAsientos });
      return;
    }

    const preparado = prepararDatosSolicitudReserva({
      viaje: entrada.viaje,
      asientosIds: entrada.asientosSeleccionados,
      pasajeros: entrada.pasajeros,
      motivoViaje: entrada.motivoViaje,
      detalleMotivoViaje: entrada.detalleMotivoViaje,
      viajaConMascota: entrada.viajaConMascota,
      detalleMascotas: entrada.detalleMascotas,
      viajaConBebe: entrada.viajaConBebe,
      detalleBebes: entrada.detalleBebes,
      confirmoCondicionesBebe: entrada.confirmoCondicionesBebe,
    });
    if (!preparado.ok) {
      dispatch({ tipo: 'error-validacion', mensaje: preparado.mensaje });
      return;
    }

    enviandoRef.current = true;
    dispatch({ tipo: 'iniciar-envio' });
    try {
      // Conserva la misma clave si el POST pudo confirmarse pero la respuesta se perdió.
      const huella = JSON.stringify(preparado.datos);
      if (!claveIdempotenciaRef.current || claveIdempotenciaRef.current.huella !== huella) {
        claveIdempotenciaRef.current = { huella, clave: Crypto.randomUUID() };
      }
      const claveIdempotencia = claveIdempotenciaRef.current.clave;
      const solicitud = await solicitar(preparado.datos, claveIdempotencia);
      if (preparado.pasajerosParaGuardar.length > 0) {
        await Promise.all(preparado.pasajerosParaGuardar.map(pasajero =>
          guardarPasajero(pasajero).catch(() => null),
        ));
      }
      await animarCierre();
      if (!montadaRef.current) return;
      limpiarPasajeros();
      dispatch({ tipo: 'confirmar-envio' });
      // La reserva ya está confirmada: una recarga fallida no debe invalidar el éxito.
      void recargar().catch(() => undefined);
      alConfirmar(entrada.viaje, preparado.datos.cantidadAsientos, solicitud.estado, solicitud);
      if (claveIdempotenciaRef.current?.huella === huella) {
        claveIdempotenciaRef.current = null;
      }
    } catch (error) {
      if (!montadaRef.current) return;
      const mensaje = error instanceof Error ? error.message : 'No se pudo enviar la solicitud.';
      dispatch({ tipo: 'fallo-envio', mensaje });
      try {
        const detalle = await obtenerViaje(entrada.viaje.id);
        if (!montadaRef.current) return;
        dispatch({
          tipo: 'actualizar-viaje',
          viaje: {
            ...entrada.viaje,
            asientosLibres: detalle.asientos_disponibles ?? entrada.viaje.asientosLibres,
            layoutAsientos: detalle.layout_asientos ?? entrada.viaje.layoutAsientos,
            asientosOcupados: detalle.asientos_ocupados ?? entrada.viaje.asientosOcupados ?? [],
            asientosOcupadosConductor: detalle.asientos_ocupados_conductor ?? entrada.viaje.asientosOcupadosConductor ?? [],
            asientosNoDisponibles: detalle.asientos_no_disponibles ?? entrada.viaje.asientosNoDisponibles ?? [],
            asientosReservados: detalle.asientos_reservados ?? entrada.viaje.asientosReservados ?? [],
            asientosReservadosPendientes: detalle.asientos_reservados_pendientes ?? entrada.viaje.asientosReservadosPendientes ?? [],
            asientosBloqueados: detalle.asientos_bloqueados
              ?? detalle.asientos_ocupados
              ?? entrada.viaje.asientosBloqueados
              ?? [],
          },
        });
        const bloqueados = detalle.asientos_bloqueados ?? detalle.asientos_ocupados ?? [];
        const layout = detalle.layout_asientos ?? entrada.viaje.layoutAsientos ?? layoutPredeterminado;
        const idsValidos = layout.filter(asiento => asiento.rol !== 'conductor').map(asiento => asiento.id);
        dispatch({
          tipo: 'reconciliar-asientos',
          idsValidos,
          bloqueados,
          maximo: detalle.asientos_disponibles ?? 0,
        });
      } catch {
        // Se conserva el error original si tampoco se pudo recuperar el estado del viaje.
      }
      try {
        await recargar();
      } catch {
        // El formulario conserva la selección actual para que el pasajero pueda reintentar.
      }
    } finally {
      enviandoRef.current = false;
    }
  }, [
    alConfirmar, animarCierre, dispatch, enviandoRef, guardarPasajero, layoutPredeterminado,
    limpiarPasajeros, obtenerViaje, recargar, solicitar, validarAsientos,
  ]);

  return { reservar };
}
