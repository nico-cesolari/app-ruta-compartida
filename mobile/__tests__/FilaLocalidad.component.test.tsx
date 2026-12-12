// Archivo: mobile/__tests__/FilaLocalidad.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { FilaLocalidad } from '../src/presentation/components/FilaLocalidad';

jest.mock('../src/presentation/context/IdiomaContext', () => ({
  useIdioma: () => ({
    t: (clave: string) => ({
      'locality.select': 'Seleccionar {name}, {province}',
      'locality.selectName': 'Seleccionar {name}',
    }[clave] ?? clave),
  }),
}));

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

describe('FilaLocalidad', () => {
  it('muestra también la provincia para distinguir localidades homónimas', () => {
    render(
      <FilaLocalidad
        localidad={{
          id: 'villa-maria-cordoba',
          nombre: 'Villa María',
          provincia: 'Córdoba',
          etiqueta: 'Villa María, Córdoba',
        }}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText('Villa María')).toBeTruthy();
    expect(screen.getByText('Córdoba')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Seleccionar Villa María, Córdoba' })).toBeTruthy();
  });

  it('conserva un nombre accesible simple cuando no hay provincia', () => {
    render(
      <FilaLocalidad
        localidad={{
          id: 'localidad-sin-provincia',
          nombre: 'Localidad de prueba',
          provincia: '',
          etiqueta: 'Localidad de prueba',
        }}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Seleccionar Localidad de prueba' })).toBeTruthy();
  });
});
