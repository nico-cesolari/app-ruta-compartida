// Archivo: mobile/src/presentation/components/CentroOperacionesViaje.test.tsx
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ViajeDto } from '../../data/datasources/ViajesApi';
import { useServiciosCentroOperaciones } from '../hooks/useServiciosCentroOperaciones';
import { CentroOperacionesViaje } from './CentroOperacionesViaje';

jest.mock('../hooks/useServiciosCentroOperaciones', () => ({
  useServiciosCentroOperaciones: jest.fn(),
}));

jest.mock('./Icono', () => ({ Icono: () => null }));
jest.mock('./ChipEstado', () => ({ ChipEstado: () => null }));
jest.mock('./BotonAccion', () => {
  const ReactNative = require('react-native');
  return {
    BotonAccion: ({ label, onPress, disabled }: {
      label: string;
      onPress?: () => void;
      disabled?: boolean;
    }) => ReactNative.createElement(
      ReactNative.Pressable,
      {
        accessibilityRole: 'button',
        accessibilityLabel: label,
        onPress,
        disabled,
      },
      ReactNative.createElement(ReactNative.Text, null, label),
    ),
  };
});

const mockUseServicios = useServiciosCentroOperaciones as jest.Mock;
const mockObtenerSolicitudes = jest.fn();
const mockObtenerParadas = jest.fn();
const mockObtenerSeguimiento = jest.fn();
const mockObtenerCobros = jest.fn();
const mockObtenerPagosQr = jest.fn();
const mockObtenerEnviosRecibidosPagina = jest.fn();
const mockObtenerConversaciones = jest.fn();
const mockEnviarMensaje = jest.fn();

const viaje = {
  id: 'viaje-envios-paginados',
  conductor_id: 'conductor-1',
  origen: 'Villa María',
  destino: 'Córdoba',
  estado: 'publicado',
  fecha_salida: '2030-01-01T12:00:00-03:00',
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
  acepta_paquetes: true,
} as unknown as ViajeDto;

function renderCentroOperaciones() {
  return render(
    <CentroOperacionesViaje
      viaje={viaje}
      onAbrirSeguimiento={jest.fn()}
      onAdministrarAsientos={jest.fn()}
      onCancelarViaje={jest.fn()}
    />,
  );
}

describe('CentroOperacionesViaje', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockObtenerSolicitudes.mockResolvedValue([]);
    mockObtenerParadas.mockResolvedValue([]);
    mockObtenerSeguimiento.mockResolvedValue({ activo: false });
    mockObtenerCobros.mockResolvedValue({ confirmaciones: [] });
    mockObtenerPagosQr.mockResolvedValue({ pagos: [] });
    mockObtenerEnviosRecibidosPagina.mockResolvedValue({
      paquetes: [],
      siguienteCursor: 'cursor-pagina-2',
    });
    mockObtenerConversaciones.mockResolvedValue([]);
    mockEnviarMensaje.mockResolvedValue({ id: 'mensaje-enviado' });
    mockUseServicios.mockReturnValue({
      obtenerSolicitudes: mockObtenerSolicitudes,
      obtenerParadas: mockObtenerParadas,
      obtenerSeguimiento: mockObtenerSeguimiento,
      obtenerCobros: mockObtenerCobros,
      obtenerPagosQr: mockObtenerPagosQr,
      obtenerEnviosRecibidosPagina: mockObtenerEnviosRecibidosPagina,
      obtenerConversaciones: mockObtenerConversaciones,
      enviarMensaje: mockEnviarMensaje,
    });
  });

  it('mantiene el encabezado compacto y deja los indicadores para el resumen', async () => {
    renderCentroOperaciones();

    expect(screen.getByText('Centro de operaciones')).toBeTruthy();
    expect(screen.getByText('Gestioná pasajeros, cobros y recorrido.')).toBeTruthy();
    expect(screen.queryByText(/pendientes · .*reservas confirmadas/)).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Abrir centro de operaciones del viaje' }));
    await waitFor(() => expect(screen.getByText('Estado operativo')).toBeTruthy());
  });

  it('no avanza la paginación al salir y volver a abrir la pestaña Envíos', async () => {
    renderCentroOperaciones();
    await waitFor(() => expect(screen.getByText('Estado operativo')).toBeTruthy());

    fireEvent.press(screen.getByRole('tab', { name: 'Envíos' }));
    await waitFor(() => expect(mockObtenerEnviosRecibidosPagina).toHaveBeenCalledTimes(1));
    expect(mockObtenerEnviosRecibidosPagina).toHaveBeenLastCalledWith(null, 50);

    fireEvent.press(screen.getByRole('tab', { name: 'Resumen' }));
    fireEvent.press(screen.getByRole('tab', { name: 'Envíos' }));

    await waitFor(() => expect(screen.getByText('Todavía no aparecen envíos de este viaje')).toBeTruthy());
    expect(mockObtenerEnviosRecibidosPagina).toHaveBeenCalledTimes(1);
  });

  it('solo obtiene la página siguiente cuando el conductor pulsa Cargar más envíos', async () => {
    renderCentroOperaciones();
    await waitFor(() => expect(screen.getByText('Estado operativo')).toBeTruthy());

    fireEvent.press(screen.getByRole('tab', { name: 'Envíos' }));
    await waitFor(() => expect(screen.getByText('Cargar más envíos')).toBeTruthy());

    fireEvent.press(screen.getByRole('button', { name: 'Cargar más envíos' }));

    await waitFor(() => expect(mockObtenerEnviosRecibidosPagina).toHaveBeenCalledTimes(2));
    expect(mockObtenerEnviosRecibidosPagina).toHaveBeenNthCalledWith(1, null, 50);
    expect(mockObtenerEnviosRecibidosPagina).toHaveBeenNthCalledWith(2, 'cursor-pagina-2', 50);
  });

  it('muestra un QR dinámico pendiente en el asiento correspondiente', async () => {
    mockObtenerSolicitudes.mockResolvedValue([{
      id: 'solicitud-qr',
      pasajero_id: 'pasajero-qr',
      estado: 'aceptada',
      pasajero_nombre: 'Pasajero QR',
      cantidad_asientos: 1,
      pasajeros: [],
    }]);
    mockObtenerPagosQr.mockResolvedValue({
      pagos: [{
        id: 'qr-pendiente',
        solicitud_id: 'solicitud-qr',
        pasajero_id: 'pasajero-qr',
        asiento_numero: 1,
        importe_centavos: 250000,
        moneda_codigo: 'ARS',
        estado: 'pendiente',
        creado_en: '2026-12-02T12:00:00Z',
        expira_en: Math.floor(Date.now() / 1000) + 600,
      }],
    });

    renderCentroOperaciones();
    await waitFor(() => expect(screen.getByText('Estado operativo')).toBeTruthy());
    fireEvent.press(screen.getByRole('tab', { name: 'Cobros' }));

    await waitFor(() => expect(screen.getByText('QR de Mercado Pago pendiente de pago')).toBeTruthy());
    expect(mockObtenerPagosQr).toHaveBeenCalledWith('viaje-envios-paginados');
  });

  it('prioriza el cobro acreditado en el ledger sobre un estado QR posterior conflictivo', async () => {
    mockObtenerSolicitudes.mockResolvedValue([{
      id: 'solicitud-qr',
      pasajero_id: 'pasajero-qr',
      estado: 'aceptada',
      pasajero_nombre: 'Pasajero QR',
      cantidad_asientos: 1,
      pasajeros: [],
    }]);
    mockObtenerCobros.mockResolvedValue({
      confirmaciones: [{
        id: 'cobro-confirmado',
        solicitud_id: 'solicitud-qr',
        pasajero_id: 'pasajero-qr',
        asiento_numero: 1,
        importe: 2500,
        moneda_codigo: 'ARS',
        moneda_simbolo: '
    mockObtenerSolicitudes.mockResolvedValue([{
      id: 'solicitud-1',
      pasajero_id: 'pasajero-1',
      estado: 'aceptada',
      pasajero_nombre: 'Pasajero de prueba',
      cantidad_asientos: 1,
      pasajeros: [],
    }]);

    let resolverConversaciones!: (conversaciones: Array<{
      id: string;
      viaje_id: string;
      pasajero_id: string;
      conductor_id: string;
    }>) => void;
    mockObtenerConversaciones.mockImplementation(() => new Promise(resolve => {
      resolverConversaciones = resolve;
    }));

    renderCentroOperaciones();
    await waitFor(() => expect(screen.getByText('Estado operativo')).toBeTruthy());
    fireEvent.press(screen.getByRole('tab', { name: 'Pasajeros' }));
    await waitFor(() => expect(screen.getByText('Pasajero de prueba')).toBeTruthy());

    fireEvent.press(screen.getByRole('checkbox', {
      name: 'Incluir a Pasajero de prueba en el aviso para varios pasajeros',
    }));
    fireEvent.changeText(screen.getByLabelText('Mensaje para varios pasajeros'), 'Salimos a las 08:00');

    const enviar = screen.getByRole('button', { name: 'Enviar a 1 pasajero' });
    fireEvent.press(enviar);
    fireEvent.press(enviar);

    expect(mockObtenerConversaciones).toHaveBeenCalledTimes(1);
    expect(mockEnviarMensaje).not.toHaveBeenCalled();

    resolverConversaciones([{
      id: 'conversacion-1',
      viaje_id: 'viaje-envios-paginados',
      pasajero_id: 'pasajero-1',
      conductor_id: 'conductor-1',
    }]);

    await waitFor(() => expect(mockEnviarMensaje).toHaveBeenCalledTimes(1));
    expect(mockEnviarMensaje).toHaveBeenCalledWith(
      'conversacion-1',
      'Salimos a las 08:00',
      expect.stringMatching(/^aviso-.+-solicitud-1$/),
    );
    await waitFor(() => expect(screen.getByText('Aviso enviado a 1 pasajero.')).toBeTruthy());
  });
});
,
        moneda_decimales: 2,
        confirmado_en: '2026-12-02T12:00:00Z',
        estado_pago: 'pagado',
      }],
    });
    mockObtenerPagosQr.mockResolvedValue({
      pagos: [{
        id: 'qr-duplicado',
        solicitud_id: 'solicitud-qr',
        pasajero_id: 'pasajero-qr',
        asiento_numero: 1,
        importe_centavos: 250000,
        moneda_codigo: 'ARS',
        estado: 'pago_duplicado',
        creado_en: '2026-12-02T12:10:00Z',
      }],
    });

    renderCentroOperaciones();
    await waitFor(() => expect(screen.getByText('Estado operativo')).toBeTruthy());
    fireEvent.press(screen.getByRole('tab', { name: 'Cobros' }));

    await waitFor(() => expect(screen.getByText(/Acreditado/)).toBeTruthy());
    expect(screen.queryByText(/QR duplicado/)).toBeNull();
  });

  it('bloquea un doble toque en el aviso masivo antes de resolver la consulta de chats', async () => {
    mockObtenerSolicitudes.mockResolvedValue([{
      id: 'solicitud-1',
      pasajero_id: 'pasajero-1',
      estado: 'aceptada',
      pasajero_nombre: 'Pasajero de prueba',
      cantidad_asientos: 1,
      pasajeros: [],
    }]);

    let resolverConversaciones!: (conversaciones: Array<{
      id: string;
      viaje_id: string;
      pasajero_id: string;
      conductor_id: string;
    }>) => void;
    mockObtenerConversaciones.mockImplementation(() => new Promise(resolve => {
      resolverConversaciones = resolve;
    }));

    renderCentroOperaciones();
    await waitFor(() => expect(screen.getByText('Estado operativo')).toBeTruthy());
    fireEvent.press(screen.getByRole('tab', { name: 'Pasajeros' }));
    await waitFor(() => expect(screen.getByText('Pasajero de prueba')).toBeTruthy());

    fireEvent.press(screen.getByRole('checkbox', {
      name: 'Incluir a Pasajero de prueba en el aviso para varios pasajeros',
    }));
    fireEvent.changeText(screen.getByLabelText('Mensaje para varios pasajeros'), 'Salimos a las 08:00');

    const enviar = screen.getByRole('button', { name: 'Enviar a 1 pasajero' });
    fireEvent.press(enviar);
    fireEvent.press(enviar);

    expect(mockObtenerConversaciones).toHaveBeenCalledTimes(1);
    expect(mockEnviarMensaje).not.toHaveBeenCalled();

    resolverConversaciones([{
      id: 'conversacion-1',
      viaje_id: 'viaje-envios-paginados',
      pasajero_id: 'pasajero-1',
      conductor_id: 'conductor-1',
    }]);

    await waitFor(() => expect(mockEnviarMensaje).toHaveBeenCalledTimes(1));
    expect(mockEnviarMensaje).toHaveBeenCalledWith(
      'conversacion-1',
      'Salimos a las 08:00',
      expect.stringMatching(/^aviso-.+-solicitud-1$/),
    );
    await waitFor(() => expect(screen.getByText('Aviso enviado a 1 pasajero.')).toBeTruthy());
  });

  it('permite cancelar el viaje mientras no haya reservas confirmadas', async () => {
    const onCancelarViaje = jest.fn();
    render(
      <CentroOperacionesViaje
        viaje={viaje}
        onAbrirSeguimiento={jest.fn()}
        onAdministrarAsientos={jest.fn()}
        onCancelarViaje={onCancelarViaje}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Cancelar viaje' })).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: 'Finalizar viaje' })).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Cancelar viaje' }));
    expect(onCancelarViaje).toHaveBeenCalledWith(viaje);
  });

  it('reemplaza cancelar por finalizar cuando existe al menos una reserva confirmada', async () => {
    mockObtenerSolicitudes.mockResolvedValue([{
      id: 'reserva-confirmada',
      pasajero_id: 'pasajero-confirmado',
      estado: 'aceptada',
      pasajero_nombre: 'Pasajero confirmado',
      cantidad_asientos: 1,
      pasajeros: [],
    }]);
    const onAbrirSeguimiento = jest.fn();
    const onCancelarViaje = jest.fn();

    render(
      <CentroOperacionesViaje
        viaje={viaje}
        onAbrirSeguimiento={onAbrirSeguimiento}
        onAdministrarAsientos={jest.fn()}
        onCancelarViaje={onCancelarViaje}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Finalizar viaje' })).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: 'Cancelar viaje' })).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Finalizar viaje' }));
    expect(onAbrirSeguimiento).toHaveBeenCalledWith(viaje.id, true);
    expect(onCancelarViaje).not.toHaveBeenCalled();
  });

});
