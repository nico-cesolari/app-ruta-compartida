// Archivo: mobile/src/modules/reservas/application/EstadoReservaViaje.ts
/** Define los estados posibles y las transiciones del formulario de solicitud de reserva. */
import type { Ride } from '../../viajes';

export type EstadoReservaViaje =
  | { tipo: 'cerrada' }
  | {
      tipo: 'seleccion';
      viaje: Ride;
      asientos: string[];
      metodoPago: string | null;
    }
  | {
      tipo: 'enviando';
      viaje: Ride;
      asientos: string[];
      metodoPago: string | null;
    }
  | {
      tipo: 'error';
      viaje: Ride;
      asientos: string[];
      metodoPago: string | null;
      mensaje: string;
    };

export type AccionEstadoReservaViaje =
  | { tipo: 'abrir'; viaje: Ride; metodoPago?: string | null }
  | { tipo: 'cerrar' }
  | { tipo: 'seleccionar-asientos'; asientos: string[] }
  | { tipo: 'reconciliar-asientos'; idsValidos: string[]; bloqueados: string[]; maximo: number }
  | { tipo: 'seleccionar-metodo-pago'; metodoPago: string | null }
  | { tipo: 'error-validacion'; mensaje: string }
  | { tipo: 'iniciar-envio' }
  | { tipo: 'fallo-envio'; mensaje: string }
  | { tipo: 'actualizar-viaje'; viaje: Ride }
  | { tipo: 'confirmar-envio' };

export const ESTADO_RESERVA_VIAJE_INICIAL: EstadoReservaViaje = { tipo: 'cerrada' };

/**
 * Reduce los eventos de la hoja de reserva a transiciones explícitas.
 * La función es pura: no actualiza datos externos y se puede probar sin React Native.
 */
export function reducirEstadoReservaViaje(
  estado: EstadoReservaViaje,
  accion: AccionEstadoReservaViaje,
): EstadoReservaViaje {
  switch (accion.tipo) {
    case 'abrir':
      if (estado.tipo === 'enviando') return estado;
      return {
        tipo: 'seleccion',
        viaje: accion.viaje,
        asientos: [],
        metodoPago: accion.metodoPago ?? null,
      };

    case 'cerrar':
      // Evita cerrar la hoja mientras la solicitud está en vuelo.
      return estado.tipo === 'enviando' ? estado : ESTADO_RESERVA_VIAJE_INICIAL;

    case 'seleccionar-asientos':
      if (estado.tipo === 'cerrada' || estado.tipo === 'enviando') return estado;
      // Corregir la selección elimina el error anterior y vuelve al estado interactivo.
      return {
        tipo: 'seleccion',
        viaje: estado.viaje,
        asientos: accion.asientos,
        metodoPago: estado.metodoPago,
      };

    case 'reconciliar-asientos': {
      if (estado.tipo === 'cerrada') return estado;
      const idsValidos = new Set(accion.idsValidos);
      const bloqueados = new Set(accion.bloqueados);
      const asientos = estado.asientos
        .filter(id => idsValidos.has(id) && !bloqueados.has(id))
        .slice(0, Math.max(0, accion.maximo));
      // Mantiene el error de red/servidor visible mientras corrige la selección obsoleta.
      return { ...estado, asientos };
    }

    case 'seleccionar-metodo-pago':
      if (estado.tipo === 'cerrada' || estado.tipo === 'enviando') return estado;
      return { ...estado, metodoPago: accion.metodoPago };

    case 'error-validacion':
      if (estado.tipo === 'cerrada' || estado.tipo === 'enviando') return estado;
      return {
        tipo: 'error',
        viaje: estado.viaje,
        asientos: estado.asientos,
        metodoPago: estado.metodoPago,
        mensaje: accion.mensaje,
      };

    case 'iniciar-envio':
      if (estado.tipo !== 'seleccion' && estado.tipo !== 'error') return estado;
      // El pago se elige por pasajero en el formulario actual; reservar() valida que
      // cada persona tenga uno antes de despachar esta acción. No exigir el campo
      // legado estado.metodoPago evita dejar el envío en estado interactivo.
      if (estado.asientos.length === 0) return estado;
      return {
        tipo: 'enviando',
        viaje: estado.viaje,
        asientos: estado.asientos,
        metodoPago: estado.metodoPago,
      };

    case 'fallo-envio':
      if (estado.tipo !== 'enviando') return estado;
      return {
        tipo: 'error',
        viaje: estado.viaje,
        asientos: estado.asientos,
        metodoPago: estado.metodoPago,
        mensaje: accion.mensaje,
      };

    case 'actualizar-viaje':
      if (estado.tipo === 'cerrada' || estado.viaje.id !== accion.viaje.id) return estado;
      return { ...estado, viaje: accion.viaje };

    case 'confirmar-envio':
      // La API ya confirmó el envío. Cerrar siempre la hoja evita dejar el Modal
      // invisible montado si el estado visual no llegó a "enviando".
      return ESTADO_RESERVA_VIAJE_INICIAL;
  }
}
