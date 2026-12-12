// Archivo: mobile/__tests__/CobroSheet.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ResultadoQrCobro } from '../src/modules/viajes';
import { CobroSheet } from '../src/presentation/screens/CobroSheet';

jest.mock('../src/presentation/components/HojaInferior', () => {
  const ReactMock = require('react');
  return {
    HojaInferior: ({ children }: { children: React.ReactNode }) =>
      ReactMock.createElement(ReactMock.Fragment, null, children),
  };
});

jest.mock('../src/presentation/components/QrRevealScan', () => ({
  QrRevealScan: () => null,
}));

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

jest.mock('../src/presentation/components/BotonAccion', () => {
  const ReactMock = require('react');
  const { Pressable, Text } = require('react-native');
  return {
    BotonAccion: ({
      label,
      accessibilityLabel,
      disabled,
      onPress,
    }: {
      label: string;
      accessibilityLabel?: string;
      disabled?: boolean;
      onPress?: () => void;
    }) => ReactMock.createElement(
      Pressable,
      {
        accessibilityRole: 'button',
        accessibilityLabel: accessibilityLabel || label,
        disabled,
        onPress,
      },
      ReactMock.createElement(Text, null, label),
    ),
  };
});

const qrTransferencia: ResultadoQrCobro = {
  viaje_id: 'viaje-1',
  link_cobro: null,
  qr_svg: null,
  qr_matriz: null,
  alias_cobro: 'ruta.nico',
  tipo_cobro: 'transferencia',
  destino_cobro: 'Cuenta del conductor',
  importe: null,
  moneda_codigo: 'ARS',
  moneda_simbolo: '$',
  moneda_decimales: 2,
  nota: 'Transferencia bancaria',
  estados_pago: {},
};

function crearProps(overrides: Partial<React.ComponentProps<typeof CobroSheet>> = {}) {
  return {
    visible: true,
    qr: qrTransferencia,
    pasajeros: [],
    estadosPago: {},
    compartiendoPasajeros: {},
    seleccionPasajeros: [],
    modoSeleccion: 'todos' as const,
    precioPorAsiento: 2500,
    reducirMovimiento: true,
    onClose: jest.fn(),
    onSeleccionarUnoPorUno: jest.fn(),
    onSeleccionarTodos: jest.fn(),
    onAumentarSeleccion: jest.fn(),
    onAlternarPasajero: jest.fn(),
    onCompartirLink: jest.fn(),
    onCompartirPasajero: jest.fn(),
    onConfirmarPago: jest.fn(),
    onAbrirLink: jest.fn(),
    qrPorPasajero: {},
    pasajeroQrActivoId: null,
    generandoQrPasajeros: {},
    onGenerarQrPasajero: jest.fn(),
    onMostrarQrPasajero: jest.fn(),
    ...overrides,
  };
}

describe('CobroSheet: alternativa de transferencia', () => {
  it('ofrece compartir el alias desde el bloque de transferencia', () => {
    const props = crearProps();
    render(<CobroSheet {...props} />);

    expect(screen.getByText('¿No podés escanear el QR?')).toBeTruthy();
    expect(screen.getByText('ruta.nico')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', {
      name: 'Compartir alias y datos de transferencia',
    }));

    expect(props.onCompartirLink).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', {
      name: 'Compartir link y alias de cobro',
    })).toBeNull();
  });

  it('mantiene la acción general de compartir cuando no hay alias', () => {
    const props = crearProps({
      qr: {
        ...qrTransferencia,
        alias_cobro: null,
        tipo_cobro: 'mercadopago',
        link_cobro: 'https://link.mercadopago.com.ar/ruta-compartida',
      },
    });
    render(<CobroSheet {...props} />);

    expect(screen.queryByRole('button', {
      name: 'Compartir alias y datos de transferencia',
    })).toBeNull();
    expect(screen.getByRole('button', {
      name: 'Compartir link y alias de cobro',
    })).toBeTruthy();
  });
});
