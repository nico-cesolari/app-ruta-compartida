// Archivo: mobile/__tests__/CabeceraInicio.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { CabeceraInicio } from '../src/presentation/components/inicio/CabeceraInicio';

jest.mock('../src/modules/viajes', () => ({
  SelectorModoViaje: () => null,
}));

jest.mock('../src/presentation/context/IdiomaContext', () => ({
  useIdioma: () => ({
    t: (clave: string) => ({
      'roles.passenger': 'Modo pasajero',
      'roles.driver': 'Modo conductor',
      'roles.modeLabel': 'Seleccionar modo',
      'roles.switchPassengerHint': 'Cambiar a pasajero',
      'roles.switchDriverHint': 'Cambiar a conductor',
      'roles.driverLockedLabel': 'Habilitar rol de conductor',
      'roles.driverLockedHint': 'Completá los requisitos para habilitar conductor',
      'home.greetingPrefix': 'Hola,',
      'home.passengerSearchSubtitle': '¿A dónde vamos hoy?',
      'home.driverHeadline': 'Gestioná tus viajes',
      'nav.notifications': 'Notificaciones',
      'nav.notificationsUnread': 'Tenés {count} notificaciones sin leer',
    }[clave] ?? clave),
  }),
}));

describe('CabeceraInicio', () => {
  it('muestra el saludo sin emoji y conserva únicamente el acceso a notificaciones', () => {
    render(
      <CabeceraInicio
        rolesHabilitados={['pasajero']}
        modoActivo="pasajero"
        rolesCargando={false}
        onCambiarModo={jest.fn()}
        primerNombre="Nicolás"
        esPasajero
        notificacionesNuevas={2}
        onAbrirNotificaciones={jest.fn()}
      />,
    );

    expect(screen.getByText('Hola, Nicolás')).toBeTruthy();
    expect(screen.getByText('¿A dónde vamos hoy?')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tenés 2 notificaciones sin leer' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ver mi perfil' })).toBeNull();
    expect(screen.queryByText('👋')).toBeNull();

    const filaSaludo = StyleSheet.flatten(screen.getByTestId('saludo-fila-inicio').props.style);
    expect(filaSaludo.minHeight).toBe(64);
    expect(filaSaludo.marginTop).toBe(5);
    expect(filaSaludo.paddingTop).toBe(0);
    expect(filaSaludo.paddingBottom).toBe(0);
  });
});
