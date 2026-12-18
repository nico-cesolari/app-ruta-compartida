// Archivo: mobile/__tests__/SelectorAsientos.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, StyleSheet } from 'react-native';
import { SelectorAsientos, type LayoutAsiento } from '../src/presentation/components/SelectorAsientos';
import { styles as estilosAsientos } from '../src/presentation/components/asientos/SelectorAsientos.styles';
import * as Haptics from 'expo-haptics';

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn().mockResolvedValue(undefined) }));

const layout: LayoutAsiento[] = [
  { id: 'driver', etiqueta: 'Conductor', rol: 'conductor', x: 15, y: 40, width: 22, height: 15 },
  { id: 'front_right', etiqueta: 'Acompañante', rol: 'pasajero', x: 63, y: 40, width: 22, height: 15 },
  { id: 'rear_left', etiqueta: 'Trasero izquierdo', rol: 'pasajero', x: 15, y: 70, width: 22, height: 15 },
];

function SelectorAsientosControlado() {
  const [seleccionados, setSeleccionados] = React.useState<string[]>([]);
  return (
    <SelectorAsientos
      layout={layout}
      seleccionados={seleccionados}
      maximoSeleccionable={2}
      precioPorAsiento={3500}
      onChange={setSeleccionados}
    />
  );
}

describe('SelectorAsientos (componente)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('usa la proporción original del asiento de auto como estándar para todos los vehículos', () => {
    const siluetaCompartida = StyleSheet.flatten(estilosAsientos.asientoSilueta);
    expect(siluetaCompartida?.transform).toEqual([{ scaleX: 1.04 }, { scaleY: 1.09 }]);
    expect(estilosAsientos.asientoNumeroPosicion.top).toBe('8%');
    expect(estilosAsientos).not.toHaveProperty('asientoSiluetaAuto');
    expect(estilosAsientos).not.toHaveProperty('asientoNumeroAuto');
  });

  it('centra los símbolos de la leyenda dentro de indicadores de igual tamaño', () => {
    render(
      <SelectorAsientos
        layout={layout}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        compacto
        mostrarResumenSeleccion={false}
        onChange={jest.fn()}
      />,
    );

    for (const simbolo of ['✓', 'C', 'R', '…', '×']) {
      const contenedor = screen.getByText(simbolo).parent;
      expect(StyleSheet.flatten(contenedor?.props.style)).toMatchObject({
        width: 14,
        height: 14,
        alignItems: 'center',
        justifyContent: 'center',
      });
    }

    const itemLibre = StyleSheet.flatten(screen.getByText('Libre').parent?.props.style);
    expect(itemLibre).toMatchObject({
      minHeight: 28,
      alignItems: 'center',
      justifyContent: 'center',
    });
  });

  it('muestra el selector y la leyenda en el modo compacto de reserva', () => {
    render(
      <SelectorAsientos
        layout={layout}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        compacto
        mostrarResumenSeleccion={false}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText('Elegí tus asientos')).toBeTruthy();
    expect(screen.getByText('Frente')).toBeTruthy();
    expect(screen.getByText('Baúl')).toBeTruthy();
    expect(screen.getByText('Libre')).toBeTruthy();
    expect(screen.getByText('Elegido')).toBeTruthy();
    expect(screen.getByText('Ocupado')).toBeTruthy();
  });

  it('muestra cuántos asientos siguen disponibles con una etiqueta clara', () => {
    render(
      <SelectorAsientos
        layout={layout}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText('Disponibles')).toBeTruthy();
    expect(screen.getByLabelText('Asientos disponibles: 2')).toBeTruthy();
    expect(screen.queryByText('Restantes')).toBeNull();
  });

  it('notifica la selección y da feedback háptico en un asiento libre', () => {
    // Arrange
    const onChange = jest.fn();
    render(
      <SelectorAsientos
        layout={layout}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        onChange={onChange}
      />,
    );

    // Act
    fireEvent.press(screen.getByRole('button', { name: 'Asiento 1, libre' }));

    // Assert
    expect(onChange).toHaveBeenCalledWith(['front_right']);
    if (Platform.OS === 'ios') expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it('anuncia el asiento tocado con su número y estado actual', () => {
    render(<SelectorAsientosControlado />);
    fireEvent.press(screen.getByRole('button', { name: 'Asiento 1, libre' }));
    expect(screen.getByText('Asiento 1 · Elegido')).toBeTruthy();
  });

  it('muestra Conductor y no Vos cuando un pasajero visualiza el asiento', () => {
    render(
      <SelectorAsientos
        layout={layout}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        onChange={jest.fn()}
      />,
    );
    const asientoConductor = screen.getByRole('button', {
      name: 'Conductor, asiento del conductor, no seleccionable',
    });
    expect(screen.getByText('C')).toBeTruthy();
    expect(screen.getByText('Conductor')).toBeTruthy();
    expect(asientoConductor.props.accessibilityState.disabled).toBe(true);
  });

  it('mantiene la C dentro del asiento del conductor en el modo de gestión', () => {
    render(
      <SelectorAsientos
        layout={layout}
        modoConductor="no-disponible"
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        onChange={jest.fn()}
      />,
    );
    expect(screen.getByRole('button', {
      name: 'Conductor, asiento del conductor, no seleccionable',
    })).toBeTruthy();
    expect(screen.getByText('C')).toBeTruthy();
    expect(screen.queryByText('Vos')).toBeNull();
  });

  it('corrige a dos plazas los layouts heredados de camión cuando no hay reservas extra', () => {
    const layoutCamionHeredado: LayoutAsiento[] = [
      { id: 'driver', etiqueta: 'Conductor', rol: 'conductor', x: 8, y: 18, width: 16, height: 12 },
      { id: 'front_right', etiqueta: 'Acompañante', rol: 'pasajero', x: 74, y: 18, width: 16, height: 12 },
      { id: 'rear_left', etiqueta: 'Trasero izquierdo', rol: 'pasajero', x: 8, y: 42, width: 16, height: 12 },
      { id: 'rear_middle', etiqueta: 'Trasero central', rol: 'pasajero', x: 42, y: 42, width: 16, height: 12 },
      { id: 'rear_right', etiqueta: 'Trasero derecho', rol: 'pasajero', x: 74, y: 42, width: 16, height: 12 },
      { id: 'rear_2_middle', etiqueta: 'Trasero central 2', rol: 'pasajero', x: 42, y: 66, width: 16, height: 12 },
    ];

    render(
      <SelectorAsientos
        layout={layoutCamionHeredado}
        vehiculoModelo="Camión Iveco"
        cantidadAsientos={5}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Asiento 1, libre' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Asiento 2, libre' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Asiento 3, libre' })).toBeNull();
  });

  it('conserva y bloquea plazas heredadas de camión cuando tienen reservas activas', () => {
    const layoutCamionHeredado: LayoutAsiento[] = [
      { id: 'driver', etiqueta: 'Conductor', rol: 'conductor', x: 8, y: 18, width: 16, height: 12 },
      { id: 'front_right', etiqueta: 'Acompañante', rol: 'pasajero', x: 74, y: 18, width: 16, height: 12 },
      { id: 'rear_left', etiqueta: 'Trasero izquierdo', rol: 'pasajero', x: 8, y: 42, width: 16, height: 12 },
      { id: 'rear_middle', etiqueta: 'Trasero central', rol: 'pasajero', x: 42, y: 42, width: 16, height: 12 },
      { id: 'rear_right', etiqueta: 'Trasero derecho', rol: 'pasajero', x: 74, y: 42, width: 16, height: 12 },
      { id: 'rear_2_middle', etiqueta: 'Trasero central 2', rol: 'pasajero', x: 42, y: 66, width: 16, height: 12 },
    ];

    render(
      <SelectorAsientos
        layout={layoutCamionHeredado}
        vehiculoModelo="Camión Iveco"
        cantidadAsientos={5}
        reservados={['rear_middle']}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Asiento 3, reservado' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Asiento 4, ocupado' }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Asiento 5, ocupado' }).props.accessibilityState.disabled).toBe(true);
  });

  it('resume las plazas por estado en la gestión del conductor', () => {
    const layoutEstados: LayoutAsiento[] = [
      { id: 'driver', etiqueta: 'Conductor', rol: 'conductor', x: 15, y: 20, width: 22, height: 15 },
      { id: 'front_right', etiqueta: 'Acompañante', rol: 'pasajero', x: 63, y: 20, width: 22, height: 15 },
      { id: 'rear_left', etiqueta: 'Trasero izquierdo', rol: 'pasajero', x: 15, y: 45, width: 22, height: 15 },
      { id: 'rear_middle', etiqueta: 'Trasero central', rol: 'pasajero', x: 39, y: 45, width: 22, height: 15 },
      { id: 'rear_right', etiqueta: 'Trasero derecho', rol: 'pasajero', x: 63, y: 45, width: 22, height: 15 },
      { id: 'rear_2_left', etiqueta: 'Trasero izquierdo 2', rol: 'pasajero', x: 15, y: 70, width: 22, height: 15 },
      { id: 'rear_2_middle', etiqueta: 'Trasero central 2', rol: 'pasajero', x: 39, y: 70, width: 22, height: 15 },
    ];

    render(
      <SelectorAsientos
        layout={layoutEstados}
        bloqueados={['front_right']}
        ocupadosConductor={['rear_left']}
        reservados={['rear_middle']}
        reservadosPendientes={['rear_right']}
        noDisponibles={['rear_2_left']}
        modoConductor="no-disponible"
        seleccionados={[]}
        maximoSeleccionable={6}
        precioPorAsiento={3500}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByLabelText('Libres: 1')).toBeTruthy();
    expect(screen.getByLabelText('Ocupados: 2')).toBeTruthy();
    expect(screen.getByLabelText('Reservados: 1')).toBeTruthy();
    expect(screen.getByLabelText('Pendientes: 1')).toBeTruthy();
    expect(screen.getByLabelText('No disponibles: 1')).toBeTruthy();
    expect(screen.getByLabelText('Plazas editables: 1')).toBeTruthy();
    expect(screen.getByText('3 plazas ofrecidas de 6')).toBeTruthy();
  });

  it('impide modificar plazas bloqueadas en la gestión del conductor', () => {
    const onCambiarNoDisponibles = jest.fn();
    render(
      <SelectorAsientos
        layout={layout}
        bloqueados={['front_right']}
        modoConductor="no-disponible"
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        onCambiarNoDisponibles={onCambiarNoDisponibles}
        onChange={jest.fn()}
      />,
    );

    const asiento = screen.getByRole('button', { name: 'Asiento 1, ocupado' });
    expect(asiento.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(asiento);
    expect(onCambiarNoDisponibles).not.toHaveBeenCalled();
    if (Platform.OS === 'ios') expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  it('excluye las plazas bloqueadas del total editable para acompañantes', () => {
    const onCambiarOcupadosConductor = jest.fn();
    render(
      <SelectorAsientos
        layout={layout}
        bloqueados={['front_right']}
        modoConductor="ocupado"
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        onCambiarOcupadosConductor={onCambiarOcupadosConductor}
        onChange={jest.fn()}
      />,
    );

    const asiento = screen.getByRole('button', { name: 'Asiento 1, ocupado' });
    expect(screen.getByLabelText('Plazas editables: 1')).toBeTruthy();
    expect(asiento.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(asiento);
    expect(onCambiarOcupadosConductor).not.toHaveBeenCalled();
  });

  it('muestra el importe con el código y la precisión históricos del viaje', () => {
    render(
      <SelectorAsientos
        layout={layout}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        monedaCodigo="ZZZ"
        monedaDecimales={3}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText('3.500 ZZZ c/u')).toBeTruthy();
  });

  it('impide seleccionar asientos reservados aunque no estén en la lista general de bloqueados', () => {
    const onChange = jest.fn();
    render(
      <SelectorAsientos
        layout={layout}
        reservados={['front_right']}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        onChange={onChange}
      />,
    );

    const asientoReservado = screen.getByRole('button', { name: 'Asiento 1, reservado' });
    fireEvent.press(asientoReservado);

    expect(asientoReservado.props.accessibilityState.disabled).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('anuncia por separado los asientos con solicitud pendiente', () => {
    render(
      <SelectorAsientos
        layout={layout}
        reservadosPendientes={['front_right']}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        onChange={jest.fn()}
      />,
    );

    const asientoPendiente = screen.getByRole('button', { name: 'Asiento 1, pendiente de confirmación' });
    expect(asientoPendiente.props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText('Pendiente')).toBeTruthy();
    expect(screen.getByText('Reservado')).toBeTruthy();
  });

  it('impide seleccionar un asiento bloqueado', () => {
    // Arrange
    const onChange = jest.fn();
    render(
      <SelectorAsientos
        layout={layout}
        bloqueados={['front_right']}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        onChange={onChange}
      />,
    );

    // Act
    const asientoBloqueado = screen.getByRole('button', { name: 'Asiento 1, ocupado' });
    fireEvent.press(asientoBloqueado);

    // Assert
    expect(asientoBloqueado.props.accessibilityState.disabled).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('permite ocultar el resumen interno sin quitar la leyenda del plano', () => {
    render(
      <SelectorAsientos
        layout={layout}
        seleccionados={[]}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        mostrarResumenSeleccion={false}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText('Libre')).toBeTruthy();
    expect(screen.queryByText('Ningún asiento elegido')).toBeNull();
    expect(screen.queryByText(/c\/u$/)).toBeNull();
  });

  it('mantiene los números seleccionados cuando el contenedor muestra el total final', () => {
    render(
      <SelectorAsientos
        layout={layout}
        seleccionados={['front_right']}
        maximoSeleccionable={2}
        precioPorAsiento={3500}
        monedaCodigo="ZZZ"
        monedaDecimales={3}
        mostrarPrecioPorAsiento={false}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText('Asiento 1 elegido')).toBeTruthy();
    expect(screen.queryByText('3.500 ZZZ c/u')).toBeNull();
  });

});
