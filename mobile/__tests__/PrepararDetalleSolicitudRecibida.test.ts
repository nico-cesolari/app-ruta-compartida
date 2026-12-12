// Archivo: mobile/__tests__/PrepararDetalleSolicitudRecibida.test.ts
import { prepararDetalleSolicitudRecibida } from '../src/modules/reservas/presentation/utils/PrepararDetalleSolicitudRecibida';

const layout = [
  { id: 'driver', rol: 'conductor', x: 20, y: 40 },
  { id: 'front_right', rol: 'pasajero', x: 70, y: 40 },
  { id: 'rear_left', rol: 'pasajero', x: 20, y: 80 },
  { id: 'rear_right', rol: 'pasajero', x: 70, y: 80 },
];

describe('prepararDetalleSolicitudRecibida', () => {
  it('traduce los IDs de asientos a números visibles y ordenados', () => {
    const resultado = prepararDetalleSolicitudRecibida({
      asientos_ids: ['rear_right', 'front_right'],
    }, layout);

    expect(resultado.asientos).toEqual([1, 3]);
  });

  it('no muestra asientos parciales cuando algún ID no existe en el plano', () => {
    const resultado = prepararDetalleSolicitudRecibida({
      asientos_ids: ['rear_left', 'id-desconocido'],
    }, layout);

    expect(resultado.asientos).toEqual([]);
  });

  it('no repite números cuando llegan IDs de asiento duplicados', () => {
    const resultado = prepararDetalleSolicitudRecibida({
      asientos_ids: ['front_right', 'front_right'],
    }, layout);

    expect(resultado.asientos).toEqual([]);
  });

  it('ignora layouts ambiguos o con coordenadas inválidas', () => {
    const resultado = prepararDetalleSolicitudRecibida({
      asientos_ids: ['front_right'],
    }, [
      ...layout,
      { id: 'broken', rol: 'pasajero', x: Number.NaN, y: 10 },
    ]);

    expect(resultado.asientos).toEqual([1]);
  });

  it('prioriza el método de pago individual y usa el general como respaldo', () => {
    const resultado = prepararDetalleSolicitudRecibida({
      metodo_pago: 'efectivo',
      pasajeros: [
        { nombre: 'Ana', apellido: 'Pérez', metodo_pago: 'mercadopago' },
        { nombre: 'Luis', apellido: 'Gómez', metodo_pago: null },
      ],
    });

    expect(resultado.pagos).toEqual([
      { pasajero: 'Ana Pérez', metodo: 'Mercado Pago' },
      { pasajero: 'Luis Gómez', metodo: 'Efectivo' },
    ]);
  });

  it('presenta un método desconocido sin inventar una etiqueta', () => {
    const resultado = prepararDetalleSolicitudRecibida({
      metodo_pago: 'otro',
    });

    expect(resultado.pagos).toEqual([
      { pasajero: 'Reserva', metodo: 'No indicado' },
    ]);
  });

  it('no inventa asientos cuando falta el plano del vehículo', () => {
    const resultado = prepararDetalleSolicitudRecibida({
      asientos_ids: ['front_right'],
      metodo_pago: null,
    });

    expect(resultado.asientos).toEqual([]);
    expect(resultado.pagos).toEqual([]);
  });
});
