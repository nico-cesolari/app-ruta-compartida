// Archivo: mobile/__tests__/SkeletonContenido.component.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import {
  SkeletonActividades,
  SkeletonAlertasDemanda,
  SkeletonDocumentos,
  SkeletonEventos,
  SkeletonPreferencias,
  SkeletonSeguimientoViaje,
  SkeletonSolicitudesRecibidas,
  SkeletonVehiculos,
  SkeletonConversacionesChat,
  SkeletonMensajesChat,
  SkeletonMetodosPago,
  SkeletonNotificaciones,
  SkeletonPaquetes,
  SkeletonPerfilPublico,
  SkeletonRol,
  SkeletonViajesConductor,
  SkeletonViajesSeleccion,
} from '../src/presentation/components/SkeletonContenido';

describe('SkeletonContenido', () => {
  it('representa filas de conversaciones con su contexto', () => {
    render(<SkeletonConversacionesChat />);
    expect(screen.getByLabelText('Cargando conversaciones')).toBeTruthy();
  });

  it('representa burbujas de mensajes dentro del chat', () => {
    render(<SkeletonMensajesChat />);
    expect(screen.getByLabelText('Cargando mensajes')).toBeTruthy();
  });

  it('representa la línea de tiempo del historial', () => {
    render(<SkeletonActividades />);
    expect(screen.getByLabelText('Cargando actividad')).toBeTruthy();
  });

  it('representa notificaciones con avatar y descripción', () => {
    render(<SkeletonNotificaciones />);
    expect(screen.getByLabelText('Cargando notificaciones')).toBeTruthy();
  });

  it('representa métodos de pago guardados', () => {
    render(<SkeletonMetodosPago />);
    expect(screen.getByLabelText('Cargando métodos de pago')).toBeTruthy();
  });

  it('representa las tarjetas de paquetes y su seña', () => {
    render(<SkeletonPaquetes />);
    expect(screen.getByLabelText('Cargando tus paquetes')).toBeTruthy();
  });

  it('representa el perfil público y su vehículo', () => {
    render(<SkeletonPerfilPublico />);
    expect(screen.getByLabelText('Cargando perfil público')).toBeTruthy();
  });

  it('representa el contenido compacto de viajes publicados', () => {
    render(<SkeletonViajesConductor />);
    expect(screen.getByLabelText('Cargando tus viajes publicados')).toBeTruthy();
  });

  it('representa el formulario de permisos y roles', () => {
    render(<SkeletonRol titulo="Conductor" />);
    expect(screen.getByLabelText('Cargando rol de conductor')).toBeTruthy();
  });

  it('representa precargas específicas para pantallas que antes usaban spinners', () => {
    render(<SkeletonDocumentos />);
    expect(screen.getByLabelText('Cargando tus documentos')).toBeTruthy();
    render(<SkeletonPreferencias />);
    expect(screen.getByLabelText('Cargando preferencias')).toBeTruthy();
    render(<SkeletonAlertasDemanda />);
    expect(screen.getByLabelText('Cargando recorridos más solicitados')).toBeTruthy();
    render(<SkeletonEventos />);
    expect(screen.getByLabelText('Cargando eventos')).toBeTruthy();
    render(<SkeletonVehiculos />);
    expect(screen.getByLabelText('Cargando tus vehículos')).toBeTruthy();
    render(<SkeletonSeguimientoViaje />);
    expect(screen.getByLabelText('Cargando seguimiento del viaje')).toBeTruthy();
    render(<SkeletonSolicitudesRecibidas />);
    expect(screen.getByLabelText('Cargando solicitudes recibidas')).toBeTruthy();
  });

  it('representa las filas de viajes seleccionables de soporte', () => {
    render(<SkeletonViajesSeleccion />);
    expect(screen.getByLabelText('Cargando viajes recientes')).toBeTruthy();
  });
});
