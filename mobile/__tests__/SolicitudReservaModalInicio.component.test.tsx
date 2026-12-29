// Archivo: mobile/__tests__/SolicitudReservaModalInicio.component.test.tsx
import React from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import type { Ride } from '../src/modules/viajes';
import { SolicitudReservaModalInicio } from '../src/presentation/components/reservas/SolicitudReservaModalInicio';

jest.mock('../src/presentation/components/HojaInferior', () => ({
  HojaInferior: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('../src/presentation/components/SelectorAsientos', () => ({ SelectorAsientos: () => null }));
jest.mock('../src/presentation/components/reservas/PasoPasajerosReserva', () => ({ PasoPasajerosReserva: () => null }));
jest.mock('../src/presentation/components/reservas/PasoAcompanantesReserva', () => ({ PasoAcompanantesReserva: () => null }));
jest.mock('../src/presentation/components/reservas/EncabezadoPasoReservaInicio', () => ({ EncabezadoPasoReservaInicio: () => null }));
jest.mock('../src/presentation/components/reservas/ResumenFinalSolicitudReserva', () => ({ ResumenFinalSolicitudReserva: () => null }));
jest.mock('../src/presentation/components/reservas/AccionesSolicitudReservaInicio', () => ({
  AccionesSolicitudReservaInicio: () => {
    const { View: Vista } = require('react-native');
    return <Vista testID="reserva-actions" />;
  },
}));
jest.mock('../src/presentation/components/Icono', () => ({ Icono: () => null }));

const viaje: Ride = {
  id: 'viaje-1',
  conductor: 'Ana',
  origen: 'Villa María',
  destino: 'Córdoba',
  salida: 'Mañana · 10:00',
  asientosLibres: 3,
  precio: 1500,
  aceptaPaquetes: false,
  valoracion: 4.8,
};

describe('SolicitudReservaModalInicio: acciones del formulario', () => {
  const propsBase = {
    viaje,
    enviando: false,
    cargandoPlanoAsientos: false,
    errorPlanoAsientos: null,
    onReintentarPlanoAsientos: jest.fn(),
    interfaz: {
      insetsTop: 0, insetsBottom: 0, alturaMaxima: 820, alturaTeclado: 300,
      reducirMovimiento: true,
      opacidadCierre: new Animated.Value(1),
      desplazamientoCierre: new Animated.Value(0),
    },
    asientos: {
      selector: {} as never, seleccionados: ['A1', 'A2'], numeros: new Map(),
      cantidadSeleccionada: 2, disponibles: 4,
    },
    acompanantes: null,
    pasajeros: {} as never,
    resumen: {
      pasajeros: [] as never, motivoViaje: 'trabajo' as const, viajaConMascota: false, viajaConBebe: false,
      mensajeEstado: null, errorSeleccionAsientos: null, pasajerosListosParaEnviar: true,
      etiquetaMetodoPago: (metodo: string) => metodo,
    },
    acciones: {
      cerrar: jest.fn(), volver: jest.fn(), continuar: jest.fn(),
      reservar: jest.fn(), limpiarAsientos: jest.fn(),
    },
    paso: 3,
    motivoViaje: 'trabajo' as const,
    onCambiarMotivoViaje: jest.fn(),
    detalleMotivoViaje: '',
    onCambiarDetalleMotivoViaje: jest.fn(),
  };

  it('ubica las acciones al final del formulario dentro del scroll', () => {
    render(<SolicitudReservaModalInicio {...propsBase} />);
    const scrolls = screen.UNSAFE_getAllByType(ScrollView);
    expect(scrolls.some(scroll => scroll.findAllByProps({ testID: 'acciones-reserva-formulario' }).length === 1)).toBe(true);
  });

  it('mantiene las acciones fuera del formulario desplazable en el paso de asientos', () => {
    render(<SolicitudReservaModalInicio {...propsBase} paso={1} />);
    expect(screen.queryByTestId('acciones-reserva-formulario')).toBeNull();
    const scrolls = screen.UNSAFE_getAllByType(ScrollView);
    expect(scrolls.every(scroll => scroll.findAllByProps({ testID: 'reserva-actions' }).length === 0)).toBe(true);
  });

  it('mantiene la solicitud anclada arriba mientras se escribe con el teclado abierto', () => {
    render(<SolicitudReservaModalInicio {...propsBase} />);
    const overlay = screen.getByTestId('solicitud-reserva-overlay');

    expect(StyleSheet.flatten(overlay.props.style)?.justifyContent).toBe('flex-start');
  });

  it('vuelve a anclar la solicitud abajo cuando se cierra el teclado', () => {
    render(
      <SolicitudReservaModalInicio
        {...propsBase}
        interfaz={{ ...propsBase.interfaz, alturaTeclado: 0 }}
      />,
    );
    const overlay = screen.getByTestId('solicitud-reserva-overlay');

    expect(StyleSheet.flatten(overlay.props.style)?.justifyContent).toBe('flex-end');
  });
});
