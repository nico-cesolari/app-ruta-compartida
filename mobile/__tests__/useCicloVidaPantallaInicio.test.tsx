// Archivo: mobile/__tests__/useCicloVidaPantallaInicio.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { Keyboard, type FlatList } from 'react-native';
import type { RefObject } from 'react';
import type { Ride } from '../src/modules/viajes';
import { useCicloVidaPantallaInicio } from '../src/presentation/hooks/useCicloVidaPantallaInicio';

type OpcionesCicloVida = Parameters<typeof useCicloVidaPantallaInicio>[0];

function crearOpciones(overrides: Partial<OpcionesCicloVida> = {}) {
  return {
    activa: true,
    solicitudVolverArriba: 0,
    listaRef: { current: { scrollToOffset: jest.fn() } } as unknown as RefObject<FlatList<Ride> | null>,
    recargar: jest.fn().mockResolvedValue([]),
    reintentarRoles: jest.fn().mockResolvedValue(undefined),
    setAlturaTecladoSelector: jest.fn(),
    limpiarTemporizadoresOrigen: jest.fn(),
    ...overrides,
  };
}

describe('useCicloVidaPantallaInicio', () => {
  afterEach(() => jest.restoreAllMocks());

  it('refresca viajes y roles una sola vez al entrar y otra al recuperar el foco', () => {
    const opciones = crearOpciones();
    const { rerender } = renderHook(
      (props: OpcionesCicloVida) => useCicloVidaPantallaInicio(props),
      { initialProps: opciones },
    );

    expect(opciones.recargar).toHaveBeenCalledTimes(1);
    expect(opciones.recargar).toHaveBeenCalledWith(undefined, true);
    expect(opciones.reintentarRoles).toHaveBeenCalledTimes(1);

    rerender({ ...opciones });
    expect(opciones.recargar).toHaveBeenCalledTimes(1);

    rerender({ ...opciones, activa: false });
    rerender({ ...opciones, activa: true });
    expect(opciones.recargar).toHaveBeenCalledTimes(2);
    expect(opciones.reintentarRoles).toHaveBeenCalledTimes(2);
  });

  it('vuelve al inicio cuando cambia la solicitud de desplazamiento', () => {
    const opciones = crearOpciones();
    const { rerender } = renderHook(
      (props: OpcionesCicloVida) => useCicloVidaPantallaInicio(props),
      { initialProps: opciones },
    );

    rerender({ ...opciones, solicitudVolverArriba: 1 });
    expect(opciones.listaRef.current?.scrollToOffset).toHaveBeenCalledWith({
      offset: 0,
      animated: true,
    });
  });

  it('actualiza la altura del teclado y retira las suscripciones', () => {
    const suscripciones: Record<string, (evento?: unknown) => void> = {};
    const removerMostrar = jest.fn();
    const removerOcultar = jest.fn();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      nombre: Parameters<typeof Keyboard.addListener>[0],
      listener: Parameters<typeof Keyboard.addListener>[1],
    ) => {
      suscripciones[nombre] = listener as unknown as (evento?: unknown) => void;
      return { remove: nombre === 'keyboardDidShow' ? removerMostrar : removerOcultar } as never;
    }) as never);
    const opciones = crearOpciones();
    const { unmount } = renderHook(() => useCicloVidaPantallaInicio(opciones));

    act(() => suscripciones.keyboardDidShow?.({ endCoordinates: { height: 312 } }));
    act(() => suscripciones.keyboardDidHide?.());

    expect(opciones.setAlturaTecladoSelector).toHaveBeenNthCalledWith(1, 312);
    expect(opciones.setAlturaTecladoSelector).toHaveBeenNthCalledWith(2, 0);

    unmount();
    expect(removerMostrar).toHaveBeenCalledTimes(1);
    expect(removerOcultar).toHaveBeenCalledTimes(1);
    expect(opciones.limpiarTemporizadoresOrigen).toHaveBeenCalledTimes(1);
  });
});
