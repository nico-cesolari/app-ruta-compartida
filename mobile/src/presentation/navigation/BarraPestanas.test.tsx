// Archivo: mobile/src/presentation/navigation/BarraPestanas.test.tsx
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PixelRatio, StyleSheet } from 'react-native';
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

describe('TabBar', () => {
  it('mide la pestaña enfocada en coordenadas del navegador para el recorrido inicial', () => {
    const onMedirPestanaTour = jest.fn();
    const { getByRole, getByTestId } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
      pestanaObjetivoTour: 'mensajes',
      onMedirPestanaTour,
    });

    fireEvent(getByTestId('barra-pestanas'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 700, width: 390, height: 82 } },
    });
    fireEvent(getByRole('tab', { name: 'Mensajes' }), 'layout', {
      nativeEvent: { layout: { x: 195, y: 3, width: 90, height: 70 } },
    });

    expect(onMedirPestanaTour).toHaveBeenLastCalledWith('mensajes', {
      x: 195, y: 703, width: 90, height: 70,
    });
  });


  it('mantiene el ancho del indicador como layout estático para no mezclar drivers de animación', () => {
    const { getByRole, getByTestId } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
    });

    fireEvent(getByRole('tab', { name: 'Viajes' }), 'layout', {
      nativeEvent: { layout: { x: 12, y: 0, width: 90, height: 70 } },
    });

    const estiloIndicador = StyleSheet.flatten(getByTestId('indicador-pestana').props.style);
    expect(estiloIndicador.width).toBe(72);
    expect(estiloIndicador.top).toBe(12);
    expect(estiloIndicador.height).toBe(36);
  });

  it('mantiene el texto cerca del icono en cada pestaña', () => {
    const { getByTestId } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
    });

    const burbuja = StyleSheet.flatten(getByTestId('burbuja-pestana-home').props.style);
    const etiqueta = StyleSheet.flatten(getByTestId('etiqueta-pestana-home').props.style);
    expect(burbuja.height).toBe(36);
    expect(etiqueta.minHeight).toBe(22);
    expect(etiqueta.marginTop).toBe(0);
  });

  it('presenta cuatro accesos claros para pasajeros', () => {
    const { getAllByRole, getByText, queryByText } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
    });

    expect(getAllByRole('tab')).toHaveLength(4);
    expect(getByText('Viajes')).toBeTruthy();
    const reservas = getByText('Mis reservas');
    expect(reservas).toBeTruthy();
    expect(reservas.props.numberOfLines).toBe(1);
    expect(reservas.props.adjustsFontSizeToFit).toBe(true);
    expect(reservas.props.minimumFontScale).toBe(0.82);
    expect(getByText('Mensajes')).toBeTruthy();
    expect(getByText('Perfil')).toBeTruthy();
    expect(queryByText('Mis viajes')).toBeNull();
  });

  it('agrega un botón central de escaneo QR para pasajeros y ejecuta la acción', () => {
    const onEscanearQr = jest.fn();
    const { getByRole, getByTestId, getAllByRole } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
      onEscanearQr,
    });
    expect(getAllByRole('tab')).toHaveLength(4);
    const qr = getByRole('button', { name: 'Escanear código QR' });
    expect(qr.props.style).toBeDefined();

    // Comprueba las dos ondas que salen continuamente del botón QR.
    const ondaQr1 = StyleSheet.flatten(getByTestId('onda-qr-1').props.style);
    const ondaQr2 = StyleSheet.flatten(getByTestId('onda-qr-2').props.style);
    expect(ondaQr1.borderWidth).toBe(2);
    expect(ondaQr2.borderWidth).toBe(2);

    // Comprueba que la barra usa el icono separado real, no el glifo QR genérico.
    const imagenQr = getByTestId('qr-recurso-flaticon');
    const ladoZonaQr = PixelRatio.roundToNearestPixel(42 * 0.72);
    const margenQr = PixelRatio.roundToNearestPixel(42 * 0.04);
    expect(imagenQr.props.style).toMatchObject({
      width: ladoZonaQr + 2 * margenQr,
      height: ladoZonaQr + 2 * margenQr,
      left: -margenQr,
      top: -margenQr,
    });
    fireEvent.press(qr);
    expect(onEscanearQr).toHaveBeenCalledTimes(1);
  });

  it('presenta cuatro accesos claros para conductores', () => {
    const { getAllByRole, getByText, queryByText, queryByRole } = renderTabBar({
      activa: 'home',
      esConductor: true,
      onCambiar: jest.fn(),
    });

    expect(getAllByRole('tab')).toHaveLength(4);
    expect(getByText('Viajes')).toBeTruthy();
    expect(getByText('Mis viajes')).toBeTruthy();
    expect(getByText('Mensajes')).toBeTruthy();
    expect(getByText('Perfil')).toBeTruthy();
    expect(queryByText('Atajos')).toBeNull();
    expect(queryByText('Reservas')).toBeNull();
    expect(queryByRole('button', { name: 'Escanear código QR' })).toBeNull();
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

  it('cambia de sección al tocar un acceso y conserva su estado accesible', () => {
    const onCambiar = jest.fn();
    const { getByRole } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar,
    });

    fireEvent.press(getByRole('tab', { name: 'Reservas' }));

    expect(onCambiar).toHaveBeenCalledWith('reservas');
  });

  it('anuncia notificaciones y solicitudes pendientes en las etiquetas de accesibilidad', () => {
    const { getByRole } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
      chatsNoLeidos: 2,
      reservasPendientes: 3,
    });

    expect(getByRole('tab', { name: 'Mensajes, 2 sin leer' })).toBeTruthy();
    expect(getByRole('tab', { name: 'Mis reservas, 3 solicitudes pendientes' })).toBeTruthy();
    expect(getByRole('tab', { name: 'Viajes' }).props.accessibilityState?.selected).toBe(true);
  });

  it('permite volver arriba al tocar dos veces la sección activa', () => {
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

  it('informa de forma accesible cuando el escaneo QR no está disponible', () => {
    const { getByRole } = renderTabBar({
      activa: 'home',
      esConductor: false,
      onCambiar: jest.fn(),
    });

    const qr = getByRole('button', { name: 'Escanear código QR' });
    expect(qr.props.accessibilityState?.disabled).toBe(true);
    expect(qr.props.accessibilityHint).toBe(
      'El escaneo QR no está disponible en este momento.',
    );
  });

});
