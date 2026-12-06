/**
 * Archivo: mobile/__tests__/EstadoReservaViaje.test.ts
 * Responsabilidad: Verifica las transiciones y las invariantes del flujo de solicitud de reserva.
 * Diseño de sistemas: pruebas unitarias del patrón State / Reducer con Arrange–Act–Assert.
 * Principio SOLID: SRP: cada caso protege una transición observable sin renderizar la interfaz.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import type { Ride } from '../src/modules/viajes';
import {
  ESTADO_RESERVA_VIAJE_INICIAL,
  reducirEstadoReservaViaje,
  type EstadoReservaViaje,
} from '../src/modules/reservas';

const viaje: Ride = {
  id: 'viaje-prueba',
  conductor: 'Conductora de prueba',
  origen: 'Villa María',
  destino: 'Córdoba',
  salida: 'Mañana · 10:00',
  fechaSalidaISO: '2026-11-01T10:00:00-03:00',
  asientosLibres: 2,
  precio: 3000,
  aceptaPaquetes: false,
  valoracion: 4.8,
};

function abrirReserva(): EstadoReservaViaje {
  return reducirEstadoReservaViaje(ESTADO_RESERVA_VIAJE_INICIAL, {
    tipo: 'abrir',
    viaje,
    metodoPago: null,
  });
}

function prepararEnvio(): EstadoReservaViaje {
  const conAsiento = reducirEstadoReservaViaje(abrirReserva(), {
    tipo: 'seleccionar-asientos',
    asientos: ['front_right'],
  });
  return reducirEstadoReservaViaje(conAsiento, {
    tipo: 'seleccionar-metodo-pago',
    metodoPago: 'efectivo',
  });
}

describe('EstadoReservaViaje (State / Reducer)', () => {
  it('abre el flujo con selección limpia y sin método de pago preseleccionado', () => {
    expect(abrirReserva()).toEqual({
      tipo: 'seleccion',
      viaje,
      asientos: [],
      metodoPago: null,
    });
  });

  it('impide cerrar o abrir otra reserva mientras la solicitud está en vuelo', () => {
    const enviando = reducirEstadoReservaViaje(prepararEnvio(), { tipo: 'iniciar-envio' });
    expect(reducirEstadoReservaViaje(enviando, { tipo: 'cerrar' })).toEqual(enviando);
    expect(reducirEstadoReservaViaje(enviando, {
      tipo: 'abrir',
      viaje: { ...viaje, id: 'otro-viaje' },
      metodoPago: 'transferencia',
    })).toEqual(enviando);
  });

  it('permite recuperarse de un error al modificar la selección', () => {
    const conError = reducirEstadoReservaViaje(abrirReserva(), {
      tipo: 'error-validacion',
      mensaje: 'Elegí al menos un asiento.',
    });
    expect(conError.tipo).toBe('error');
    const corregido = reducirEstadoReservaViaje(conError, {
      tipo: 'seleccionar-asientos',
      asientos: ['front_right'],
    });
    expect(corregido).toMatchObject({
      tipo: 'seleccion',
      asientos: ['front_right'],
      metodoPago: null,
    });
  });

  it('conserva el error pero reconcilia asientos que ya no están disponibles', () => {
    const seleccionada = reducirEstadoReservaViaje(abrirReserva(), {
      tipo: 'seleccionar-asientos',
      asientos: ['front_right', 'rear_left'],
    });
    const conPago = reducirEstadoReservaViaje(seleccionada, {
      tipo: 'seleccionar-metodo-pago',
      metodoPago: 'efectivo',
    });
    const enviando = reducirEstadoReservaViaje(conPago, { tipo: 'iniciar-envio' });
    const conError = reducirEstadoReservaViaje(enviando, {
      tipo: 'fallo-envio',
      mensaje: 'El asiento cambió de disponibilidad.',
    });
    expect(reducirEstadoReservaViaje(conError, {
      tipo: 'reconciliar-asientos',
      idsValidos: ['front_right', 'rear_left', 'rear_middle'],
      bloqueados: ['rear_left'],
      maximo: 1,
    })).toMatchObject({
      tipo: 'error',
      asientos: ['front_right'],
      mensaje: 'El asiento cambió de disponibilidad.',
    });
  });

  it('no inicia el envío sin asientos seleccionados', () => {
    const abierta = abrirReserva();
    expect(reducirEstadoReservaViaje(abierta, { tipo: 'iniciar-envio' })).toEqual(abierta);
  });

  it('inicia el envío con asientos aunque el pago se valide por pasajero', () => {
    const abierta = abrirReserva();
    const conAsiento = reducirEstadoReservaViaje(abierta, {
      tipo: 'seleccionar-asientos',
      asientos: ['front_right'],
    });

    expect(conAsiento).toMatchObject({ tipo: 'seleccion', metodoPago: null });
    expect(reducirEstadoReservaViaje(conAsiento, { tipo: 'iniciar-envio' })).toMatchObject({
      tipo: 'enviando',
      asientos: ['front_right'],
      metodoPago: null,
    });
  });

  it('cierra el flujo después de confirmar la solicitud', () => {
    const enviando = reducirEstadoReservaViaje(prepararEnvio(), { tipo: 'iniciar-envio' });
    expect(reducirEstadoReservaViaje(enviando, { tipo: 'confirmar-envio' })).toEqual(
      ESTADO_RESERVA_VIAJE_INICIAL,
    );
  });
});
