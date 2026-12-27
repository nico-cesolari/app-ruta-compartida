// Archivo: mobile/src/presentation/navigation/BarraPestanas.test.tsx
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TabBar } from './BarraPestanas';

jest.mock('../context/IdiomaContext', () => ({
  useIdioma: () => ({
    t: (clave: string) => {
      const traducciones: Record<string, string> = {
        'nav.trips': 'Viajes',
        'nav.myTrips': 'Mis viajes',
        'nav.messages': 'Mensajes',
        'nav.profile': 'Perfil',
        'nav.reservations': 'Mis reservas',
        'nav.activeTabHint': 'Sección actual',
        'nav.changeTabHint': 'Cambiar de sección',
        'nav.messagesUnread': 'Mensajes, {count} sin leer',
        'nav.pendingCount': '{count} solicitudes pendientes',
      };
      return traducciones[clave] ?? clave;
    },
  }),
}));

jest.mock('../hooks/usePreferenciaMovimientoReducido', () => ({
  usePreferenciaMovimientoReducido: () => false,
}));

const metricasIniciales = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function renderTabBar(props: React.ComponentProps<typeof TabBar>) {
  return render(
    <SafeAreaProvider initialMetrics={metricasIniciales}>
      <TabBar {...props} />
    </SafeAreaProvider>,
  );
}

describe('TabBar Liquid Glass', () => {
  it('conserva cuatro accesos para pasajeros, sin botón central', () => {
    const { getAllByRole, getByText, queryByText } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
    });

    expect(getAllByRole('tab')).toHaveLength(4);
    expect(getByText('Viajes')).toBeTruthy();
    expect(getByText('Mis reservas')).toBeTruthy();
    expect(getByText('Mensajes')).toBeTruthy();
    expect(getByText('Perfil')).toBeTruthy();
    expect(queryByText('+')).toBeNull();
  });

  it('mantiene la cápsula flotante con proporciones Liquid Glass', () => {
    const { getByTestId } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
    });

    const estilo = StyleSheet.flatten(getByTestId('barra-pestanas').props.style);
    expect(estilo.height).toBe(68);
    expect(estilo.borderRadius).toBe(36);
    expect(estilo.marginHorizontal).toBe(14);
    expect(estilo.borderWidth).toBe(1);

    const tinte = StyleSheet.flatten(getByTestId('barra-pestanas-tinte').props.style);
    expect(tinte.backgroundColor).toBe('rgba(251,249,247,0.75)');
  });

  it('usa una única píldora persistente debajo de la pestaña seleccionada', () => {
    const { getAllByTestId, getByTestId } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
    });

    expect(getAllByTestId('indicador-pestana')).toHaveLength(1);
    expect(getByTestId('indicador-pestana')).toBeTruthy();
  });

  it('mide la pestaña enfocada para el recorrido inicial', () => {
    const onMedirPestanaTour = jest.fn();
    const { getByRole, getByTestId } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
      pestanaObjetivoTour: 'mensajes',
      onMedirPestanaTour,
    });

    fireEvent(getByTestId('barra-pestanas'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 700, width: 390, height: 68 } },
    });
    fireEvent(getByRole('tab', { name: 'Mensajes' }), 'layout', {
      nativeEvent: { layout: { x: 190, y: 4, width: 92, height: 58 } },
    });

    expect(onMedirPestanaTour).toHaveBeenLastCalledWith('mensajes', {
      x: 190, y: 704, width: 92, height: 58,
    });
  });

  it('mantiene el texto alineado debajo del icono', () => {
    const { getByTestId } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
    });

    const burbuja = StyleSheet.flatten(getByTestId('burbuja-pestana-home').props.style);
    const etiqueta = StyleSheet.flatten(getByTestId('etiqueta-pestana-home').props.style);
    expect(burbuja.height).toBe(28);
    expect(etiqueta.minHeight).toBe(16);
  });

  it('presenta los destinos contextuales del conductor sin agregar pestañas', () => {
    const { getAllByRole, getByText, queryByText } = renderTabBar({
      activa: 'home',
      esConductor: true,
      onCambiar: jest.fn(),
    });

    expect(getAllByRole('tab')).toHaveLength(4);
    expect(getByText('Viajes')).toBeTruthy();
    expect(getByText('Mis viajes')).toBeTruthy();
    expect(getByText('Mensajes')).toBeTruthy();
    expect(getByText('Perfil')).toBeTruthy();
    expect(queryByText('Mis reservas')).toBeNull();
    expect(queryByText('Atajos')).toBeNull();
  });

  it('permite abrir Perfil desde la navegación del conductor', () => {
    const onCambiar = jest.fn();
    const { getByRole } = renderTabBar({
      activa: 'home',
      esConductor: true,
      onCambiar,
    });

    fireEvent.press(getByRole('tab', { name: 'Perfil' }));
    expect(onCambiar).toHaveBeenCalledWith('perfil');
  });

  it('cambia de sección y conserva el estado accesible de la pestaña', () => {
    const onCambiar = jest.fn();
    const { getByRole } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar,
    });

    fireEvent.press(getByRole('tab', { name: 'Mis reservas' }));
    expect(onCambiar).toHaveBeenCalledWith('reservas');
    expect(getByRole('tab', { name: 'Viajes' }).props.accessibilityState?.selected).toBe(true);
  });

  it('anuncia badges de mensajes y reservas pendientes', () => {
    const { getByRole } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
      chatsNoLeidos: 2,
      reservasPendientes: 3,
    });

    expect(getByRole('tab', { name: 'Mensajes, 2 sin leer' })).toBeTruthy();
    expect(getByRole('tab', { name: 'Mis reservas, 3 solicitudes pendientes' })).toBeTruthy();
  });

  it('permite volver arriba al tocar dos veces la pestaña activa', () => {
    const onCambiar = jest.fn();
    const onVolverArriba = jest.fn();
    const { getByRole } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar,
      onVolverArriba,
    });

    const viajes = getByRole('tab', { name: 'Viajes' });
    fireEvent.press(viajes);
    fireEvent.press(viajes);

    expect(onVolverArriba).toHaveBeenCalledWith('home');
    expect(onCambiar).toHaveBeenCalledTimes(2);
  });
});
