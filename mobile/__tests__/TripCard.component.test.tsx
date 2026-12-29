// Archivo: mobile/__tests__/TripCard.component.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { TripCard, type Ride } from '../src/modules/viajes';

jest.mock('../src/presentation/hooks/useAhora', () => ({
  useAhora: () => Date.parse('2026-10-31T12:00:00.000Z'),
}));
jest.mock('../src/presentation/context/IdiomaContext', () => ({
  useIdioma: () => ({
    t: (clave: string) => ({
      'trip.departurePassed': 'Salida pasada',
      'trip.cancelled': 'Cancelado',
      'trip.finished': 'Finalizado',
      'trip.full': 'Completo',
    }[clave] ?? clave),
  }),
}));
jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));
jest.mock('expo-image', () => ({
  Image: () => null,
}));

const viajeBase: Ride = {
  id: 'viaje-prueba',
  conductor: 'María López',
  origen: 'Villa María',
  destino: 'Córdoba',
  salida: '15:00',
  fechaSalidaISO: '2026-11-01T15:00:00.000Z',
  asientosLibres: 2,
  precio: 5000,
  aceptaPaquetes: false,
  valoracion: 4.8,
};

describe('TripCard (componente)', () => {

  it('mantiene los resultados compactos y despliega los datos completos al tocarlos', () => {
    render(<TripCard viaje={viajeBase} compacta />);

    expect(screen.getByText('Villa María → Córdoba')).toBeTruthy();
    expect(screen.queryByText('María López')).toBeNull();
    expect(screen.queryByText('★ 4,8')).toBeNull();
    expect(screen.queryByText('Por pasajero')).toBeNull();
    expect(screen.queryByText('Vehículo: Vehículo a confirmar')).toBeNull();
    expect(screen.getByTestId('trip-card-expand-toggle').props.accessibilityState?.expanded).toBe(false);

    fireEvent.press(screen.getByTestId('trip-card-expand-toggle'));

    expect(screen.getByTestId('trip-card-expand-toggle').props.accessibilityState?.expanded).toBe(true);
    expect(screen.getByText('Por pasajero')).toBeTruthy();
    expect(screen.getByText('María López')).toBeTruthy();
    expect(screen.getByText('★ 4,8')).toBeTruthy();
    expect(screen.getByText('Vehículo: Vehículo a confirmar')).toBeTruthy();
  });

  it('muestra la provincia en el resumen compacto cuando el recorrido cruza provincias', () => {
    render(
      <TripCard
        viaje={{
          ...viajeBase,
          origen: 'Villa María, Córdoba',
          destino: 'Rosario, Santa Fe',
        }}
        compacta
      />,
    );

    const ruta = screen.getByText('Villa María, Córdoba → Rosario, Santa Fe');
    expect(ruta).toBeTruthy();
    expect(ruta.props.numberOfLines).toBe(1);
  });

  it('señala una salida pasada en el resumen sin depender del color', () => {
    render(
      <TripCard
        viaje={{
          ...viajeBase,
          fechaSalidaISO: '2026-10-31T11:30:00.000Z',
        }}
        compacta
      />,
    );

    expect(screen.getByText('Salida pasada')).toBeTruthy();
    expect(screen.getByTestId('trip-card-expand-toggle').props.accessibilityLabel)
      .toContain('Salida pasada');
  });

  it('prioriza el estado finalizado sobre una fecha de salida pasada', () => {
    render(
      <TripCard
        viaje={{
          ...viajeBase,
          estado: 'finalizado',
          fechaSalidaISO: '2026-10-30T11:30:00.000Z',
        }}
        compacta
      />,
    );

    expect(screen.getByText('Finalizado')).toBeTruthy();
    expect(screen.queryByText('Salida pasada')).toBeNull();
  });

  it('señala un viaje completo aunque los datos indiquen plazas disponibles', () => {
    render(
      <TripCard
        viaje={{
          ...viajeBase,
          estado: 'completo',
          asientosLibres: 1,
        }}
        compacta
      />,
    );

    expect(screen.getByText('Completo')).toBeTruthy();
    expect(screen.getByTestId('trip-card-expand-toggle').props.accessibilityLabel)
      .toContain('Completo');
  });

  it('señala un viaje cancelado aunque conserve plazas en los datos recibidos', () => {
    render(
      <TripCard
        viaje={{
          ...viajeBase,
          estado: 'cancelado',
          asientosLibres: 2,
        }}
        compacta
      />,
    );

    expect(screen.getByText('Cancelado')).toBeTruthy();
    expect(screen.getByTestId('trip-card-expand-toggle').props.accessibilityLabel)
      .toContain('Cancelado');
  });

  it('presenta el resumen de resultados con precio, plazas, conductor verificado y mejor opción', () => {
    render(
      <TripCard
        viaje={{
          ...viajeBase,
          conductorVerificado: true,
          conductorViajes: 12,
        }}
        compacta
        esRecomendado
      />,
    );

    expect(screen.getByText('Villa María → Córdoba')).toBeTruthy();
    expect(screen.getByText('Por plaza')).toBeTruthy();
    expect(screen.getByText('2 plazas libres')).toBeTruthy();
    expect(screen.queryByText('María López')).toBeNull();
    expect(screen.queryByLabelText('Conductor verificado')).toBeNull();
    expect(screen.queryByText('Mejor opción')).toBeNull();

    fireEvent.press(screen.getByTestId('trip-card-expand-toggle'));

    expect(screen.getByText('María López')).toBeTruthy();
    expect(screen.getByText('Verificado')).toBeTruthy();
    expect(screen.getByLabelText('Conductor verificado')).toBeTruthy();
    expect(screen.getByText('Mejor equilibrio')).toBeTruthy();
  });

  it('expande la fila antes de abrir la ficha completa del viaje', () => {
    const onPress = jest.fn();
    render(<TripCard viaje={viajeBase} compacta onPress={onPress} />);

    fireEvent.press(screen.getByTestId('trip-card-expand-toggle'));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByText('Por pasajero')).toBeTruthy();

    const detalle = screen.getAllByRole('button').find(boton =>
      boton.props.accessibilityHint
      === 'Abre el detalle del viaje con la información completa del recorrido, el horario y el conductor.',
    );
    expect(detalle).toBeTruthy();
    fireEvent.press(detalle!);

    expect(onPress).toHaveBeenCalledWith(viajeBase);
  });

  it('muestra llegada estimada sin agregar una etiqueta Nuevo al conductor', () => {
    const { rerender } = render(
      <TripCard
        viaje={{ ...viajeBase, duracionMinutos: 90, conductorViajes: 0 }}
        compacta
        onPress={jest.fn()}
      />
    );
    expect(screen.queryByText('Llegada aprox.: 13:30')).toBeNull();
    fireEvent.press(screen.getByTestId('trip-card-expand-toggle'));
    expect(screen.getByText('Llegada aprox.: 13:30')).toBeTruthy();
    expect(screen.queryByText('Nuevo')).toBeNull();

    rerender(<TripCard viaje={viajeBase} compacta onPress={jest.fn()} />);
    expect(screen.queryByText('Nuevo')).toBeNull();
  });

  it('destaca el mejor equilibrio solo cuando forma parte de la recomendación', () => {
    const { rerender } = render(<TripCard viaje={viajeBase} />);
    expect(screen.queryByText('Mejor equilibrio')).toBeNull();

    rerender(<TripCard viaje={viajeBase} esRecomendado />);
    expect(screen.getByText('Mejor equilibrio')).toBeTruthy();
  });

  it('no duplica el estado de una reserva confirmada en la tarjeta del viaje', () => {
    render(
      <TripCard
        viaje={viajeBase}
        reservaAceptada
        onSeguirViaje={jest.fn()}
      />,
    );

    expect(screen.queryByText('Reserva confirmada')).toBeNull();
    expect(screen.queryByText('Confirmada')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ver viaje en el mapa' })).toBeTruthy();
  });

  it('no duplica el estado pendiente y ofrece ir a Mis reservas', () => {
    const onVerMisReservas = jest.fn();
    render(
      <TripCard
        viaje={viajeBase}
        solicitudEnviada
        onVerSolicitudEnviada={onVerMisReservas}
      />,
    );

    expect(screen.queryByText('Pendiente')).toBeNull();
    expect(screen.queryByText('Solicitud enviada · Esperando respuesta')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Ver mis reservas' }));
    expect(onVerMisReservas).toHaveBeenCalledTimes(1);
  });

  it('bloquea la reserva incluso si la salida pasó hace menos de un minuto', () => {
    // Arrange: la salida ocurrió 30 segundos antes del reloj simulado.
    const viajeConSalidaReciente = {
      ...viajeBase,
      fechaSalidaISO: '2026-10-31T11:59:30.000Z',
    };
    const solicitarReserva = jest.fn();

    render(
      <TripCard
        viaje={viajeConSalidaReciente}
        onSolicitarReserva={solicitarReserva}
      />,
    );

    // Assert: no debe quedar una ventana de reserva por el redondeo de minutos.
    const boton = screen.getByRole('button', { name: 'Este viaje ya salió y no se puede reservar' });
    expect(boton.props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByText('Salida pasada')).toBeTruthy();
  });

  it('deshabilita la reserva cuando el viaje no tiene lugares', () => {
    // Arrange
    render(
      <TripCard
        viaje={{ ...viajeBase, asientosLibres: 0 }}
        onSolicitarReserva={jest.fn()}
      />,
    );

    // Act
    const boton = screen.getByRole('button', { name: 'No hay lugares disponibles' });

    // Assert
    expect(boton.props.accessibilityState?.disabled).toBe(true);
    expect(screen.getAllByText('Sin lugares disponibles').length).toBeGreaterThan(0);
  });
  it('muestra gratis en los resultados del pasajero y en la acción de reserva', () => {
    render(
      <TripCard
        viaje={{ ...viajeBase, precio: 0 }}
        onSolicitarReserva={jest.fn()}
      />,
    );

    expect(screen.getAllByText('GRATIS').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', {
      name: 'Elegir asientos para reservar gratis',
    })).toBeTruthy();
  });

  it('presenta una publicación propia gratis sin botón de reserva', () => {
    const solicitarReserva = jest.fn();
    render(
      <TripCard
        viaje={{ ...viajeBase, precio: 0, conductorId: 'usuario-actual' }}
        usuarioId="usuario-actual"
        reservaAceptada
        onSolicitarReserva={solicitarReserva}
        onSeguirViaje={jest.fn()}
      />,
    );

    expect(screen.getByText('Este es tu viaje')).toBeTruthy();
    expect(screen.getByText('Gestioná las solicitudes desde Mis viajes')).toBeTruthy();
    expect(screen.queryByText('Reserva confirmada')).toBeNull();
    expect(screen.getByText('Precio de tu publicación')).toBeTruthy();
    expect(screen.getByText('GRATIS')).toBeTruthy();
    expect(screen.queryByText('$0')).toBeNull();
    expect(screen.queryByRole('button', {
      name: 'Este es tu viaje. No podés reservarlo como pasajero.',
    })).toBeNull();
    expect(screen.queryByText('Enviar un paquete')).toBeNull();
    expect(solicitarReserva).not.toHaveBeenCalled();
  });

  it('en modo conductor solo permite abrir el detalle y no muestra acciones de reserva o paquetes', () => {
    const solicitarReserva = jest.fn();
    const solicitarPaquete = jest.fn();
    const abrirDetalle = jest.fn();
    const viaje = { ...viajeBase, aceptaPaquetes: true };

    render(
      <TripCard
        viaje={viaje}
        soloConsulta
        onPress={abrirDetalle}
        onSolicitarReserva={solicitarReserva}
        onSolicitarPaquete={solicitarPaquete}
      />,
    );

    const boton = screen.getByRole('button', { name: 'Ver detalle del viaje. La selección de asientos no está disponible en este modo.' });
    expect(boton.props.accessibilityState?.disabled).toBe(false);
    expect(screen.queryByText('Elegir asientos')).toBeNull();
    expect(screen.queryByText('Enviar un paquete')).toBeNull();

    // La acción principal abre la ficha, sin iniciar el flujo de reserva.
    fireEvent.press(boton);
    expect(abrirDetalle).toHaveBeenCalledWith(viaje);
    expect(solicitarReserva).not.toHaveBeenCalled();
    expect(solicitarPaquete).not.toHaveBeenCalled();
  });

  it('explica el precio individual y no repite la cantidad de lugares en el horario', () => {
    render(<TripCard viaje={viajeBase} onSolicitarReserva={jest.fn()} />);
    expect(screen.getByText('Por pasajero')).toBeTruthy();
    expect(screen.getByText('Quedan 2 lugares')).toBeTruthy();
    expect(screen.queryByText(/2 lugares/)).toBeTruthy();
    expect(screen.queryByText(/· 2 lugares/)).toBeNull();
  });

  it('explica qué sucede al abrir el detalle y al entrar al perfil del conductor', () => {
    render(
      <TripCard
        viaje={{ ...viajeBase, conductorId: 'conductor-1' }}
        onPress={jest.fn()}
        onAbrirPerfilConductor={jest.fn()}
      />,
    );

    const detalle = screen.getByRole('button', { name: /Viaje de Villa María a Córdoba/ });
    expect(detalle.props.accessibilityHint).toContain('Abre el detalle del viaje');

    const accesosPerfil = screen.getAllByRole('button', { name: 'Ver perfil de María López' });
    expect(accesosPerfil.length).toBeGreaterThanOrEqual(2);
    const accesoPerfil = accesosPerfil.find(acceso => (
      acceso.props.accessibilityHint === 'Abre el perfil público del conductor.'
      && acceso.props.hitSlop === 8
    ));
    expect(accesoPerfil).toBeTruthy();
  });

  it('separa la reputación del conductor y etiqueta los datos del vehículo', () => {
    render(
      <TripCard
        viaje={{
          ...viajeBase,
          conductorVerificado: true,
          conductorViajes: 12,
          vehiculoMarcaModelo: 'Toyota Corolla',
          vehiculoColor: 'Gris',
          vehiculoAnio: 2022,
        }}
      />,
    );

    expect(screen.getByText('María López')).toBeTruthy();
    expect(screen.queryByText('Verificado')).toBeNull();
    expect(screen.getByLabelText('Conductor verificado')).toBeTruthy();
    expect(screen.getByText('★ 4,8')).toBeTruthy();
    expect(screen.getByLabelText('Calificación del conductor: 4,8 de 5')).toBeTruthy();
    expect(screen.getByText('12 viajes')).toBeTruthy();
    expect(screen.getByText('Vehículo: Toyota Corolla · Gris · 2022')).toBeTruthy();
  });

  it('prioriza el estado del viaje cuando está cancelado y sin lugares', () => {
    const solicitarReserva = jest.fn();

    render(
      <TripCard
        viaje={{ ...viajeBase, estado: 'cancelado', asientosLibres: 0 }}
        onSolicitarReserva={solicitarReserva}
      />,
    );

    const accion = screen.getByRole('button', { name: 'Viaje no disponible' });
    expect(accion.props.accessibilityState?.disabled).toBe(true);
    expect(accion.props.accessibilityHint).toBe('Este viaje ya no admite reservas.');
    fireEvent.press(accion);
    expect(solicitarReserva).not.toHaveBeenCalled();
  });


  it('representa visualmente la proporción de asientos libres cuando conoce la capacidad', () => {
    render(<TripCard viaje={{ ...viajeBase, asientosTotales: 4 }} />);

    expect(screen.getByTestId('trip-seat-availability')).toBeTruthy();
    expect(screen.getByTestId('trip-seat-availability-fill')).toBeTruthy();
  });

  it('no muestra una barra de disponibilidad si la capacidad total no está informada', () => {
    render(<TripCard viaje={viajeBase} />);

    expect(screen.queryByTestId('trip-seat-availability')).toBeNull();
  });

});
