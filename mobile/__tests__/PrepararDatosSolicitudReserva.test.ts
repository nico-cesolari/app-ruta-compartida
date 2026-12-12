// Archivo: mobile/__tests__/PrepararDatosSolicitudReserva.test.ts
import { prepararDatosSolicitudReserva } from '../src/modules/reservas/application/PrepararDatosSolicitudReserva';
import type { PasajeroReservaBorrador } from '../src/modules/reservas/application/PasajerosReserva';

const pasajeroCuenta = (overrides: Partial<PasajeroReservaBorrador> = {}): PasajeroReservaBorrador => ({
  clave: 'pasajero-1',
  usuario_id: 'usuario-1',
  nombre: 'Ana',
  apellido: 'Pérez',
  fechaNacimientoTexto: '',
  nacionalidad: '',
  genero: '',
  tieneCuenta: true,
  modo: 'yo',
  pasajeroGuardadoId: null,
  guardarEnProximos: false,
  metodoPago: 'mercadopago',
  ...overrides,
});

const entrada = (overrides: Partial<Parameters<typeof prepararDatosSolicitudReserva>[0]> = {}) => ({
  viaje: { id: 'viaje-1', aceptaMascotas: true, aceptaBebes: true },
  asientosIds: ['A1'],
  pasajeros: [pasajeroCuenta()],
  motivoViaje: 'trabajo' as const,
  detalleMotivoViaje: '',
  viajaConMascota: false,
  detalleMascotas: '',
  viajaConBebe: false,
  detalleBebes: '',
  confirmoCondicionesBebe: false,
  ...overrides,
});

describe('prepararDatosSolicitudReserva', () => {
  it('crea el contrato de solicitud por pasajero sin mutar la selección', () => {
    const asientosIds = ['A1', 'A2'];
    const pasajeros = [
      pasajeroCuenta(),
      pasajeroCuenta({ clave: 'pasajero-2', usuario_id: 'usuario-2', metodoPago: 'efectivo' }),
    ];
    const resultado = prepararDatosSolicitudReserva(entrada({ asientosIds, pasajeros }));

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos).toMatchObject({
      viajeId: 'viaje-1',
      cantidadAsientos: 2,
      motivoViaje: 'trabajo',
      metodoPago: 'mercadopago',
      asientosIds: ['A1', 'A2'],
      pasajeros: [
        { usuario_id: 'usuario-1', metodo_pago: 'mercadopago' },
        { usuario_id: 'usuario-2', metodo_pago: 'efectivo' },
      ],
    });
    expect(asientosIds).toEqual(['A1', 'A2']);
  });

  it('exige y conserva el texto cuando el motivo seleccionado es Otro', () => {
    expect(prepararDatosSolicitudReserva(entrada({
      motivoViaje: 'otro',
      detalleMotivoViaje: '  ',
    }))).toEqual({
      ok: false,
      mensaje: 'Contanos cuál es el motivo de tu viaje (al menos 3 caracteres).',
    });

    const resultado = prepararDatosSolicitudReserva(entrada({
      motivoViaje: 'otro',
      detalleMotivoViaje: '  Trámite personal  ',
    }));
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos).toMatchObject({
      motivoViaje: 'otro',
      detalleMotivoViaje: 'Trámite personal',
    });

    const otroMotivo = prepararDatosSolicitudReserva(entrada({
      motivoViaje: 'medico',
      detalleMotivoViaje: 'No debe persistirse',
    }));
    expect(otroMotivo.ok).toBe(true);
    if (otroMotivo.ok) expect(otroMotivo.datos.detalleMotivoViaje).toBe('');
  });

  it('rechaza IDs de asiento vacíos o repetidos y normaliza espacios', () => {
    expect(prepararDatosSolicitudReserva(entrada({
      asientosIds: ['A1', ' A1 '],
      pasajeros: [pasajeroCuenta(), pasajeroCuenta({ clave: 'pasajero-2', usuario_id: 'usuario-2' })],
    }))).toEqual({
      ok: false,
      mensaje: 'Hay asientos repetidos en tu selección. Revisá los lugares elegidos.',
    });

    expect(prepararDatosSolicitudReserva(entrada({
      asientosIds: ['A1', '   '],
      pasajeros: [pasajeroCuenta(), pasajeroCuenta({ clave: 'pasajero-2', usuario_id: 'usuario-2' })],
    })).ok).toBe(false);

    const resultado = prepararDatosSolicitudReserva(entrada({ asientosIds: [' A1 '] }));
    expect(resultado.ok).toBe(true);
    if (resultado.ok) expect(resultado.datos.asientosIds).toEqual(['A1']);
  });

  it('rechaza mascotas no permitidas y detalles insuficientes', () => {
    expect(prepararDatosSolicitudReserva(entrada({
      viaje: { id: 'viaje-1', aceptaMascotas: false, aceptaBebes: true },
      viajaConMascota: true,
      detalleMascotas: 'Gato',
    }))).toEqual({ ok: false, mensaje: 'Este conductor no acepta mascotas en este viaje.' });

    expect(prepararDatosSolicitudReserva(entrada({
      viajaConMascota: true,
      detalleMascotas: 'No',
    }))).toEqual({ ok: false, mensaje: 'Describí el tipo o tamaño de la mascota y cómo viajará.' });
  });

  it('requiere confirmación de condiciones para viajar con bebé', () => {
    const resultado = prepararDatosSolicitudReserva(entrada({ viajaConBebe: true }));
    expect(resultado).toEqual({
      ok: false,
      mensaje: 'Confirmá que coordinaste con el conductor el espacio y el sistema de retención infantil adecuado.',
    });
  });

  it('rechaza pasajeros incompletos, sin método de pago o duplicados', () => {
    expect(prepararDatosSolicitudReserva(entrada({ pasajeros: [] }))).toEqual({
      ok: false, mensaje: 'Elegí quién ocupa cada asiento.',
    });
    expect(prepararDatosSolicitudReserva(entrada({
      pasajeros: [pasajeroCuenta({ metodoPago: null })],
    }))).toEqual({
      ok: false, mensaje: 'Elegí el método de pago del pasajero 1.',
    });
    expect(prepararDatosSolicitudReserva(entrada({
      asientosIds: ['A1', 'A2'],
      pasajeros: [pasajeroCuenta(), pasajeroCuenta({ clave: 'otro' })],
    }))).toEqual({
      ok: false,
      mensaje: 'Ana Pérez ya está asignada a otro asiento. Elegí una persona diferente.',
    });
  });

  it('valida y prepara los datos de pasajeros externos y la opción de guardarlos', () => {
    const externo = pasajeroCuenta({
      clave: 'externo',
      usuario_id: null,
      nombre: 'Juan',
      apellido: 'Gómez',
      fechaNacimientoTexto: '12/05/1990',
      nacionalidad: 'Argentina',
      genero: 'masculino',
      tieneCuenta: false,
      modo: 'cargar',
      guardarEnProximos: true,
      metodoPago: 'transferencia',
    });
    const resultado = prepararDatosSolicitudReserva(entrada({ pasajeros: [externo] }));

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.pasajeros[0]).toMatchObject({
      nombre: 'Juan',
      apellido: 'Gómez',
      nacionalidad: 'Argentina',
      genero: 'masculino',
      metodo_pago: 'transferencia',
    });
    expect(resultado.pasajerosParaGuardar).toHaveLength(1);
    expect(resultado.pasajerosParaGuardar[0]).not.toHaveProperty('metodo_pago');
  });

  it('rechaza una persona externa menor de edad', () => {
    const menor = pasajeroCuenta({
      usuario_id: null,
      nombre: 'Lucía',
      apellido: 'Paz',
      fechaNacimientoTexto: '12/05/2015',
      nacionalidad: 'Argentina',
      genero: 'femenino',
      tieneCuenta: false,
      modo: 'cargar',
    });
    expect(prepararDatosSolicitudReserva(entrada({ pasajeros: [menor] }))).toEqual({
      ok: false,
      mensaje: 'El pasajero debe tener al menos 18 años.',
    });
  });
});
