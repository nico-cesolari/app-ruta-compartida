// Archivo: mobile/__tests__/BusquedaReservas.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { BusquedaReservas } from '../src/modules/reservas/presentation/components/BusquedaReservas';
import { IdiomaProvider } from '../src/presentation/context/IdiomaContext';

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));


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
  value: '',
  placeholder: 'Buscar localidad, conductor o envío',
  accessibilityLabel: 'Buscar en tus reservas y envíos',
  accessibilityHint: 'Filtra la actividad por localidad, conductor o envío.',
  onChange: jest.fn(),
  onClear: jest.fn(),
};

describe('BusquedaReservas', () => {
  beforeEach(() => jest.clearAllMocks());

  it('mantiene el campo plegado hasta que se solicita buscar', () => {
    renderConIdioma(<BusquedaReservas {...propsBase} />);

    expect(screen.getByRole('button', { name: propsBase.placeholder })).toBeTruthy();
    expect(screen.queryByLabelText(propsBase.accessibilityLabel)).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: propsBase.placeholder }));

    expect(screen.getByLabelText(propsBase.accessibilityLabel)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ocultar búsqueda' })).toBeTruthy();
  });

  it('conserva y permite limpiar el filtro al plegar la búsqueda', () => {
    const { rerender } = renderConIdioma(<BusquedaReservas {...propsBase} value="Córdoba" />);

    expect(screen.getByRole('button', { name: 'Mostrar búsqueda aplicada: Córdoba' })).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Mostrar búsqueda aplicada: Córdoba' }));

    expect(screen.getByLabelText(propsBase.accessibilityLabel)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Ocultar búsqueda' }));
    rerender(<BusquedaReservas {...propsBase} value="Córdoba" />);

    expect(screen.getByRole('button', { name: 'Mostrar búsqueda aplicada: Córdoba' })).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Limpiar búsqueda' }));
    expect(propsBase.onClear).toHaveBeenCalledTimes(1);
  });

  it('no renderiza nada cuando la bandeja tiene pocos elementos para filtrar', () => {
    const { toJSON } = renderConIdioma(<BusquedaReservas {...propsBase} visible={false} />);
    expect(toJSON()).toBeNull();
  });
});
