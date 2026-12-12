// Archivo: mobile/__tests__/PanelFiltroSolicitudesRecibidas.component.test.tsx
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PanelFiltroSolicitudesRecibidas } from '../src/modules/reservas/presentation/components/PanelFiltroSolicitudesRecibidas';
import { IdiomaProvider } from '../src/presentation/context/IdiomaContext';


function renderConIdioma(elemento: React.ReactElement) {
  const envolver = (contenido: React.ReactElement) => (
    <IdiomaProvider>{contenido}</IdiomaProvider>
  );
  const pantalla = render(envolver(elemento));
  return {
    ...pantalla,
    rerender: (nuevoElemento: React.ReactElement) => pantalla.rerender(envolver(nuevoElemento)),
  };
}

const propsBase = {
  visible: true,
  conteos: { pendientes: 3, confirmadas: 5, cerradas: 2 },
  filtro: 'pendientes' as const,
  onCambiarFiltro: jest.fn(),
  cantidadSeleccionadas: 1,
  cantidadPendientesVisibles: 3,
  todasPendientesSeleccionadas: false,
  onAlternarSeleccionMasiva: jest.fn(),
};

describe('PanelFiltroSolicitudesRecibidas', () => {
  beforeEach(() => jest.clearAllMocks());
  it('presenta los tres estados con sus cantidades y permite cambiar el filtro', () => {
    const { getByLabelText, getByText } = renderConIdioma(<PanelFiltroSolicitudesRecibidas {...propsBase} />);
    expect(getByText('3 solicitudes esperan tu respuesta.')).toBeTruthy();
    expect(getByLabelText('Pendientes, 3 solicitudes').props.accessibilityState).toEqual({ selected: true });
    expect(getByLabelText('Confirmadas, 5 solicitudes').props.accessibilityState).toEqual({ selected: false });
    expect(getByLabelText('Canceladas, 2 solicitudes').props.accessibilityState).toEqual({ selected: false });
    fireEvent.press(getByLabelText('Confirmadas, 5 solicitudes'));
    expect(propsBase.onCambiarFiltro).toHaveBeenCalledWith('confirmadas');
    fireEvent.press(getByLabelText('Canceladas, 2 solicitudes'));
    expect(propsBase.onCambiarFiltro).toHaveBeenLastCalledWith('cerradas');
  });
  it('mantiene la selección masiva asociada únicamente a pendientes', () => {
    const { getByLabelText, rerender, queryByLabelText } = renderConIdioma(<PanelFiltroSolicitudesRecibidas {...propsBase} />);
    expect(getByLabelText('Seleccionar todas las solicitudes pendientes')).toBeTruthy();
    fireEvent.press(getByLabelText('Seleccionar todas las solicitudes pendientes'));
    expect(propsBase.onAlternarSeleccionMasiva).toHaveBeenCalledTimes(1);
    rerender(<PanelFiltroSolicitudesRecibidas {...propsBase} filtro="confirmadas" />);
    expect(queryByLabelText('Seleccionar todas las solicitudes pendientes')).toBeNull();
  });
  it('resume la selección con el total de solicitudes pendientes visibles', () => {
    const { getByText } = renderConIdioma(
      <PanelFiltroSolicitudesRecibidas
        {...propsBase}
        cantidadSeleccionadas={2}
        cantidadPendientesVisibles={2}
        todasPendientesSeleccionadas
      />,
    );

    expect(getByText('2 de 2 pendientes visibles seleccionadas')).toBeTruthy();
  });

  it('presenta la acción inversa cuando ya están seleccionadas todas las solicitudes', () => {
    const { getByLabelText, getByText } = renderConIdioma(
      <PanelFiltroSolicitudesRecibidas
        {...propsBase}
        cantidadSeleccionadas={3}
        todasPendientesSeleccionadas
      />,
    );

    expect(getByLabelText('Quitar selección de todas las solicitudes pendientes').props.accessibilityState)
      .toEqual({ selected: true });
    expect(getByText('Quitar selección')).toBeTruthy();
  });

  it('no muestra el panel cuando la bandeja no está disponible', () => {
    const { queryByText } = renderConIdioma(<PanelFiltroSolicitudesRecibidas {...propsBase} visible={false} />);
    expect(queryByText('Solicitudes de tus viajes')).toBeNull();
  });
});
