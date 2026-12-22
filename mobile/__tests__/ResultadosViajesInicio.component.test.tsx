// Archivo: mobile/__tests__/ResultadosViajesInicio.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ResultadosViajesInicio } from '../src/presentation/components/inicio/ResultadosViajesInicio';
import type { Ride } from '../src/modules/viajes';

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

jest.mock('../src/presentation/components/MapaViajesPreview', () => {
  const React = require('react');
  const ReactNative = require('react-native');
  return {
    MapaViajesPreview: () => React.createElement(
      ReactNative.Text,
      { testID: 'mapa-resultados' },
      'Mapa de resultados',
    ),
  };
});

function crearViaje(id: string): Ride {
  return {
    id,
    conductor: 'Conductor de prueba',
    origen: 'Villa María',
    destino: 'Córdoba',
    salida: 'Mañana',
    fechaSalidaISO: '2026-12-10T10:00:00-03:00',
    asientosLibres: 2,
    precio: 5000,
    aceptaPaquetes: false,
    valoracion: 4.8,
  };
}

const propsBase = {
  error: null,
  onReintentar: jest.fn(),
  hayBusquedaSinResultados: false,
  onCambiarFecha: jest.fn(),
  onGenerarAlerta: jest.fn(),
  generandoAlerta: false,
  puedeGenerarAlerta: false,
  cargando: false,
  vista: 'lista' as const,
  onCambiarVista: jest.fn(),
  criterioOrdenamiento: 'salida' as const,
  direccionesOrdenamiento: { salida: 'asc' as const, precio: 'asc' as const, valoracion: 'desc' as const },
  onCambiarOrdenamiento: jest.fn(),
  viajes: [],
  onLayoutContenedor: jest.fn(),
  onLayoutResultados: jest.fn(),
  onReintentarMapa: jest.fn(),
  onAbrirDetalle: jest.fn(),
};

describe('ResultadosViajesInicio', () => {
  it('informa en singular la cantidad de viajes de la búsqueda vigente', () => {
    render(
      <ResultadosViajesInicio
        {...propsBase}
        resultadosCorrespondenALaBusqueda
        viajes={[crearViaje('viaje-1')]}
      />,
    );

    expect(screen.getByText('1 viaje encontrado')).toBeTruthy();
  });

  it('informa la cantidad en plural cuando hay varios resultados', () => {
    render(
      <ResultadosViajesInicio
        {...propsBase}
        resultadosCorrespondenALaBusqueda
        viajes={[crearViaje('viaje-1'), crearViaje('viaje-2')]}
      />,
    );

    expect(screen.getByText('2 viajes encontrados')).toBeTruthy();
  });

  it('oculta el conteo si los resultados están desactualizados o siguen cargando', () => {
    const { rerender } = render(
      <ResultadosViajesInicio
        {...propsBase}
        resultadosCorrespondenALaBusqueda={false}
        viajes={[crearViaje('viaje-1')]}
      />,
    );

    expect(screen.queryByText('1 viaje encontrado')).toBeNull();

    rerender(
      <ResultadosViajesInicio
        {...propsBase}
        resultadosCorrespondenALaBusqueda
        cargando
        viajes={[crearViaje('viaje-1')]}
      />,
    );

    expect(screen.queryByText('1 viaje encontrado')).toBeNull();

    rerender(
      <ResultadosViajesInicio
        {...propsBase}
        resultadosCorrespondenALaBusqueda
        error="No se pudieron cargar los viajes."
        viajes={[crearViaje('viaje-1')]}
      />,
    );

    expect(screen.queryByText('1 viaje encontrado')).toBeNull();
  });

  it('ofrece reintentar explícitamente cuando falla la búsqueda', () => {
    const onReintentar = jest.fn();

    render(
      <ResultadosViajesInicio
        {...propsBase}
        error="No se pudieron cargar los viajes."
        vista="mapa"
        onReintentar={onReintentar}
      />,
    );

    expect(screen.getByLabelText('Ver resultados en mapa')).toBeTruthy();
    expect(screen.getByTestId('mapa-resultados')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(onReintentar).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText('Cerrar mensaje')).toBeNull();
  });

  it('explica cómo repartir los pasajeros entre vehículos y que las reservas son separadas', () => {
    const viajeAuto = crearViaje('auto-1');
    const viajeSegundo = { ...crearViaje('auto-2'), conductor: 'Luis', salida: 'Mañana · 10:20' };
    render(
      <ResultadosViajesInicio
        {...propsBase}
        resultadosCorrespondenALaBusqueda
        viajes={[viajeAuto, viajeSegundo]}
        alternativaPasajeros={{
          cantidadSolicitada: 3,
          minutosEntreSalidas: 20,
          asignaciones: [
            { viaje: viajeAuto, cantidadPasajeros: 2 },
            { viaje: viajeSegundo, cantidadPasajeros: 1 },
          ],
        }}
      />,
    );

    expect(screen.getByText('¡Hay otra forma de que viajen todos!')).toBeTruthy();
    expect(screen.getByText('Vehículo 1 · 2 pasajeros')).toBeTruthy();
    expect(screen.getByText('Vehículo 2 · 1 pasajero')).toBeTruthy();
    expect(screen.getByText('2 vehículos para 3 pasajeros')).toBeTruthy();
    expect(screen.getByText(/Cada vehículo requiere una reserva por separado/)).toBeTruthy();
  });

  it('permite abrir el detalle de cada vehículo propuesto', () => {
    const viajeAuto = crearViaje('auto-1');
    const viajeSegundo = crearViaje('auto-2');
    const onAbrirDetalle = jest.fn();
    render(
      <ResultadosViajesInicio
        {...propsBase}
        onAbrirDetalle={onAbrirDetalle}
        resultadosCorrespondenALaBusqueda
        viajes={[viajeAuto, viajeSegundo]}
        alternativaPasajeros={{
          cantidadSolicitada: 3,
          minutosEntreSalidas: 15,
          asignaciones: [
            { viaje: viajeAuto, cantidadPasajeros: 2 },
            { viaje: viajeSegundo, cantidadPasajeros: 1 },
          ],
        }}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Ver vehículo 2, 1 pasajero' }));
    expect(onAbrirDetalle).toHaveBeenCalledWith(viajeSegundo);
  });

  it('permite crear la alerta directamente cuando no hay viajes, sin desvío a filtros', () => {
    const onGenerarAlerta = jest.fn();
    render(
      <ResultadosViajesInicio
        {...propsBase}
        hayBusquedaSinResultados
        puedeGenerarAlerta
        onGenerarAlerta={onGenerarAlerta}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Buscar sin filtros adicionales' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Crear alerta' }));
    expect(onGenerarAlerta).toHaveBeenCalledTimes(1);
  });

  it('mantiene disponible la vista de mapa cuando una búsqueda válida no encuentra viajes', () => {
    render(
      <ResultadosViajesInicio
        {...propsBase}
        hayBusquedaSinResultados
        vista="mapa"
      />,
    );

    expect(screen.getByLabelText('Ver resultados en mapa')).toBeTruthy();
    expect(screen.getByTestId('mapa-resultados')).toBeTruthy();
    expect(screen.getByText('No encontramos viajes')).toBeTruthy();
  });
});
