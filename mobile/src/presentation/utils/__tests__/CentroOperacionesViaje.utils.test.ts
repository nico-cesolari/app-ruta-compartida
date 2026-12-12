// Archivo: mobile/src/presentation/utils/__tests__/CentroOperacionesViaje.utils.test.ts
import {
  calcularTotalCobrado,
  resumirCobrosPorMoneda,
  indexarPagosQrPorAsiento,
  textoEstadoPagoQr,
  calcularTotalComprometido,
  resolverEtapaOperativa,
  resumirCentroOperaciones,
  prepararDestinatariosAvisoMasivo,
} from '../CentroOperacionesViaje.utils';

describe('resolverEtapaOperativa', () => {
  const ahora = new Date('2026-11-27T15:00:00-03:00').getTime();

  it('prioriza cancelación y finalización sobre el seguimiento', () => {
    expect(resolverEtapaOperativa('cancelado', true, '2026-11-27T14:00:00-03:00', ahora))
      .toBe('cancelado');
    expect(resolverEtapaOperativa('finalizado', true, '2026-11-27T14:00:00-03:00', ahora))
      .toBe('finalizado');
  });

  it('reconoce un viaje en curso solo cuando el backend informa seguimiento activo', () => {
    expect(resolverEtapaOperativa('publicado', true, '2026-11-27T14:00:00-03:00', ahora))
      .toBe('en_curso');
  });

  it('distingue un viaje programado de uno cuya salida ya llegó', () => {
    expect(resolverEtapaOperativa('publicado', false, '2026-11-27T16:00:00-03:00', ahora))
      .toBe('programado');
    expect(resolverEtapaOperativa('completo', false, '2026-11-27T14:00:00-03:00', ahora))
      .toBe('listo_para_salir');
  });
});

describe('resumirCentroOperaciones', () => {
  it('cuenta reservas y plazas separadas, y excluye envíos finalizados', () => {
    expect(resumirCentroOperaciones(
      [
        { estado: 'pendiente', cantidad_asientos: 2 },
        { estado: 'aceptada', cantidad_asientos: 3 },
        { estado: 'aceptada', cantidad_asientos: 1 },
        { estado: 'rechazada', cantidad_asientos: 2 },
      ],
      [
        { estado: 'pendiente' },
        { estado: 'pendiente_pago' },
        { estado: 'aceptado' },
        { estado: 'entregado' },
        { estado: 'cancelado' },
      ],
    )).toEqual({
      reservasPendientes: 1,
      reservasConfirmadas: 2,
      pasajerosConfirmados: 4,
      enviosActivos: 3,
      enviosPendientes: 2,
    });
  });
});

describe('calcularTotalCobrado', () => {
  it('suma solo cobros pagados y excluye pendientes, reintegros y estados desconocidos', () => {
    expect(calcularTotalCobrado([
      { estado_pago: 'pagado', importe: 1200 },
      { estado_pago: 'pendiente', importe: 800 },
      { estado_pago: 'reintegrado', importe: 400 },
      { importe: 300 },
    ])).toBe(1200);
  });

  it('filtra el total para no mezclar monedas', () => {
    expect(calcularTotalCobrado([
      { estado_pago: 'pagado', importe: 1200, moneda_codigo: 'ARS' },
      { estado_pago: 'pagado', importe: 10, moneda_codigo: 'USD' },
      { estado_pago: 'pagado', importe: 300 },
      { estado_pago: 'reintegrado', importe: 500, moneda_codigo: 'ARS' },
    ], 2, 'ARS')).toBe(1500);
  });

  it('evita importes negativos y redondea según la precisión de la moneda', () => {
    expect(calcularTotalCobrado([
      { estado_pago: 'pagado', importe: 10.555 },
      { estado_pago: 'pagado', importe: -50 },
      { estado_pago: 'pendiente', importe: 20 },
    ], 2)).toBe(10.56);
  });
});

describe('resumirCobrosPorMoneda', () => {
  it('agrupa solo pagos acreditados por moneda y conserva la precisión', () => {
    expect(resumirCobrosPorMoneda([
      { estado_pago: 'pagado', importe: 1250.5, moneda_codigo: 'ARS', moneda_decimales: 2 },
      { estado_pago: 'pagado', importe: 1.234, moneda_codigo: 'USD', moneda_decimales: 3 },
      { estado_pago: 'pagado', importe: 2.001, moneda_codigo: 'USD', moneda_decimales: 3 },
      { estado_pago: 'pendiente', importe: 99, moneda_codigo: 'USD', moneda_decimales: 3 },
      { estado_pago: 'reintegrado', importe: 50, moneda_codigo: 'ARS', moneda_decimales: 2 },
    ], 'ARS')).toEqual([
      { moneda_codigo: 'ARS', moneda_decimales: 2, total: 1250.5, cantidad: 1 },
      { moneda_codigo: 'USD', moneda_decimales: 3, total: 3.235, cantidad: 2 },
    ]);
  });

  it('usa la moneda y precisión predeterminadas para registros históricos incompletos', () => {
    expect(resumirCobrosPorMoneda([
      { estado_pago: 'pagado', importe: 20, moneda_decimales: null },
    ], 'ars')).toEqual([
      { moneda_codigo: 'ARS', moneda_decimales: 2, total: 20, cantidad: 1 },
    ]);
  });
});

describe('calcularTotalComprometido', () => {
  it('suma solo reservas aceptadas usando el precio acordado o el del viaje', () => {
    expect(calcularTotalComprometido(
      [
        { estado: 'aceptada', cantidad_asientos: 2, precio_por_asiento: 1250.5 },
        { estado: 'aceptada', cantidad_asientos: 1 },
        { estado: 'pendiente', cantidad_asientos: 4, precio_por_asiento: 9999 },
        { estado: 'rechazada', cantidad_asientos: 3 },
      ],
      900,
      2,
    )).toBe(3401);
  });

  it('evita importes negativos y redondea según la precisión de la moneda', () => {
    expect(calcularTotalComprometido(
      [
        { estado: 'aceptada', cantidad_asientos: 2, precio_por_asiento: 10.555 },
        { estado: 'aceptada', cantidad_asientos: 1, precio_por_asiento: -50 },
      ],
      100,
      2,
    )).toBe(21.11);
  });
});


describe('prepararDestinatariosAvisoMasivo', () => {
  const solicitudes = [
    { id: 's-1', pasajero_id: 'p-1', estado: 'aceptada' },
    { id: 's-2', pasajero_id: 'p-2', estado: 'aceptada' },
    { id: 's-3', pasajero_id: 'p-3', estado: 'pendiente' },
    { id: 's-4', pasajero_id: 'p-4', estado: 'rechazada' },
  ];
  const conversaciones = [
    { id: 'c-1', viaje_id: 'v-1', pasajero_id: 'p-1', conductor_id: 'd-1' },
    { id: 'c-2', viaje_id: 'v-1', pasajero_id: 'p-2', conductor_id: 'd-1' },
    { id: 'c-3', viaje_id: 'v-2', pasajero_id: 'p-3', conductor_id: 'd-1' },
    { id: 'c-4', viaje_id: 'v-1', pasajero_id: 'p-4', conductor_id: 'd-2' },
    { id: 'c-5', viaje_id: 'v-1', pasajero_id: 'p-3', conductor_id: 'd-1' },
  ];

  it('resuelve chats privados de solicitudes pendientes y confirmadas del mismo viaje y conductor', () => {
    expect(prepararDestinatariosAvisoMasivo(
      solicitudes,
      conversaciones,
      'v-1',
      'd-1',
      new Set(['s-1', 's-2', 's-3', 's-4']),
    )).toEqual({
      destinatarios: [
        { solicitudId: 's-1', pasajeroId: 'p-1', conversacionId: 'c-1' },
        { solicitudId: 's-2', pasajeroId: 'p-2', conversacionId: 'c-2' },
        { solicitudId: 's-3', pasajeroId: 'p-3', conversacionId: 'c-5' },
      ],
      sinConversacion: [],
    });
  });

  it('devuelve por separado las solicitudes activas seleccionadas sin chat coincidente', () => {
    expect(prepararDestinatariosAvisoMasivo(
      solicitudes,
      conversaciones.slice(0, 1),
      'v-1',
      'd-1',
      new Set(['s-1', 's-2']),
    )).toEqual({
      destinatarios: [
        { solicitudId: 's-1', pasajeroId: 'p-1', conversacionId: 'c-1' },
      ],
      sinConversacion: ['s-2'],
    });
  });

  it('deja para revisión las solicitudes activas sin identidad de pasajero', () => {
    expect(prepararDestinatariosAvisoMasivo(
      [{ id: 's-sin-pasajero', pasajero_id: '', estado: 'pendiente' }],
      [],
      'v-1',
      'd-1',
      new Set(['s-sin-pasajero']),
    )).toEqual({
      destinatarios: [],
      sinConversacion: ['s-sin-pasajero'],
    });
  });

  it('no duplica el envío si una persona aparece en más de una reserva seleccionada', () => {
    expect(prepararDestinatariosAvisoMasivo(
      [
        { id: 's-1', pasajero_id: 'p-1', estado: 'aceptada' },
        { id: 's-1-repetida', pasajero_id: 'p-1', estado: 'aceptada' },
      ],
      conversaciones,
      'v-1',
      'd-1',
      new Set(['s-1', 's-1-repetida']),
    ).destinatarios).toEqual([
      { solicitudId: 's-1', pasajeroId: 'p-1', conversacionId: 'c-1' },
    ]);
  });
});

describe('indexarPagosQrPorAsiento', () => {
  it('conserva el intento QR más reciente de cada asiento', () => {
    const pagos = [
      {
        solicitud_id: 's-1', asiento_numero: 1, estado: 'pendiente',
        creado_en: '2026-12-02T12:00:00Z',
      },
      {
        solicitud_id: 's-1', asiento_numero: 2, estado: 'pendiente',
        creado_en: '2026-12-02T12:10:00Z',
      },
      {
        solicitud_id: 's-1', asiento_numero: 1, estado: 'vencido',
        creado_en: '2026-12-02T11:00:00Z',
      },
      {
        solicitud_id: 's-1', asiento_numero: 1, estado: 'creando',
        creado_en: '2026-12-02T12:30:00Z',
      },
    ];
    const resultado = indexarPagosQrPorAsiento(pagos);
    expect(resultado.get('s-1:1')?.estado).toBe('creando');
    expect(resultado.get('s-1:2')?.estado).toBe('pendiente');
    expect(resultado.size).toBe(2);
  });

  it('ignora asientos inválidos y no mezcla solicitudes distintas', () => {
    const resultado = indexarPagosQrPorAsiento([
      { solicitud_id: '', asiento_numero: 1, estado: 'pendiente', creado_en: '2026-12-02T12:00:00Z' },
      { solicitud_id: 's-1', asiento_numero: 0, estado: 'pendiente', creado_en: '2026-12-02T12:00:00Z' },
      { solicitud_id: 's-1', asiento_numero: 1, estado: 'pendiente', creado_en: '2026-12-02T12:00:00Z' },
      { solicitud_id: 's-2', asiento_numero: 1, estado: 'pago_duplicado', creado_en: '2026-12-02T12:01:00Z' },
    ]);
    expect(resultado.size).toBe(2);
    expect(resultado.get('s-1:1')?.estado).toBe('pendiente');
    expect(resultado.get('s-2:1')?.estado).toBe('pago_duplicado');
  });
});

describe('textoEstadoPagoQr', () => {
  const ahora = new Date('2026-12-02T15:00:00Z').getTime();
  const pago = {
    solicitud_id: 's-1',
    asiento_numero: 1,
    creado_en: '2026-12-02T12:00:00Z',
  };

  it('distingue un QR pendiente vigente de uno vencido según su expiración', () => {
    expect(textoEstadoPagoQr({
      ...pago, estado: 'pendiente', expira_en: Math.floor(ahora / 1000) + 60,
    }, ahora)).toBe('QR de Mercado Pago pendiente de pago');
    expect(textoEstadoPagoQr({
      ...pago, estado: 'pendiente', expira_en: Math.floor(ahora / 1000) - 60,
    }, ahora)).toBe('QR vencido · actualizá la conciliación');
  });

  it('mantiene pagos duplicados y casos de revisión fuera de los confirmados', () => {
    expect(textoEstadoPagoQr({ ...pago, estado: 'pago_duplicado' }))
      .toContain('no registres otro cobro');
    expect(textoEstadoPagoQr({ ...pago, estado: 'requiere_revision' }))
      .toContain('no registres otro cobro');
    expect(textoEstadoPagoQr({ ...pago, estado: 'pagado' }))
      .toContain('actualizá el libro antes de registrar otro cobro');
  });
});
