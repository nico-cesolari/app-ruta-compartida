// Archivo: mobile/__tests__/PasoResumenPublicacion.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PasoResumenPublicacion } from '../src/presentation/components/publicacion/PasoResumenPublicacion';
jest.mock('../src/presentation/components/Icono', () => ({ Icono: () => null }));

const base = {
  fechaDia: '2026-12-03', horaSalida: '18:30',
  origenTipo: 'lugar' as const, destinoTipo: 'lugar' as const,
  origenLocalidad: { id: 'bell-ville', nombre: 'Bell Ville', provincia: 'Córdoba', etiqueta: 'Bell Ville, Córdoba' },
  destinoLocalidad: { id: 'villa-maria', nombre: 'Villa María', provincia: 'Córdoba', etiqueta: 'Villa María, Córdoba' },
  origenEvento: null, destinoEvento: null,
  tipoVehiculo: 'auto' as const, asientos: '5', asientosNoDisponibles: ['front_right'],
  asientosOcupadosConductor: [],
  precio: '2800', monedaCodigo: 'ARS', monedaDecimales: 2,
  metodosPago: ['efectivo', 'transferencia'] as ['efectivo', 'transferencia'],
  descripcion: 'Equipaje de mano.', paradas: ['Oliva'],
  aceptaPaquetes: true, aceptaMascotas: false, condicionesMascotas: '',
  aceptaBebes: true, condicionesBebes: 'Con butaca infantil.',
  onEditarRuta: jest.fn(), onEditarVehiculo: jest.fn(), onEditarCondiciones: jest.fn(),
};
describe('PasoResumenPublicacion', () => {
  it('resume recorrido, fecha, plazas y condiciones declaradas', () => {
    render(<PasoResumenPublicacion {...base} />);
    expect(screen.getByText('Bell Ville, Córdoba')).toBeTruthy();
    expect(screen.getByText('Villa María, Córdoba')).toBeTruthy();
    expect(screen.getByText(/18:30 hs/)).toBeTruthy();
    expect(screen.getByText('Auto')).toBeTruthy();
    expect(screen.getByText('4 de 5')).toBeTruthy();
    expect(screen.getByText('Acepta paquetes')).toBeTruthy();
    expect(screen.getByText('Con butaca infantil.')).toBeTruthy();
    expect(screen.getByText('Oliva')).toBeTruthy();
    expect(screen.getByText('Equipaje de mano.')).toBeTruthy();
  });
  it('permite volver directamente a editar cada sección', () => {
    const onEditarRuta = jest.fn(), onEditarVehiculo = jest.fn(), onEditarCondiciones = jest.fn();
    render(<PasoResumenPublicacion {...base} onEditarRuta={onEditarRuta} onEditarVehiculo={onEditarVehiculo} onEditarCondiciones={onEditarCondiciones} />);
    fireEvent.press(screen.getByLabelText('Editar recorrido'));
    fireEvent.press(screen.getByLabelText('Editar vehículo y precio'));
    fireEvent.press(screen.getByLabelText('Editar condiciones'));
    expect(onEditarRuta).toHaveBeenCalledTimes(1);
    expect(onEditarVehiculo).toHaveBeenCalledTimes(1);
    expect(onEditarCondiciones).toHaveBeenCalledTimes(1);
  });
});
