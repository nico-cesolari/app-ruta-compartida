// Archivo: mobile/__tests__/PantallaPerfil.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ProfileScreen } from '../src/presentation/screens/PantallaPerfil';
import { useAuth } from '../src/presentation/context/AuthContext';
import { useIdioma } from '../src/presentation/context/IdiomaContext';

jest.mock('../src/presentation/context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../src/presentation/context/IdiomaContext', () => ({ useIdioma: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('../src/presentation/components/ScreenContainer', () => {
  const ReactMock = require('react');
  const NativeView = require('react-native').View;
  return {
    ScreenContainer: ({ children }: { children: React.ReactNode }) =>
      ReactMock.createElement(NativeView, null, children),
  };
});
jest.mock('../src/presentation/components/auth/Entrada', () => ({
  useEntradaSplash: () => ({
    reiniciarAnimacionesEntrada: jest.fn(),
  }),
}));
jest.mock('../src/presentation/components/Avatar', () => ({ Avatar: () => null }));
jest.mock('../src/presentation/components/Icono', () => ({ Icono: () => null }));
jest.mock('../src/presentation/components/DialogoAplicacion', () => ({ DialogoAplicacion: () => null }));

const mockUseAuth = jest.mocked(useAuth);
const mockUseIdioma = jest.mocked(useIdioma);
const onEditar = jest.fn();
const onNotificaciones = jest.fn();
const onRoles = jest.fn();

function prepararPerfil() {
  mockUseAuth.mockReturnValue({
    usuario: {
      nombre: 'Nicolás',
      email: 'nico@example.com',
      foto: null,
      ciudad: 'Leones, Córdoba',
      bio: 'Viajo seguido.',
    },
    cerrarSesion: jest.fn(),
  } as never);
  mockUseIdioma.mockReturnValue({
    idioma: 'es',
    cambiarIdioma: jest.fn(),
    t: (clave: string) => clave === 'profile.notificationPreferences' ? 'Notificaciones' : clave,
  } as never);

  return render(
    <ProfileScreen
      onVolver={jest.fn()}
      onEditar={onEditar}
      onConfiguracion={jest.fn()}
      onNotificaciones={onNotificaciones}
      onAyuda={jest.fn()}
      onRoles={onRoles}
    />,
  );
}

describe('ProfileScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('mantiene la edición de datos personales y el progreso del perfil', () => {
    prepararPerfil();

    expect(screen.getByText('Nombre')).toBeTruthy();
    expect(screen.getByText('Teléfono')).toBeTruthy();
    expect(screen.getByText('Sobre mí')).toBeTruthy();
    expect(screen.queryByText('Ciudad')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Editar Teléfono. Estado: pendiente' }));
    expect(onEditar).toHaveBeenCalledTimes(1);

    const progreso = screen.getByRole('progressbar', { name: 'Completitud del perfil' });
    expect(progreso.props.accessibilityValue).toEqual(expect.objectContaining({
      min: 0,
      max: 100,
      now: expect.any(Number),
    }));
  });

  it('centraliza amigos, actividad y métodos de pago en Tus atajos', () => {
    prepararPerfil();

    expect(screen.queryByText('profile.friends')).toBeNull();
    expect(screen.queryByText('profile.activity')).toBeNull();
    expect(screen.queryByText('profile.paymentMethods')).toBeNull();
    expect(screen.queryByText('profile.payoutMethods')).toBeNull();
    expect(screen.queryByText('Amigos e invitaciones')).toBeNull();
    expect(screen.queryByText('Invitaciones')).toBeNull();
    expect(screen.queryByText('Invitar amigos')).toBeNull();
  });

  it('permite abrir Roles y permisos y deja Mochilero como próximamente', () => {
    prepararPerfil();

    fireEvent.press(screen.getByRole('button', { name: /Roles y permisos/ }));

    expect(onRoles).toHaveBeenCalledTimes(1);
    expect(screen.getByText('PRÓXIMAMENTE')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Modo mochilero/ })).toBeNull();
  });

  it('muestra solo el acceso Notificaciones, sin la etiqueta larga anterior', () => {
    prepararPerfil();

    fireEvent.press(screen.getByText('Notificaciones'));

    expect(onNotificaciones).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('profile.notificationPreferences')).toBeNull();
  });
});
