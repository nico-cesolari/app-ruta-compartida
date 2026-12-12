// Archivo: mobile/__tests__/SolicitudRecibidaCard.component.test.tsx
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SolicitudRecibidaCard } from '../src/modules/reservas/presentation/components/SolicitudRecibidaCard';
import type { SolicitudDto } from '../src/modules/reservas';

const solicitudBase: SolicitudDto & { viajeResumen: string } = {
  id: 'solicitud-1',
  viaje_id: 'viaje-1',
  pasajero_id: 'pasajero-1',
  cantidad_asientos: 1,
  estado: 'pendiente',
  creado: '2026-11-20T12:00:00.000Z',
  actualizado: '2026-11-20T12:00:00.000Z',
  fecha_salida: '2026-11-22T16:30:00.000Z',
  pasajero_nombre: 'Ana',
  viajeResumen: 'Leones → Córdoba',
};

const propsBase = {
  seleccionada: false,
  onCompartirPdf: jest.fn(),
  onCambiarSeleccion: jest.fn(),
  puntoEdicion: '',
  onCambiarPuntoEncuentro: jest.fn(),
  puntoGuardando: false,
  onGuardarPuntoEncuentro: jest.fn(),
};

describe('SolicitudRecibidaCard', () => {
  it('presenta el recorrido con origen y destino diferenciados', () => {
    const { getByText } = render(
      <SolicitudRecibidaCard solicitud={solicitudBase} {...propsBase} />,
    );

    expect(getByText('ORIGEN')).toBeTruthy();
    expect(getByText('Leones')).toBeTruthy();
    expect(getByText('DESTINO')).toBeTruthy();
    expect(getByText('Córdoba')).toBeTruthy();
  });

  it('expone una sola acción accesible para abrir el perfil del pasajero', () => {
    const onAbrirPerfilPublico = jest.fn();
    const { getAllByLabelText, getByLabelText } = render(
      <SolicitudRecibidaCard
        solicitud={solicitudBase}
        {...propsBase}
        onAbrirPerfilPublico={onAbrirPerfilPublico}
      />,
    );

    expect(getAllByLabelText('Ver perfil de Ana')).toHaveLength(1);
    fireEvent.press(getByLabelText('Ver perfil de Ana'));
    expect(onAbrirPerfilPublico).toHaveBeenCalledWith('pasajero-1');
  });

  it('destaca que las solicitudes pendientes requieren respuesta', () => {
    const { getByText } = render(
      <SolicitudRecibidaCard solicitud={solicitudBase} {...propsBase} />,
    );
    expect(getByText('Requiere tu respuesta')).toBeTruthy();
  });

  it('no muestra el aviso de respuesta en solicitudes confirmadas', () => {
    const { queryByText, getByText } = render(
      <SolicitudRecibidaCard solicitud={{ ...solicitudBase, estado: 'aceptada' }} {...propsBase} />,
    );
    expect(queryByText('Requiere tu respuesta')).toBeNull();
    expect(queryByText('Abrir chat con Ana')).toBeNull();
    expect(getByText('Punto de encuentro')).toBeTruthy();
  });

  it('abre el chat del viaje desde una solicitud confirmada', () => {
    const onAbrirChatDeViaje = jest.fn();
    const { getByLabelText } = render(
      <SolicitudRecibidaCard
        solicitud={{ ...solicitudBase, estado: 'aceptada' }}
        {...propsBase}
        onAbrirChatDeViaje={onAbrirChatDeViaje}
      />,
    );

    fireEvent.press(getByLabelText('Abrir chat con Ana'));

    expect(onAbrirChatDeViaje).toHaveBeenCalledTimes(1);
    expect(onAbrirChatDeViaje).toHaveBeenCalledWith('viaje-1', 'Ana');
  });

  it('muestra la fecha y hora de salida del viaje', () => {
    const { getByText } = render(
      <SolicitudRecibidaCard solicitud={solicitudBase} {...propsBase} />,
    );

    expect(getByText(/^Salida /)).toBeTruthy();
  });

  it('mantiene los datos secundarios plegados y permite desplegar pasajeros y condiciones', () => {
    const solicitud = {
      ...solicitudBase,
      pasajeros: [
        { nombre: 'Ana', apellido: 'Pérez' },
        { nombre: 'Luis', apellido: 'Gómez' },
      ],
      viaja_con_mascota: true,
      cantidad_mascotas: 1,
      detalle_mascotas: 'Transportadora',
      viaja_con_bebe: true,
      cantidad_bebes: 1,
      confirmo_condiciones_bebe: true,
    };
    const { getByLabelText, getByText, queryByText } = render(
      <SolicitudRecibidaCard solicitud={solicitud} {...propsBase} />,
    );
    const botonDetalle = getByLabelText('Ver detalles de la reserva de Ana');

    expect(botonDetalle.props.accessibilityState).toEqual({ expanded: false });
    expect(queryByText('Ana Pérez')).toBeNull();
    expect(queryByText('Acompañantes declarados')).toBeNull();
    expect(queryByText('Compartir comprobante PDF')).toBeNull();

    fireEvent.press(botonDetalle);

    expect(getByLabelText('Ocultar detalles de la reserva de Ana').props.accessibilityState)
      .toEqual({ expanded: true });
    expect(getByText('Ana Pérez')).toBeTruthy();
    expect(getByText('Luis Gómez')).toBeTruthy();
    expect(getByText(/Transportadora/)).toBeTruthy();
    expect(getByText(/Coordinación de sillita confirmada/)).toBeTruthy();
    expect(getByLabelText('Compartir detalle de la solicitud como PDF')).toBeTruthy();

    fireEvent.press(getByLabelText('Ocultar detalles de la reserva de Ana'));
    expect(queryByText('Ana Pérez')).toBeNull();
    expect(queryByText('Compartir comprobante PDF')).toBeNull();
  });

  it('muestra el motivo y su detalle personalizado al desplegar la solicitud', () => {
    const solicitud = {
      ...solicitudBase,
      motivo_viaje: 'otro' as const,
      detalle_motivo_viaje: 'Trámite personal',
    };
    const { getByLabelText, getByText } = render(
      <SolicitudRecibidaCard solicitud={solicitud} {...propsBase} />,
    );

    fireEvent.press(getByLabelText('Ver detalles de la reserva de Ana'));

    expect(getByText('Motivo del viaje')).toBeTruthy();
    expect(getByText('Otro: Trámite personal')).toBeTruthy();
  });

  it('presenta los asientos numerados y los medios de pago por pasajero', () => {
    const solicitud = {
      ...solicitudBase,
      asientos_ids: ['rear_right', 'front_right'],
      metodo_pago: 'efectivo',
      pasajeros: [
        { nombre: 'Ana', apellido: 'Pérez', metodo_pago: 'mercadopago' as const },
        { nombre: 'Luis', apellido: 'Gómez', metodo_pago: null },
      ],
    };
    const layout = [
      { id: 'driver', etiqueta: 'Conductor', rol: 'conductor' as const, x: 20, y: 40, width: 20, height: 20 },
      { id: 'front_right', etiqueta: 'Acompañante', rol: 'pasajero' as const, x: 70, y: 40, width: 20, height: 20 },
      { id: 'rear_left', etiqueta: 'Trasero izquierdo', rol: 'pasajero' as const, x: 20, y: 80, width: 20, height: 20 },
      { id: 'rear_right', etiqueta: 'Trasero derecho', rol: 'pasajero' as const, x: 70, y: 80, width: 20, height: 20 },
    ];
    const { getByLabelText, getByText } = render(
      <SolicitudRecibidaCard
        solicitud={solicitud}
        layoutAsientos={layout}
        {...propsBase}
      />,
    );

    fireEvent.press(getByLabelText('Ver detalles de la reserva de Ana'));

    expect(getByText('Asientos reservados')).toBeTruthy();
    expect(getByText('1')).toBeTruthy();
    expect(getByText('3')).toBeTruthy();
    expect(getByText('Medios de pago')).toBeTruthy();
    expect(getByText('Mercado Pago')).toBeTruthy();
    expect(getByText('Efectivo')).toBeTruthy();
  });

  it('muestra un texto alternativo cuando el recorrido no está disponible', () => {
    const { getByText } = render(
      <SolicitudRecibidaCard
        solicitud={{ ...solicitudBase, viajeResumen: '' }}
        {...propsBase}
      />,
    );

    expect(getByText('Origen no disponible')).toBeTruthy();
  });

  it('no muestra una fecha de salida cuando el dato no es válido', () => {
    const { queryByText } = render(
      <SolicitudRecibidaCard
        solicitud={{ ...solicitudBase, fecha_salida: 'fecha-invalida' }}
        {...propsBase}
      />,
    );

    expect(queryByText(/^Salida /)).toBeNull();
  });
});
