// Archivo: mobile/src/modules/viajes/application/PrepararEstadoCobro.test.ts
import {
  construirPasajerosCobro,
  prepararEstadosPago,
  type PasajeroCobro,
} from './PrepararEstadoCobro';

describe('reglas de cobro por asiento', () => {
  it('asigna identidades estables para cada asiento y acompañante', () => {
    expect(construirPasajerosCobro([
      { id: 'reserva-1', cantidad_asientos: 3, pasajero_nombre: 'Ana Pérez' },
    ])).toEqual([
      { id: 'reserva-1', nombre: 'Ana Pérez' },
      { id: 'reserva-1:asiento:2', nombre: 'Acompañante 2 de Ana Pérez' },
      { id: 'reserva-1:asiento:3', nombre: 'Acompañante 3 de Ana Pérez' },
    ]);
  });

  it('respalda nombres vacíos y normaliza cantidades inválidas', () => {
    expect(construirPasajerosCobro([
      { id: 'sin-nombre', cantidad_asientos: 0, pasajero_nombre: ' ' },
      { id: 'no-numero', cantidad_asientos: Number.NaN },
    ])).toEqual([
      { id: 'sin-nombre', nombre: 'Pasajero' },
      { id: 'no-numero', nombre: 'Pasajero' },
    ]);
  });

  it('no crea listas vacías para cantidades negativas o no finitas', () => {
    expect(construirPasajerosCobro([
      { id: 'negativo', cantidad_asientos: -4 },
      { id: 'infinito', cantidad_asientos: Number.POSITIVE_INFINITY },
    ])).toEqual([
      { id: 'negativo', nombre: 'Pasajero' },
      { id: 'infinito', nombre: 'Pasajero' },
    ]);
  });

  it('da prioridad absoluta al estado confirmado por el servidor', () => {
    const pasajeros: PasajeroCobro[] = [
      { id: 'a', nombre: 'A' },
      { id: 'b', nombre: 'B' },
      { id: 'c', nombre: 'C' },
    ];

    expect(prepararEstadosPago(
      pasajeros,
      { a: 'pagado' },
      { a: 'pendiente', b: 'pagando', c: 'pagado' },
    )).toEqual({
      a: 'pagado',
      b: 'pagando',
      c: 'pendiente',
    });
  });

  it('no recupera pagos marcados localmente sin confirmación del backend', () => {
    const pasajeros = [{ id: 'a', nombre: 'Ana' }];

    expect(prepararEstadosPago(
      pasajeros,
      {},
      { a: 'pagado' },
    )).toEqual({ a: 'pendiente' });
  });

  it('devuelve estados pendientes para pasajeros nuevos', () => {
    expect(prepararEstadosPago(
      [{ id: 'nuevo', nombre: 'Nuevo' }],
      {},
      {},
    )).toEqual({ nuevo: 'pendiente' });
  });
});
