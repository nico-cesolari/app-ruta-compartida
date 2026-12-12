// Archivo: mobile/__tests__/PantallaAtajos.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AtajosScreen } from '../src/presentation/screens/PantallaAtajos';

jest.mock('../src/presentation/components/ScreenContainer', () => {
  const ReactMock = require('react');
  const NativeView = require('react-native').View;
  return {
    ScreenContainer: ({ children }: { children: React.ReactNode }) =>
      ReactMock.createElement(NativeView, null, children),
  };
});
jest.mock('../src/presentation/components/Icono', () => ({ Icono: () => null }));

function crearProps(overrides: Partial<React.ComponentProps<typeof AtajosScreen>> = {}) {
  return {
    tieneRolPasajero: true,
    onBuscarViajes: jest.fn(),
    onMisViajes: jest.fn(),
    onPublicarViaje: jest.fn(),
    onSolicitudes: jest.fn(),
    onVehiculos: jest.fn(),
    onConductor: jest.fn(),
    onCobros: jest.fn(),
    onPagos: jest.fn(),
    onReservas: jest.fn(),
    onPaquetes: jest.fn(),
    onPerfil: jest.fn(),
    onAmigos: jest.fn(),
    onActividades: jest.fn(),
    onNotificaciones: jest.fn(),
    onConfiguracion: jest.fn(),
    onAyuda: jest.fn(),
    ...overrides,
  };
}

describe('AtajosScreen', () => {
  it('organiza los accesos en grupos orientados a tareas', () => {
    render(<AtajosScreen {...crearProps()} />);

    expect(screen.getByText('Tus atajos')).toBeTruthy();
    expect(screen.getByText('Viajes')).toBeTruthy();
    expect(screen.getByText('Vehículos y conducción')).toBeTruthy();
    expect(screen.getByText('Pagos')).toBeTruthy();
    expect(screen.getByText('Tu cuenta')).toBeTruthy();
    expect(screen.getByText('Ayuda')).toBeTruthy();

    expect(screen.getByText('Mis viajes')).toBeTruthy();
    expect(screen.getByText('Publicar viaje')).toBeTruthy();
    expect(screen.getByText('Solicitudes de pasajeros')).toBeTruthy();
    expect(screen.getByText('Mis vehículos')).toBeTruthy();
    expect(screen.getByText('Métodos de cobro')).toBeTruthy();
    expect(screen.getByText('Mi perfil')).toBeTruthy();
  });

  it('ejecuta la acción real al elegir un atajo', () => {
    const props = crearProps();
    render(<AtajosScreen {...props} />);

    fireEvent.press(screen.getByText('Publicar viaje'));

    expect(props.onPublicarViaje).toHaveBeenCalledTimes(1);
  });

  it('muestra reservas y métodos de pago solo cuando la cuenta tiene rol pasajero', () => {
    render(<AtajosScreen {...crearProps({ tieneRolPasajero: false })} />);

    expect(screen.queryByText('Mis reservas')).toBeNull();
    expect(screen.queryByText('Mis paquetes')).toBeNull();
    expect(screen.queryByText('Métodos de pago')).toBeNull();
    expect(screen.getByText('Métodos de cobro')).toBeTruthy();
  });

  it('filtra accesos por título ignorando mayúsculas y acentos', () => {
    render(<AtajosScreen {...crearProps()} />);

    fireEvent.changeText(screen.getByLabelText('Buscar accesos'), 'vehiculos');

    expect(screen.getByText('Vehículos y conducción')).toBeTruthy();
    expect(screen.getByText('Mis vehículos')).toBeTruthy();
    expect(screen.queryByText('Publicar viaje')).toBeNull();
    expect(screen.getByText('1 acceso encontrado')).toBeTruthy();
  });

  it('muestra un estado vacío útil y permite recuperar todos los accesos', () => {
    render(<AtajosScreen {...crearProps()} />);

    fireEvent.changeText(screen.getByLabelText('Buscar accesos'), 'no existe');

    expect(screen.getByText('No encontramos ese acceso')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Ver todos los accesos' }));

    expect(screen.getByText('Mis viajes')).toBeTruthy();
    expect(screen.getByText('Viajes')).toBeTruthy();
  });

  it('limpia una búsqueda desde el control accesible', () => {
    render(<AtajosScreen {...crearProps()} />);

    fireEvent.changeText(screen.getByLabelText('Buscar accesos'), 'cobro');
    fireEvent.press(screen.getByRole('button', { name: 'Limpiar búsqueda' }));

    expect(screen.getByText('Mis viajes')).toBeTruthy();
    expect(screen.getByText('16 accesos disponibles')).toBeTruthy();
  });
});
