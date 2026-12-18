// Archivo: mobile/__tests__/SeccionEventosInicio.component.test.tsx
import React from 'react';
import { FlatList, ScrollView } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import type { Evento } from '../src/modules/eventos';
import { SeccionEventosInicio } from '../src/presentation/components/inicio/SeccionEventosInicio';

jest.mock('react-native-reanimated', () => {
  const ReactMock = require('react');
  const NativeView = require('react-native').View;
  const transicion = {
    delay: () => transicion,
    duration: () => transicion,
    springify: () => transicion,
    damping: () => transicion,
  };
  return {
    __esModule: true,
    default: {
      View: ({ children, ...props }: { children?: React.ReactNode }) =>
        ReactMock.createElement(NativeView, props, children),
    },
    FadeIn: transicion,
    FadeInDown: transicion,
  };
});
jest.mock('../src/presentation/hooks/usePreferenciaMovimientoReducido', () => ({
  usePreferenciaMovimientoReducido: jest.fn(() => false),
}));

jest.mock('../src/presentation/components/EventoPortada', () => ({
  EventoPortada: () => null,
}));

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

const eventos: Evento[] = [
  {
    id: 'evento-1',
    nombre: 'Festival de Música',
    ubicacion: 'Villa María',
    descripcion: 'Concierto y bandas locales',
  },
  {
    id: 'evento-2',
    nombre: 'Feria de emprendedores',
    ubicacion: 'Bell Ville',
    descripcion: 'Productos regionales',
  },
];

describe('SeccionEventosInicio', () => {
  it('no renderiza una sección vacía cuando no hay eventos', () => {
    const { queryByText } = render(
      <SeccionEventosInicio eventos={[]} cargando={false} onAbrirEvento={jest.fn()} onVerTodos={jest.fn()} />,
    );

    expect(queryByText('Eventos para compartir')).toBeNull();
  });

  it('muestra el esqueleto mientras carga', () => {
    const { getByText, getByLabelText } = render(
      <SeccionEventosInicio eventos={[]} cargando onAbrirEvento={jest.fn()} onVerTodos={jest.fn()} />,
    );

    expect(getByText('Buscando planes cerca tuyo…')).toBeTruthy();
    expect(getByLabelText('Cargando eventos')).toBeTruthy();
  });

  it('filtra por categoría y abre el evento seleccionado', () => {
    const onAbrirEvento = jest.fn();
    const { getByLabelText, queryByLabelText, UNSAFE_getAllByType, UNSAFE_queryByType } = render(
      <SeccionEventosInicio eventos={eventos} cargando={false} onAbrirEvento={onAbrirEvento} onVerTodos={jest.fn()} />,
    );

    expect(getByLabelText('Ver viajes a este evento: Festival de Música')).toBeTruthy();
    expect(UNSAFE_getAllByType(FlatList).every(lista => lista.props.horizontal !== true)).toBe(true);
    expect(UNSAFE_queryByType(ScrollView)).toBeNull();
    fireEvent.press(getByLabelText('Filtrar eventos por Ferias'));

    expect(queryByLabelText('Ver viajes a este evento: Festival de Música')).toBeNull();
    const feria = getByLabelText('Ver viajes a este evento: Feria de emprendedores');
    fireEvent.press(feria);
    expect(onAbrirEvento).toHaveBeenCalledWith(eventos[1]);
  });

  it('permite volver a todos los eventos desde una categoría sin resultados', () => {
    const { getByLabelText, getByText } = render(
      <SeccionEventosInicio eventos={eventos} cargando={false} onAbrirEvento={jest.fn()} onVerTodos={jest.fn()} />,
    );

    fireEvent.press(getByLabelText('Filtrar eventos por Tecnología'));
    expect(getByText('No hay eventos de esta categoría por ahora.')).toBeTruthy();

    fireEvent.press(getByLabelText('Ver todos los eventos'));
    expect(getByLabelText('Ver viajes a este evento: Festival de Música')).toBeTruthy();
  });
});
