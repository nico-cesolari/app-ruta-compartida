// Archivo: mobile/src/presentation/navigation/BarraPestanas.test.tsx
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
jest.mock('./LenteSkia', () => ({ LenteSkia: () => null }));

import { TabBar, calcularGeometriaPildora } from './TabBar';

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

describe('TabBar — navegación Liquid Glass', () => {

  it('calcula una píldora centrada y dentro de la barra en los cuatro destinos', () => {
    const anchoBarra = 362;

    [0, 1, 2, 3].forEach(indice => {
      const geometria = calcularGeometriaPildora(anchoBarra, indice);
      expect(geometria.ancho).toBeCloseTo(geometria.anchoColumna - 8);
      expect(geometria.derecha - geometria.izquierda).toBeCloseTo(geometria.ancho);
      expect(geometria.izquierda).toBeGreaterThanOrEqual(4);
      expect(geometria.derecha).toBeLessThanOrEqual(anchoBarra - 4);
    });
  });

  it('recalcula el centro y el ancho cuando cambia el ancho disponible', () => {
    const compacta = calcularGeometriaPildora(362, 3);
    const amplia = calcularGeometriaPildora(680, 3);

    expect(amplia.ancho).toBeGreaterThan(compacta.ancho);
    expect(amplia.centro).toBeGreaterThan(compacta.centro);
    expect(amplia.izquierda).toBeCloseTo(512);
    expect(compacta.izquierda).toBeCloseTo(273.5);
  });
  it('conserva cuatro accesos para pasajeros, sin botón central', () => {
    const { getAllByRole, getByText, queryByText } = renderTabBar({
      activa: 'home', esConductor: false, onCambiar: jest.fn(),
    });

    expect(getAllByRole('tab')).toHaveLength(4);
    expect(getByText('Viajes')).toBeTruthy();
    expect(getByText('Mis reservas')).toBeTruthy();
    expect(getByText('Mensajes')).toBeTruthy();
    expect(getByText('Perfil')).toBeTruthy();
    expect(queryByText('+')).toBeNull();
  });

  it('usa una casita en la pestaña Viajes en lugar del pin de ubicación', () => {
    const { getByTestId } = renderTabBar({
      activa: 'reservas', esConductor: false, onCambiar: jest.fn(),
    });

    const silueta = getByTestId('icono-pestana-home-silueta');
    const detalle = getByTestId('icono-pestana-home-detalle');

    expect(silueta.props.d).toBe(
      'M12 2.5c-.7 0-1.4.25-1.9.7L3.65 8.95a3 3 0 0 0-1.05 2.3v7.2A3.55 3.55 0 0 0 6.15 22h11.7a3.55 3.55 0 0 0 3.55-3.55v-7.2a3 3 0 0 0-1.05-2.3L13.9 3.2c-.5-.45-1.2-.7-1.9-.7Z',
    );
    expect(detalle.props.d).toBe('M8.5 15.5h7');
  });

  it('conserva los cuatro destinos contextuales del conductor', () => {
    const { getAllByRole, getByText, queryByText } = renderTabBar({
      activa: 'home', esConductor: true, onCambiar: jest.fn(),
    });

    expect(getAllByRole('tab')).toHaveLength(4);
    expect(getByText('Viajes')).toBeTruthy();
    expect(getByText('Mis viajes')).toBeTruthy();
    expect(getByText('Mensajes')).toBeTruthy();
    expect(getByText('Perfil')).toBeTruthy();
    expect(queryByText('Mis reservas')).toBeNull();
  });

  it('usa Lucide CarFront de 32px y trazo 2 en Mis viajes', () => {
    const { getByTestId } = renderTabBar({
      activa: 'mis-viajes', esConductor: true, onCambiar: jest.fn(),
    });

    const icono = getByTestId('icono-pestana-mis-viajes');
    expect(icono.props.width).toBe(32);
    expect(icono.props.height).toBe(32);
    expect(icono.props.strokeWidth).toBe(2);
    expect(icono.props.stroke).toBe('#A65A24');
  });

  it('usa la geometría Lucide en el icono de Mis viajes durante la pulsación larga', () => {
    const { getByTestId } = renderTabBar({
      activa: 'mis-viajes', esConductor: true, onCambiar: jest.fn(),
    });

    const icono = getByTestId('icono-pestana-mis-viajes');
    expect(icono.type.name).toBe('Svg');
  });

  it('rellena el icono de Perfil hasta su borde inferior durante la selección', () => {
    const { getByTestId } = renderTabBar({
      activa: 'perfil', esConductor: true, onCambiar: jest.fn(),
    });

    const relleno = getByTestId('icono-pestana-perfil-silueta');
    const contorno = getByTestId('icono-pestana-perfil-contorno');

    expect(relleno.props.d).toBe(
      'M19 22v-3a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v3Z M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    );
    expect(contorno.props.d).toBe('M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z');
  });

  it('mantiene cápsula de 68px y capas hermanas en orden A, B, C', () => {
    const { getByTestId } = renderTabBar({
      activa: 'home', esConductor: false, onCambiar: jest.fn(),
    });

    const barra = getByTestId('barra-pestanas');
    const fondo = getByTestId('barra-pestanas-fondo');
    const pildora = getByTestId('indicador-pestana');
    const contenido = getByTestId('barra-pestanas-contenido');
    const estiloBarra = StyleSheet.flatten(barra.props.style);
    const estiloPildora = StyleSheet.flatten(pildora.props.style);

    expect(estiloBarra.height).toBe(64);
    expect(estiloBarra.borderRadius).toBe(32);
    expect(StyleSheet.flatten(getByTestId('barra-pestanas-tinte').props.style).backgroundColor).toBe('rgba(251,249,247,0.65)');
    expect(estiloPildora.height).toBe(56);
    expect(estiloPildora.borderRadius).toBe(28);
    expect(fondo.props.intensity).toBe(18);
    expect(StyleSheet.flatten(fondo.props.style).backgroundColor).toBe('rgba(251,249,247,0.65)');
    expect(pildora.props.children).toBeUndefined();

    const hijos = React.Children.toArray(
      barra.props.children,
    ) as Array<React.ReactElement<{ testID?: string }>>;

    expect(hijos).toHaveLength(3);
    expect(hijos[0].props.testID).toBe('barra-pestanas-fondo');
    expect(hijos[1].props.testID).toBe('indicador-pestana');
    expect(hijos[2].props.testID).toBe('barra-pestanas-contenido');

    expect(estiloPildora.height).toBe(60);
    expect(estiloPildora.borderRadius).toBe(30);
    expect(contenido.props.style).toBeDefined();
  });

  it('no aplica escalas ni transformaciones al contenido, iconos o textos', () => {
    const { getByTestId } = renderTabBar({
      activa: 'home', esConductor: false, onCambiar: jest.fn(),
    });

    const contenido = StyleSheet.flatten(getByTestId('barra-pestanas-contenido').props.style);
    const pestana = StyleSheet.flatten(getByTestId('pestana-home').props.style);
    const icono = getByTestId('icono-pestana-home');
    const texto = StyleSheet.flatten(getByTestId('texto-pestana-home').props.style);

    expect(contenido.transform).toBeUndefined();
    expect(pestana.transform).toBeUndefined();
    expect(icono.props.width).toBe(32);
    expect(icono.props.height).toBe(32);
    expect(texto.transform).toBeUndefined();
  });

  it('el destino activo deriva de la ruta y no de una selección local', () => {
    const onCambiar = jest.fn();
    const { getByRole, rerender } = renderTabBar({
      activa: 'home', esConductor: false, onCambiar,
    });

    fireEvent.press(getByRole('tab', { name: 'Mis reservas' }));
    expect(onCambiar).toHaveBeenCalledWith('reservas');
    expect(getByRole('tab', { name: 'Viajes' }).props.accessibilityState.selected).toBe(true);
    expect(getByRole('tab', { name: 'Mis reservas' }).props.accessibilityState.selected).toBe(false);

    rerender(
      <SafeAreaProvider initialMetrics={metricasIniciales}>
        <TabBar activa="reservas" esConductor={false} onCambiar={onCambiar} />
      </SafeAreaProvider>,
    );

    expect(getByRole('tab', { name: 'Viajes' }).props.accessibilityState.selected).toBe(false);
    expect(getByRole('tab', { name: 'Mis reservas' }).props.accessibilityState.selected).toBe(true);
  });

  it('permite navegar en orden rápido por los cuatro destinos sin estado paralelo', () => {
    const onCambiar = jest.fn();
    const { getByRole, rerender } = renderTabBar({
      activa: 'home', esConductor: false, onCambiar,
    });

    const destinos = [
      ['Mis reservas', 'reservas'],
      ['Mensajes', 'mensajes'],
      ['Perfil', 'perfil'],
      ['Viajes', 'home'],
    ] as const;

    destinos.forEach(([nombre, id]) => {
      fireEvent.press(getByRole('tab', { name: nombre }));
      rerender(
        <SafeAreaProvider initialMetrics={metricasIniciales}>
          <TabBar activa={id} esConductor={false} onCambiar={onCambiar} />
        </SafeAreaProvider>,
      );
      expect(getByRole('tab', { name: nombre }).props.accessibilityState.selected).toBe(true);
    });

    expect(onCambiar.mock.calls.map(llamada => llamada[0])).toEqual([
      'reservas', 'mensajes', 'perfil', 'home',
    ]);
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
      nativeEvent: { layout: { x: 190, y: 4, width: 92, height: 60 } },
    });

    expect(onMedirPestanaTour).toHaveBeenLastCalledWith('mensajes', {
      x: 190, y: 704, width: 92, height: 60,
    });
  });

  it('mantiene el vidrio sin contorno blanco visible y recupera la burbuja translúcida', () => {
    const { getByTestId } = renderTabBar({
      activa: 'home', esConductor: false, onCambiar: jest.fn(),
    });

    const recorte = StyleSheet.flatten(
      getByTestId('barra-pestanas-recorte').props.style,
    );
    const indicador = StyleSheet.flatten(
      getByTestId('indicador-pestana').props.style,
    );

    expect(recorte.borderColor).toBe('rgba(80,55,35,0.055)');
    expect(recorte.borderWidth).toBe(StyleSheet.hairlineWidth);
    expect(indicador.borderWidth).toBeUndefined();
    expect(indicador.backgroundColor).toBe('rgba(243,224,208,0.60)');
  });

  it('mantiene icono y etiqueta centrados dentro de cada columna', () => {
    const { getByTestId } = renderTabBar({
      activa: 'home', esConductor: false, onCambiar: jest.fn(),
    });

    const burbuja = StyleSheet.flatten(getByTestId('burbuja-pestana-home').props.style);
    const etiqueta = StyleSheet.flatten(getByTestId('etiqueta-pestana-home').props.style);
    expect(burbuja.width).toBe(46);
    expect(burbuja.height).toBe(30);
    expect(etiqueta.minHeight).toBe(17);
  });

  it('permite abrir Perfil desde la navegación del conductor', () => {
    const onCambiar = jest.fn();
    const { getByRole } = renderTabBar({
      activa: 'home', esConductor: true, onCambiar,
    });

    fireEvent.press(getByRole('tab', { name: 'Perfil' }));
    expect(onCambiar).toHaveBeenCalledWith('perfil');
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
      activa: 'home', esConductor: false, onCambiar, onVolverArriba,
    });

    const viajes = getByRole('tab', { name: 'Viajes' });
    fireEvent.press(viajes);
    fireEvent.press(viajes);

    expect(onVolverArriba).toHaveBeenCalledWith('home');
    expect(onCambiar).toHaveBeenCalledTimes(2);
  });
});
