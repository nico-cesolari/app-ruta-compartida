// Archivo: mobile/__tests__/ViajesApi.test.ts
import { ViajesApi } from '../src/data/datasources/ViajesApi';
import type { AuthorizedApi } from '../src/data/datasources/AuthorizedApi';

describe('ViajesApi', () => {
  const get = jest.fn();
  const post = jest.fn();
  const put = jest.fn();
  const deleteRequest = jest.fn();
  const invalidarCache = jest.fn();

  const transporte = {
    get,
    post,
    put,
    delete: deleteRequest,
    invalidarCache,
  } as unknown as AuthorizedApi;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('compone los gateways generales detrás del contrato de compatibilidad', () => {
    const api = new ViajesApi(transporte);

    expect(typeof api.buscarViajes).toBe('function');
    expect(typeof api.generarQrCobroViaje).toBe('function');
    expect(typeof api.enviarMensaje).toBe('function');
    expect(typeof api.obtenerNotificaciones).toBe('function');
    expect(typeof api.invalidarCache).toBe('function');
  });

  it('mantiene el contrato de búsqueda y delega la consulta al transporte', async () => {
    get.mockResolvedValueOnce({ viajes: [] });
    const api = new ViajesApi(transporte);

    await expect(api.buscarViajes()).resolves.toEqual([]);
    expect(get).toHaveBeenCalledWith('/viajes');
  });

  it('serializa los filtros tipados al consultar una página de viajes', async () => {
    get.mockResolvedValueOnce({ viajes: [], siguiente_cursor: null });
    const api = new ViajesApi(transporte);

    await expect(api.buscarViajesPagina({
      asientos_minimos: 3,
      franja_horaria: 'tarde',
      tipo_vehiculo: 'trafic',
      acepta_mascotas: true,
      acepta_paquetes: true,
    }, null, 30)).resolves.toEqual({ viajes: [], siguienteCursor: null });

    expect(get).toHaveBeenCalledWith(
      '/viajes?limit=30&asientos_minimos=3&franja_horaria=tarde&tipo_vehiculo=trafic&acepta_mascotas=true&acepta_paquetes=true',
    );
  });

  it('pagina el historial del conductor con cursor codificado', async () => {
    get.mockResolvedValueOnce({
      viajes: [{ id: 'viaje-2' }],
      siguiente_cursor: 'cursor-siguiente',
    });
    const api = new ViajesApi(transporte);

    await expect(api.obtenerMisViajesPagina('cursor /', 45)).resolves.toEqual({
      viajes: [{ id: 'viaje-2' }],
      siguienteCursor: 'cursor-siguiente',
    });
    expect(get).toHaveBeenCalledWith(
      '/mis-viajes-conductor/pagina?limit=45&cursor=cursor%20%2F',
    );
  });

  it('propaga la señal de cancelación al transporte autenticado', async () => {
    get.mockResolvedValueOnce({ viajes: [] });
    const api = new ViajesApi(transporte);
    const controlador = new AbortController();

    await expect(api.buscarViajes({}, controlador.signal)).resolves.toEqual([]);

    expect(get).toHaveBeenCalledWith('/viajes', { signal: controlador.signal });
  });

  it('normaliza el resultado de mensajes desde el gateway de mensajería', async () => {
    get.mockResolvedValueOnce({ mensajes: [] });
    const api = new ViajesApi(transporte);

    await expect(api.obtenerMensajes('chat 1')).resolves.toEqual([]);
    expect(get).toHaveBeenCalledWith('/conversaciones/chat%201/mensajes?limit=50');
  });

  it('consulta el historial alrededor del mensaje notificado y codifica los identificadores', async () => {
    get.mockResolvedValueOnce({ mensajes: [] });
    get.mockResolvedValueOnce({ mensajes: [] });
    const api = new ViajesApi(transporte);

    await expect(api.obtenerMensajes('chat 1', { around: 'mensaje / 1' })).resolves.toEqual([]);
    await expect(api.obtenerMensajesAmigos('chat amigo', { around: 'mensaje amigo/2' })).resolves.toEqual([]);

    expect(get).toHaveBeenNthCalledWith(
      1,
      '/conversaciones/chat%201/mensajes?limit=50&around=mensaje%20%2F%201',
    );
    expect(get).toHaveBeenNthCalledWith(
      2,
      '/amigos/conversaciones/chat%20amigo/mensajes?limit=50&around=mensaje%20amigo%2F2',
    );
  });

  it('expone metadatos de páginas sin alterar la igualdad del array de mensajes', async () => {
    get.mockResolvedValueOnce({
      mensajes: [],
      hay_mas_anteriores: true,
      cursor_anterior: 'cursor-anterior',
    });
    const api = new ViajesApi(transporte);

    const pagina = await api.obtenerMensajes('chat-1', { around: 'mensaje-1' });

    expect(pagina).toEqual([]);
    expect(pagina.hayMasAnteriores).toBe(true);
    expect(pagina.cursorAnterior).toBe('cursor-anterior');
  });

  it('mantiene las conversaciones de amistad dentro del gateway de mensajería', async () => {
    get.mockResolvedValueOnce({ conversaciones: [] });
    const api = new ViajesApi(transporte);

    await expect(api.obtenerConversacionesAmigos()).resolves.toEqual([]);
    expect(get).toHaveBeenCalledWith('/amigos/conversaciones');
  });

  it('genera el QR de cobro con el endpoint autenticado y codifica el viaje', async () => {
    const respuesta = {
      viaje_id: 'viaje-1',
      link_cobro: 'https://link.mercadopago.com.ar/ruta-compartida',
      qr_svg: '<svg />',
      qr_matriz: [[true, false], [false, true]],
      destino_cobro: 'Cuenta Mercado Pago del conductor',
      importe: null,
      moneda_codigo: 'ARS',
      moneda_simbolo: '$',
      moneda_decimales: 2,
      nota: 'El QR abre el enlace de cobro configurado.',
      estados_pago: {},
    };
    post.mockResolvedValueOnce(respuesta);
    const api = new ViajesApi(transporte);

    await expect(api.generarQrCobroViaje('viaje /1')).resolves.toEqual(respuesta);

    expect(post).toHaveBeenCalledWith('/viajes/viaje%20%2F1/qr-cobro', {});
  });

  it('administra varios vehículos del conductor y mantiene la codificación de sus IDs', async () => {
    get.mockResolvedValueOnce({ vehiculos: [{ id: 'vehiculo-1', estado: 'activo' }] });
    const api = new ViajesApi(transporte);

    await expect(api.listarVehiculosConductor()).resolves.toEqual([
      { id: 'vehiculo-1', estado: 'activo' },
    ]);
    expect(get).toHaveBeenCalledWith('/me/vehiculos');

    const datos = {
      marca_modelo: 'Toyota Corolla',
      anio: 2022,
      patente: 'AA123BB',
      color: 'Blanco',
      foto_vehiculo: 'data:image/jpeg;base64,abc',
    };
    post.mockResolvedValueOnce({ id: 'vehiculo-2' });
    await expect(api.crearVehiculoConductor(datos)).resolves.toEqual({ id: 'vehiculo-2' });
    expect(post).toHaveBeenCalledWith('/me/vehiculos', datos);

    put.mockResolvedValueOnce({ id: 'vehiculo-2', revision: 2 });
    await expect(api.actualizarVehiculoConductor('vehiculo/2', {
      marca_modelo: 'Toyota Corolla XEI',
      anio: 2023,
      patente: 'AB123CD',
      color: 'Gris',
      revision: 1,
    })).resolves.toEqual({ id: 'vehiculo-2', revision: 2 });
    expect(put).toHaveBeenCalledWith('/me/vehiculos/vehiculo%2F2', {
      marca_modelo: 'Toyota Corolla XEI',
      anio: 2023,
      patente: 'AB123CD',
      color: 'Gris',
      revision: 1,
    });

    deleteRequest.mockResolvedValueOnce({ ok: true, estado: 'baja' });
    await expect(api.darDeBajaVehiculoConductor('vehiculo-2')).resolves.toEqual({
      ok: true,
      estado: 'baja',
    });
    expect(deleteRequest).toHaveBeenCalledWith('/me/vehiculos/vehiculo-2');

    post.mockResolvedValueOnce({ id: 'vehiculo-2', es_principal: true });
    await expect(api.establecerVehiculoPrincipal('vehiculo-2')).resolves.toEqual({
      id: 'vehiculo-2',
      es_principal: true,
    });
    expect(post).toHaveBeenCalledWith('/me/vehiculos/vehiculo-2/principal', {});

    post.mockResolvedValueOnce({ id: 'vehiculo-2', estado: 'activo' });
    await expect(api.reactivarVehiculoConductor('vehiculo-2')).resolves.toEqual({
      id: 'vehiculo-2',
      estado: 'activo',
    });
    expect(post).toHaveBeenCalledWith('/me/vehiculos/vehiculo-2/reactivar', {});
    expect(invalidarCache).toHaveBeenCalledTimes(5);
  });

  it('delega la invalidación de caché al transporte autorizado', () => {
    const api = new ViajesApi(transporte);

    api.invalidarCache();

    expect(invalidarCache).toHaveBeenCalledTimes(1);
  });
});
