// Archivo: mobile/__tests__/ContenidoPasajeroInicio.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { ContenidoPasajeroInicio } from '../src/presentation/components/inicio/ContenidoPasajeroInicio';

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) =>
        React.createElement(View, props, children),
    },
    FadeIn: { duration: () => undefined },
  };
});

jest.mock('../src/presentation/context/IdiomaContext', () => ({
  useIdioma: () => ({
    t: (key: string) => ({
      'home.hideMoreFilters': 'Ocultar filtros',
      'home.moreFiltersActive': 'Filtros, {count} activos',
      'home.showMoreFilters': 'Mostrar Filtros',
      'home.moreFilters': 'Filtros',
      'home.clearFilters': 'Limpiar filtros',
      'home.clear': 'Limpiar',
      'home.sameLocalityError': 'Localidades iguales',
      'home.distinctEndpointsError': 'Elegí localidades distintas',
    }[key] ?? key),
  }),
}));

jest.mock('../src/presentation/hooks/usePreferenciaMovimientoReducido', () => ({
  usePreferenciaMovimientoReducido: () => false,
}));

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

jest.mock('../src/presentation/components/inicio/FormularioRutaInicio', () => ({
  FormularioRutaInicio: ({ filtros }: { filtros: { masFiltros: boolean } }) => {
    const React = require('react');
    const { Text } = require('react-native');
    return React.createElement(Text, { testID: 'formulario-ruta' },
      filtros.masFiltros ? 'Filtros completos' : 'Filtros básicos');
  },
}));

jest.mock('../src/presentation/components/inicio/BusquedasRecientesInicio', () => ({
  BusquedasRecientesInicio: () => {
    const { Text } = require('react-native');
    return React.createElement(Text, null, 'Búsquedas recientes');
  },
}));

jest.mock('../src/presentation/components/inicio/ResultadosViajesInicio', () => ({
  ResultadosViajesInicio: () => {
    const { Text } = require('react-native');
    return React.createElement(Text, null, 'Resultados encontrados');
  },
}));

jest.mock('../src/presentation/components/inicio/AccesoBusquedaInicio', () => ({
  AccesoBusquedaInicio: () => null,
}));

jest.mock('../src/modules/viajes/presentation/AccionBusquedaViajes', () => ({
  AccionBusquedaViajes: ({ etiqueta, onBuscar }: { etiqueta: string; onBuscar: () => void }) => {
    const { Pressable, Text } = require('react-native');
    return React.createElement(
      Pressable,
      { accessibilityRole: 'button', onPress: onBuscar },
      React.createElement(Text, null, etiqueta),
    );
  },
}));

function crearProps(
  resultadosEncontrados: boolean,
): ComponentProps<typeof ContenidoPasajeroInicio> {
  const onBuscar = jest.fn();
  return {
    busquedaAbierta: true,
    onAbrirBusqueda: jest.fn(),
    onCerrarBusqueda: jest.fn(),
    onVerTodosEventos: jest.fn(),
    filtros: {
      masFiltros: true,
      cantidadActivos: 2,
      hayFiltrosParaBorrar: true,
      onAlternar: jest.fn(),
      onLimpiar: jest.fn(),
    },
    formulario: {
      ruta: {
        origenSeleccionado: { etiqueta: 'Leones' },
        destinoSeleccionado: { etiqueta: 'Córdoba' },
      },
      filtros: { masFiltros: true },
    },
    ruta: { rechazada: false, destinosIguales: false },
    busquedas: {},
    resultados: {
      resultadosCorrespondenALaBusqueda: resultadosEncontrados,
      viajes: resultadosEncontrados ? [{ id: 'viaje-1' }] : [],
      cargando: false,
      error: null,
    },
    accionBusqueda: {
      visible: true,
      etiqueta: 'Buscar viajes',
      cargando: false,
      deshabilitado: false,
      reducirMovimiento: false,
      onBuscar,
    },
  } as unknown as ComponentProps<typeof ContenidoPasajeroInicio>;
}

describe('ContenidoPasajeroInicio', () => {
  it('conserva el formulario completo y los filtros encima de los resultados', () => {
    render(<ContenidoPasajeroInicio {...crearProps(true)} />);

    expect(screen.getByTestId('formulario-ruta')).toHaveTextContent('Filtros completos');
    expect(screen.getByText('Buscar viajes')).toBeTruthy();
    expect(screen.getByText('Resultados encontrados')).toBeTruthy();
    expect(screen.queryByText('Búsquedas recientes')).toBeNull();
    expect(screen.queryByText(/Búsqueda seleccionada/)).toBeNull();
  });

  it('mantiene el formulario y el botón cuando todavía no hay viajes', () => {
    render(<ContenidoPasajeroInicio {...crearProps(false)} />);

    expect(screen.getByTestId('formulario-ruta')).toHaveTextContent('Filtros completos');
    expect(screen.getByText('Buscar viajes')).toBeTruthy();
    expect(screen.getByText('Búsquedas recientes')).toBeTruthy();
    expect(screen.queryByText('Resultados encontrados')).toBeNull();
  });
});
