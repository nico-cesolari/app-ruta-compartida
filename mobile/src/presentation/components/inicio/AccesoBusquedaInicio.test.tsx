// Archivo: mobile/src/presentation/components/inicio/AccesoBusquedaInicio.test.tsx
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '../../../core/theme/design-system';
import { AccesoBusquedaInicio } from './AccesoBusquedaInicio';
import { ContenidoPasajeroInicio } from './ContenidoPasajeroInicio';
import { FormularioRutaInicio } from './FormularioRutaInicio';
import { ResultadosViajesInicio } from './ResultadosViajesInicio';
import type { ComponentProps } from 'react';
import { IdiomaProvider } from '../../context/IdiomaContext';

jest.mock('./FormularioRutaInicio', () => ({
  FormularioRutaInicio: () =>
    require('react').createElement(require('react-native').View, { testID: 'formulario-ruta' }),
}));
jest.mock('./BusquedasRecientesInicio', () => ({
  BusquedasRecientesInicio: () =>
    require('react').createElement(require('react-native').View, { testID: 'busquedas-recientes' }),
}));
jest.mock('./ResultadosViajesInicio', () => ({
  ResultadosViajesInicio: () =>
    require('react').createElement(require('react-native').View, { testID: 'resultados-viajes' }),
}));
jest.mock('../../../modules/viajes/presentation/AccionBusquedaViajes', () => ({
  AccionBusquedaViajes: ({ etiqueta }: { etiqueta: string }) =>
    require('react').createElement(require('react-native').Text, { testID: 'accion-busqueda' }, etiqueta),
}));
jest.mock('../../hooks/usePreferenciaMovimientoReducido', () => ({
  usePreferenciaMovimientoReducido: () => true,
}));

jest.mock('../Icono', () => ({ Icono: () => null }));
jest.mock('./Auto3DInicio', () => ({ Auto3DInicio: () => null }));

describe('AccesoBusquedaInicio', () => {
  it('muestra un único acceso a consultar viajes y abre el formulario', () => {
    const onPress = jest.fn();
    const { getByRole, getByText, queryByText } = render(
      <IdiomaProvider>
        <AccesoBusquedaInicio onPress={onPress} />
      </IdiomaProvider>,
    );

    expect(getByText('VIAJES COMPARTIDOS')).toBeTruthy();
    expect(getByText('Encontrá tu próximo destino')).toBeTruthy();
    expect(getByText('Buscar viaje')).toBeTruthy();
    expect(queryByText('Buscar un viaje')).toBeNull();
    expect(queryByText('¿A dónde querés ir?')).toBeNull();
    expect(queryByText('Elegir recorrido')).toBeNull();

    fireEvent.press(getByRole('button', { name: 'Encontrá tu próximo destino' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('usa los tokens semánticos para mantener contraste en ambos temas', () => {
    const { getByText } = render(
      <IdiomaProvider>
        <AccesoBusquedaInicio onPress={jest.fn()} />
      </IdiomaProvider>,
    );

    const etiquetaAccion = getByText('Buscar viaje');
    const contenedorAccion = etiquetaAccion.parent;

    expect(StyleSheet.flatten(contenedorAccion?.props.style).backgroundColor).toBe(colors.primaryAction);
    expect(StyleSheet.flatten(etiquetaAccion.props.style).color).toBe(colors.onPrimary);
  });
});


describe('ContenidoPasajeroInicio después de buscar', () => {
  function crearProps(
    resultados: Pick<ComponentProps<typeof ResultadosViajesInicio>, 'resultadosCorrespondenALaBusqueda' | 'viajes'>,
  ): ComponentProps<typeof ContenidoPasajeroInicio> {
    return {
      busquedaAbierta: true,
      onAbrirBusqueda: jest.fn(),
      onCerrarBusqueda: jest.fn(),
      onVerTodosEventos: jest.fn(),
      filtros: {
        masFiltros: false,
        cantidadActivos: 0,
        hayFiltrosParaBorrar: false,
        onAlternar: jest.fn(),
        onLimpiar: jest.fn(),
      },
      formulario: {
        ruta: {
          origenSeleccionado: { etiqueta: 'Villa María' },
          destinoSeleccionado: { etiqueta: 'Córdoba' },
        },
      } as unknown as ComponentProps<typeof FormularioRutaInicio>,
      ruta: { rechazada: false, destinosIguales: false },
      busquedas: {
        busquedas: [],
        busquedaEnCurso: false,
        onLimpiar: jest.fn(),
        onRepetir: jest.fn(),
      },
      resultados: {
        resultadosCorrespondenALaBusqueda: resultados.resultadosCorrespondenALaBusqueda,
        viajes: resultados.viajes,
      } as unknown as ComponentProps<typeof ResultadosViajesInicio>,
      accionBusqueda: {
        visible: true,
        etiqueta: 'Buscar viajes',
        cargando: false,
        deshabilitado: false,
        reducirMovimiento: true,
        onBuscar: jest.fn(),
        onEditarBusqueda: jest.fn(),
      },
    };
  }

  it('oculta formulario, historial y botón cuando encuentra viajes, dejando acceso para editar', () => {
    const props = crearProps({
      resultadosCorrespondenALaBusqueda: true,
      viajes: [{ id: 'viaje-1' }] as unknown as ComponentProps<typeof ResultadosViajesInicio>['viajes'],
    });
    const { getByLabelText, getByText, queryByTestId } = render(
      <IdiomaProvider>
        <ContenidoPasajeroInicio {...props} />
      </IdiomaProvider>,
    );

    expect(queryByTestId('formulario-ruta')).toBeNull();
    expect(queryByTestId('busquedas-recientes')).toBeNull();
    expect(queryByTestId('accion-busqueda')).toBeNull();
    expect(getByText('Villa María → Córdoba')).toBeTruthy();

    fireEvent.press(getByLabelText(
      'Búsqueda seleccionada: Villa María a Córdoba. Volver a filtros',
    ));
    expect(props.accionBusqueda.onEditarBusqueda).toHaveBeenCalledTimes(1);
  });

  it('mantiene Buscar viajes y el formulario cuando todavía no hay resultados', () => {
    const props = crearProps({
      resultadosCorrespondenALaBusqueda: false,
      viajes: [],
    });
    const { getByTestId } = render(
      <IdiomaProvider>
        <ContenidoPasajeroInicio {...props} />
      </IdiomaProvider>,
    );

    expect(getByTestId('formulario-ruta')).toBeTruthy();
    expect(getByTestId('accion-busqueda').props.children).toBe('Buscar viajes');
  });
});
