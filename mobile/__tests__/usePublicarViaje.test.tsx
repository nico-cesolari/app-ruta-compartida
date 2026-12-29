// Archivo: mobile/__tests__/usePublicarViaje.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { usePublicarViaje } from '../src/presentation/hooks/usePublicarViaje';
import type { DatosPublicacionViaje } from '../src/presentation/utils/ConstruirSolicitudPublicarViaje';
import type { ViajeDto } from '../src/data/datasources/ViajesApi';

const datosValidos: DatosPublicacionViaje = {
  fechaDia: '2099-11-24',
  horaSalida: '18:30',
  origenTipo: 'lugar',
  destinoTipo: 'lugar',
  origenLocalidad: {
    id: 'bell-ville',
    nombre: 'Bell Ville',
    provincia: 'Córdoba',
    etiqueta: 'Bell Ville, Córdoba',
  },
  destinoLocalidad: {
    id: 'villa-maria',
    nombre: 'Villa María',
    provincia: 'Córdoba',
    etiqueta: 'Villa María, Córdoba',
  },
  origenEvento: null,
  destinoEvento: null,
  tipoVehiculo: 'auto',
  vehiculoId: 'vehiculo-1',
  asientos: '4',
  asientosNoDisponibles: [],
  asientosOcupadosConductor: [],
  precio: '2800',
  descripcion: '',
  aceptaPaquetes: false,
  aceptaEquipaje: false,
  aceptaMascotas: false,
  condicionesMascotas: '',
  aceptaBebes: false,
  condicionesBebes: '',
  metodosPagoSeleccionados: ['efectivo'],
  paradas: [],
};

function preparar(datos: DatosPublicacionViaje = datosValidos) {
  const publicado = { id: 'viaje-1' } as ViajeDto;
  const publicarViaje = jest.fn().mockResolvedValue(publicado);
  const onPublicado = jest.fn();
  const onError = jest.fn();
  const onPasoConError = jest.fn();
  const hook = renderHook(() => usePublicarViaje({
    datos,
    publicarViaje,
    onPublicado,
    onError,
    onPasoConError,
  }));

  return { ...hook, publicarViaje, publicado, onPublicado, onError, onPasoConError };
}

describe('usePublicarViaje', () => {

  it('valida condiciones antes de habilitar la revisión final', () => {
    const datos = { ...datosValidos, aceptaMascotas: true, condicionesMascotas: ' ' };
    const { result } = preparar(datos);
    let valido = true;
    act(() => { valido = result.current.validarPaso(3); });
    expect(valido).toBe(false);
    expect(result.current.erroresCampos.mascotas).toMatch(/describí qué mascotas/i);
  });

  it('permite continuar a revisión cuando las condiciones están completas', () => {
    const datos = { ...datosValidos, aceptaMascotas: true, condicionesMascotas: 'Con transportadora.' };
    const { result } = preparar(datos);
    let valido = false;
    act(() => { valido = result.current.validarPaso(3); });
    expect(valido).toBe(true);
    expect(result.current.erroresCampos).toEqual({});
  });

  it('publica el borrador validado y entrega el viaje confirmado', async () => {
    const { result, publicarViaje, publicado, onPublicado, onError } = preparar();

    await act(async () => result.current.publicar());

    expect(publicarViaje).toHaveBeenCalledWith(expect.objectContaining({
      fecha_salida: '2099-11-24T18:30:00-03:00',
      origen: 'Bell Ville',
      destino: 'Villa María',
      vehiculo_id: 'vehiculo-1',
      asientos_totales: 4,
      precio_por_asiento: 2800,
    }));
    expect(onPublicado).toHaveBeenCalledWith(publicado);
    expect(onError).not.toHaveBeenCalled();
    expect(result.current.guardando).toBe(false);
  });

  it('publica un viaje independiente por cada fecha seleccionada en una sola operación', async () => {
    const viajePrimero = { id: 'viaje-24' } as ViajeDto;
    const viajeSegundo = { id: 'viaje-26' } as ViajeDto;
    const publicarViaje = jest.fn();
    const publicarViajes = jest.fn().mockResolvedValue([viajePrimero, viajeSegundo]);
    const onPublicado = jest.fn();
    const onError = jest.fn();
    const onPasoConError = jest.fn();
    const fechas = ['2099-11-24', '2099-11-26'];
    const { result } = renderHook(() => usePublicarViaje({
      datos: { ...datosValidos, fechasSeleccionadas: fechas },
      publicarViaje,
      publicarViajes,
      onPublicado,
      onError,
      onPasoConError,
    }));

    await act(async () => result.current.publicar());

    expect(publicarViaje).not.toHaveBeenCalled();
    expect(publicarViajes).toHaveBeenCalledWith({
      viaje: expect.objectContaining({ fecha_salida: '2099-11-24T18:30:00-03:00' }),
      fechas_salida: fechas,
    });
    expect(onPublicado).toHaveBeenCalledWith(viajePrimero, 2);
    expect(onError).not.toHaveBeenCalled();
  });

  it('no ejecuta callbacks ni actualiza estado si se desmonta durante la publicación', async () => {
    let resolver!: (viaje: ViajeDto) => void;
    const respuesta = new Promise<ViajeDto>(resolve => { resolver = resolve; });
    const publicado = { id: 'viaje-1' } as ViajeDto;
    const publicarViaje = jest.fn(() => respuesta);
    const onPublicado = jest.fn();
    const onError = jest.fn();
    const onPasoConError = jest.fn();
    const { result, unmount } = renderHook(() => usePublicarViaje({
      datos: datosValidos,
      publicarViaje,
      onPublicado,
      onError,
      onPasoConError,
    }));

    let operacion!: Promise<void>;
    await act(async () => {
      operacion = result.current.publicar();
      await Promise.resolve();
    });
    unmount();

    await act(async () => {
      resolver(publicado);
      await operacion;
    });

    expect(onPublicado).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it('detiene el envío y dirige a la etapa que contiene el primer error', async () => {
    const datos = { ...datosValidos, fechaDia: '', precio: '' };
    const { result, publicarViaje, onPasoConError } = preparar(datos);

    await act(async () => result.current.publicar());

    expect(publicarViaje).not.toHaveBeenCalled();
    expect(result.current.erroresCampos.fecha).toBeTruthy();
    expect(result.current.erroresCampos.precio).toBeTruthy();
    expect(onPasoConError).toHaveBeenCalledWith(1);
  });

  it('exige elegir un vehículo antes de validar y enviar la publicación', async () => {
    const datos = { ...datosValidos, vehiculoId: null };
    const { result, publicarViaje, onPasoConError } = preparar(datos);
    let valido = true;

    act(() => { valido = result.current.validarPaso(2); });
    expect(valido).toBe(false);
    expect(result.current.erroresCampos.vehiculo).toMatch(/elegí el vehículo/i);

    await act(async () => result.current.publicar());

    expect(publicarViaje).not.toHaveBeenCalled();
    expect(result.current.erroresCampos.vehiculo).toBeTruthy();
    expect(onPasoConError).toHaveBeenCalledWith(2);
  });

  it('evita publicar dos veces mientras la primera solicitud sigue pendiente', async () => {
    let resolver!: (viaje: ViajeDto) => void;
    const respuesta = new Promise<ViajeDto>(resolve => { resolver = resolve; });
    const { result, publicarViaje } = preparar();
    publicarViaje.mockReturnValue(respuesta);

    let primera!: Promise<void>;
    await act(async () => {
      primera = result.current.publicar();
      await Promise.resolve();
    });

    expect(result.current.guardando).toBe(true);

    await act(async () => {
      await result.current.publicar();
      expect(publicarViaje).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      resolver({ id: 'viaje-1' } as ViajeDto);
      await primera;
    });

    expect(result.current.guardando).toBe(false);
    expect(publicarViaje).toHaveBeenCalledTimes(1);
  });
});
