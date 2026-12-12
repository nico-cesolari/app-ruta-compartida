// Archivo: mobile/__tests__/EncabezadoPasoReservaInicio.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { EncabezadoPasoReservaInicio } from '../src/presentation/components/reservas/EncabezadoPasoReservaInicio';

const propsBase = {
  asientosSeleccionados: [],
  numerosAsientos: new Map<string, number>(),
};

describe('EncabezadoPasoReservaInicio', () => {
  it('explicita el número de paso y su etapa para orientar al pasajero', () => {
    render(
      <EncabezadoPasoReservaInicio
        {...propsBase}
        paso={3}
        tienePasoAcompanantes
      />,
    );

    expect(screen.getByText('Paso 3 de 4')).toBeTruthy();
    expect(screen.getByLabelText('Paso 3 de 4: Datos de pasajeros')).toBeTruthy();
    expect(screen.getByText('Datos de pasajeros')).toBeTruthy();
  });

  it('mantiene el progreso correcto cuando el viaje no contempla acompañantes', () => {
    render(
      <EncabezadoPasoReservaInicio
        {...propsBase}
        paso={3}
        tienePasoAcompanantes={false}
      />,
    );

    expect(screen.getByText('Paso 2 de 3')).toBeTruthy();
    expect(screen.getByLabelText('Paso 2 de 3: Datos de pasajeros')).toBeTruthy();
    expect(screen.getByText('Datos de pasajeros')).toBeTruthy();
  });

  it('salta el paso de pasajeros cuando se reserva un único asiento para uno mismo', () => {
    render(
      <EncabezadoPasoReservaInicio
        {...propsBase}
        paso={4}
        tienePasoAcompanantes={false}
        omitirPasoPasajeros
      />,
    );

    expect(screen.getByText('Paso 2 de 2')).toBeTruthy();
    expect(screen.getByLabelText('Paso 2 de 2: Revisión de solicitud')).toBeTruthy();
    expect(screen.getByText('Revisión de solicitud')).toBeTruthy();
  });
});
