// Archivo: mobile/src/presentation/components/TarjetaViajeConductor.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ViajeDto } from '../../data/datasources/ViajesApi';
import { TarjetaViajeConductor } from './TarjetaViajeConductor';

jest.mock('./Icono', () => ({
  Icono: () => null,
}));
jest.mock('./CentroOperacionesViaje', () => ({
  CentroOperacionesViaje: () => null,
}));

const viaje = {
  id: 'viaje-compacto',
  origen: 'Villa María',
  destino: 'Córdoba',
  estado: 'publicado',
  fecha_salida: '2026-12-05T12:00:00-03:00',
  asientos_totales: 4,
  asientos_disponibles: 3,
  asientos_reservados: [],
  asientos_reservados_pendientes: [],
  asientos_ocupados: [],
  asientos_ocupados_conductor: [],
  asientos_no_disponibles: [],
  layout_asientos: [],
  precio_por_asiento: 2500,
  moneda_codigo: 'ARS',
  moneda_decimales: 2,
} as unknown as ViajeDto;

function TarjetaControlada() {
  const [expandida, setExpandida] = React.useState(false);
  return (
    <TarjetaViajeConductor
      viaje={viaje}
      onAbrirSeguimiento={jest.fn()}
      onAdministrarAsientos={jest.fn()}
      onCancelarViaje={jest.fn()}
      activaPantalla={false}
      expandida={expandida}
      onAlternarExpandida={() => setExpandida(actual => !actual)}
    />
  );
}

describe('TarjetaViajeConductor', () => {
  it('mantiene una fila compacta y despliega la administración al tocarla', () => {
    render(<TarjetaControlada />);

    const fila = screen.getByTestId('viaje-conductor-expandir-viaje-compacto');
    expect(fila.props.accessibilityState?.expanded).toBe(false);
    expect(screen.getByText('Villa María → Córdoba').props.numberOfLines).toBe(1);
    expect(screen.getByText('3/4 libres')).toBeTruthy();
    expect(screen.getByText(/\/ lugar$/)).toBeTruthy();
    expect(screen.queryByText('LUGARES DISPONIBLES')).toBeNull();

    fireEvent.press(fila);

    expect(screen.getByTestId('viaje-conductor-expandir-viaje-compacto').props.accessibilityState?.expanded).toBe(true);
    expect(screen.getByText('Villa María → Córdoba').props.numberOfLines).toBe(1);
    expect(screen.getByText('3/4 libres')).toBeTruthy();
    expect(screen.getByText('Publicado')).toBeTruthy();
    expect(screen.getByText('LUGARES DISPONIBLES')).toBeTruthy();
    expect(screen.getByText('PRECIO POR LUGAR')).toBeTruthy();
  });
  it('permite seleccionar el viaje para una colección compartida', () => {
    const alternar = jest.fn();
    render(
      <TarjetaViajeConductor
        viaje={viaje}
        onAbrirSeguimiento={jest.fn()}
        onAdministrarAsientos={jest.fn()}
        onCancelarViaje={jest.fn()}
        activaPantalla={false}
        expandida={false}
        onAlternarExpandida={jest.fn()}
        modoSeleccionCompartir
        seleccionable
        seleccionada={false}
        onAlternarSeleccion={alternar}
      />,
    );

    const fila = screen.getByTestId('viaje-conductor-expandir-viaje-compacto');
    expect(fila.props.accessibilityState?.selected).toBe(false);
    fireEvent.press(fila);
    expect(alternar).toHaveBeenCalledTimes(1);
  });

  it('no permite seleccionar ni compartir un viaje cancelado', () => {
    const alternar = jest.fn();
    const viajeCancelado = { ...viaje, estado: 'cancelado' } as ViajeDto;
    render(
      <TarjetaViajeConductor
        viaje={viajeCancelado}
        onAbrirSeguimiento={jest.fn()}
        onAdministrarAsientos={jest.fn()}
        onCancelarViaje={jest.fn()}
        activaPantalla={false}
        expandida={false}
        onAlternarExpandida={jest.fn()}
        modoSeleccionCompartir
        seleccionable={false}
        onAlternarSeleccion={alternar}
      />,
    );

    const fila = screen.getByTestId('viaje-conductor-expandir-viaje-compacto');
    expect(fila.props.accessibilityState?.disabled).toBe(true);
    fireEvent.press(fila);
    expect(alternar).not.toHaveBeenCalled();
  });

  it('ofrece compartir individualmente un viaje publicado', () => {
    const compartir = jest.fn();
    render(
      <TarjetaViajeConductor
        viaje={viaje}
        onAbrirSeguimiento={jest.fn()}
        onAdministrarAsientos={jest.fn()}
        onCancelarViaje={jest.fn()}
        activaPantalla={false}
        expandida={false}
        onAlternarExpandida={jest.fn()}
        onCompartir={compartir}
      />,
    );

    fireEvent.press(screen.getByLabelText('Compartir viaje: Villa María → Córdoba'));
    expect(compartir).toHaveBeenCalledTimes(1);
  });

});
