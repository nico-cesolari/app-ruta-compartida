// Archivo: mobile/__tests__/useCobroViaje.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { Share } from 'react-native';
import type { ResultadoConfirmacionCobro, ResultadoQrCobro } from '../src/modules/viajes';
import type { SolicitudDto } from '../src/modules/reservas';
import { useCobroViaje } from '../src/presentation/hooks/useCobroViaje';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));

const qr: ResultadoQrCobro = {
  viaje_id: 'viaje-1',
  link_cobro: 'https://link.mercadopago.com.ar/ruta-compartida',
  qr_svg: '<svg />',
  qr_matriz: [[true]],
  destino_cobro: 'Cuenta Mercado Pago del conductor',
  importe: null,
  moneda_codigo: 'ARS',
  moneda_decimales: 2,
  nota: 'Pago manual',
  estados_pago: {},
};

const pasajero = { id: 'solicitud-1', nombre: 'Ana Pérez' };

function crearOpciones() {
  const solicitud = {
    id: 'solicitud-1',
    estado: 'aceptada',
    cantidad_asientos: 1,
    pasajero_nombre: 'Ana Pérez',
  } as unknown as SolicitudDto;

  return {
    viajeId: 'viaje-1',
    precioPorAsiento: 2000,
    viajesApi: {
      generarQrCobroViaje: jest.fn().mockResolvedValue(qr),
      obtenerSolicitudes: jest.fn().mockResolvedValue([solicitud]),
      confirmarPagoPasajero: jest.fn().mockResolvedValue({
        ok: true,
        pasajero_id: pasajero.id,
        estado: 'pagado',
        importe: 2000,
        moneda_codigo: 'ARS',
        confirmado_en: '2026-11-27T21:00:00',
        confirmado_por: 'conductor-1',
        id: 'cobro-1',
        repetido: false,
      } satisfies ResultadoConfirmacionCobro),
    },
    ocupado: false,
    alCambiarOcupado: jest.fn(),
    alertar: jest.fn(),
    alCambiarError: jest.fn(),
  };
}

function respuestaCompartida(): Awaited<ReturnType<typeof Share.share>> {
  return { action: Share.sharedAction, activityType: undefined };
}

describe('useCobroViaje', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('permite reenviar un enlace ya compartido y solo confirma cuando responde el backend', async () => {
    const opciones = crearOpciones();
    const compartir = jest.spyOn(Share, 'share')
      .mockResolvedValue(respuestaCompartida());
    const { result } = renderHook(() => useCobroViaje(opciones));

    await act(async () => result.current.generar());
    await act(async () => result.current.compartirPasajero(pasajero));

    expect(result.current.estadosPago[pasajero.id]).toBe('pagando');
    expect(opciones.viajesApi.confirmarPagoPasajero).not.toHaveBeenCalled();

    await act(async () => result.current.compartirPasajero(pasajero));

    expect(compartir).toHaveBeenCalledTimes(2);
    expect(result.current.estadosPago[pasajero.id]).toBe('pagando');
    expect(result.current.compartiendoPasajeros[pasajero.id]).toBeUndefined();

    await act(async () => result.current.confirmarPago(pasajero.id));

    expect(opciones.viajesApi.confirmarPagoPasajero).toHaveBeenCalledWith('viaje-1', pasajero.id);
    expect(result.current.estadosPago[pasajero.id]).toBe('pagado');
  });

  it('no muestra una lista vacía cuando falla la consulta de reservas aceptadas', async () => {
    const opciones = crearOpciones();
    opciones.viajesApi.obtenerSolicitudes.mockRejectedValue(
      new Error('No se pudieron cargar las reservas aceptadas.'),
    );
    const { result } = renderHook(() => useCobroViaje(opciones));

    await act(async () => result.current.generar());

    expect(result.current.visible).toBe(false);
    expect(result.current.qr).toBeNull();
    expect(result.current.pasajeros).toEqual([]);
    expect(opciones.alertar).toHaveBeenCalledWith(
      'No se pudo preparar el cobro',
      'No se pudieron cargar las reservas aceptadas.',
    );
    expect(opciones.alCambiarOcupado).toHaveBeenNthCalledWith(1, true);
    expect(opciones.alCambiarOcupado).toHaveBeenLastCalledWith(false);
  });

  it('evita abrir dos cuadros nativos de compartir para el mismo pasajero', async () => {
    const opciones = crearOpciones();
    let liberar!: (respuesta: Awaited<ReturnType<typeof Share.share>>) => void;
    const solicitudCompartir = new Promise<Awaited<ReturnType<typeof Share.share>>>(resolve => {
      liberar = resolve;
    });
    const compartir = jest.spyOn(Share, 'share').mockReturnValue(solicitudCompartir);
    const { result } = renderHook(() => useCobroViaje(opciones));

    await act(async () => result.current.generar());

    let primerIntento!: Promise<void>;
    act(() => {
      primerIntento = result.current.compartirPasajero(pasajero);
    });
    expect(result.current.compartiendoPasajeros[pasajero.id]).toBe(true);

    await act(async () => result.current.compartirPasajero(pasajero));

    expect(compartir).toHaveBeenCalledTimes(1);

    await act(async () => {
      liberar(respuestaCompartida());
      await primerIntento;
    });

    expect(result.current.compartiendoPasajeros[pasajero.id]).toBeUndefined();
    expect(result.current.estadosPago[pasajero.id]).toBe('pagando');
  });

  it('informa el fallo al compartir y permite volver a intentarlo sin alterar el estado', async () => {
    const opciones = crearOpciones();
    const compartir = jest.spyOn(Share, 'share')
      .mockRejectedValueOnce(new Error('El sistema de compartir no está disponible.'))
      .mockResolvedValue(respuestaCompartida());
    const { result } = renderHook(() => useCobroViaje(opciones));

    await act(async () => result.current.generar());
    await act(async () => result.current.compartirPasajero(pasajero));

    expect(opciones.alertar).toHaveBeenCalledWith(
      'No se pudo compartir el cobro',
      'El sistema de compartir no está disponible.',
    );
    expect(result.current.estadosPago[pasajero.id]).toBe('pendiente');
    expect(result.current.compartiendoPasajeros[pasajero.id]).toBeUndefined();

    await act(async () => result.current.compartirPasajero(pasajero));

    expect(compartir).toHaveBeenCalledTimes(2);
    expect(result.current.estadosPago[pasajero.id]).toBe('pagando');
  });

  it('permite cobrar solo por transferencia y comparte el alias cuando no existe QR', async () => {
    const opciones = crearOpciones();
    opciones.viajesApi.generarQrCobroViaje.mockResolvedValue({
      ...qr,
      link_cobro: null,
      qr_svg: null,
      qr_matriz: null,
      alias_cobro: 'nico.cesolari',
      tipo_cobro: 'transferencia',
    });
    const compartir = jest.spyOn(Share, 'share')
      .mockResolvedValue(respuestaCompartida());
    const { result } = renderHook(() => useCobroViaje(opciones));

    await act(async () => result.current.generar());

    expect(result.current.visible).toBe(true);
    expect(result.current.qr?.link_cobro).toBeNull();
    expect(result.current.qr?.alias_cobro).toBe('nico.cesolari');

    await act(async () => result.current.compartirPasajero(pasajero));

    expect(compartir).toHaveBeenCalledWith(expect.objectContaining({
      message: expect.stringContaining('Alias / CBU / CVU del conductor: nico.cesolari'),
    }));
    expect(compartir).toHaveBeenCalledWith(expect.objectContaining({
      message: expect.stringContaining('verificá que el nombre del destinatario'),
    }));
    expect(result.current.estadosPago[pasajero.id]).toBe('pagando');
    expect(opciones.viajesApi.confirmarPagoPasajero).not.toHaveBeenCalled();
  });


  it('genera QR individual y confirma solo al conciliar el estado acreditado del proveedor', async () => {
    jest.useFakeTimers();
    const opciones = crearOpciones();
    opciones.viajesApi.generarQrCobroViaje.mockResolvedValue({
      ...qr,
      tipo_cobro: 'mercadopago_qr_dinamico',
      link_cobro: null,
      qr_svg: null,
      qr_matriz: null,
      destino_cobro: 'Mercado Pago conectado',
    });
    const pagosQr = Object.assign(opciones.viajesApi, {
      crearQrCobroPasajero: jest.fn().mockResolvedValue({
        pago_id: 'pago-qr-1',
        viaje_id: 'viaje-1',
        solicitud_id: 'solicitud-1',
        pasajero_id: 'pasajero-1',
        asiento_numero: 1,
        importe: 2000,
        moneda_codigo: 'ARS',
        moneda_simbolo: '$',
        moneda_decimales: 2,
        qr_data: 'qr-emvco',
        qr_matriz: [[true, false], [false, true]],
        estado: 'pendiente',
        expira_en: 9999999999,
        nota: 'Escaneá desde tu billetera.',
      }),
      obtenerEstadoPagoQr: jest.fn().mockResolvedValue({
        pago_id: 'pago-qr-1',
        viaje_id: 'viaje-1',
        solicitud_id: 'solicitud-1',
        pasajero_id: 'pasajero-1',
        asiento_numero: 1,
        estado: 'pagado',
        importe: 2000,
        moneda_codigo: 'ARS',
        moneda_simbolo: '$',
        moneda_decimales: 2,
      }),
    });
    const { result } = renderHook(() => useCobroViaje(opciones));

    await act(async () => result.current.generar());
    expect(result.current.qr?.tipo_cobro).toBe('mercadopago_qr_dinamico');

    await act(async () => result.current.generarQrPasajero(pasajero.id));
    expect(pagosQr.crearQrCobroPasajero).toHaveBeenCalledWith('viaje-1', pasajero.id);
    expect(result.current.qrPorPasajero[pasajero.id]).toMatchObject({
      pago_id: 'pago-qr-1',
      qr_matriz: [[true, false], [false, true]],
      estado: 'pendiente',
    });
    expect(result.current.estadosPago[pasajero.id]).toBe('pagando');
    expect(opciones.viajesApi.confirmarPagoPasajero).not.toHaveBeenCalled();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(4500);
    });
    expect(pagosQr.obtenerEstadoPagoQr).toHaveBeenCalledWith('pago-qr-1');
    expect(result.current.qrPorPasajero[pasajero.id].estado).toBe('pagado');
    expect(result.current.estadosPago[pasajero.id]).toBe('pagado');
    expect(opciones.viajesApi.confirmarPagoPasajero).not.toHaveBeenCalled();
  });

});
