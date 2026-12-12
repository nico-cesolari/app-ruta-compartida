// Archivo: mobile/__tests__/TarjetasDatosIncompletos.test.tsx
import React from 'react';
import { render } from '@testing-library/react-native';
import { PaqueteCard } from '../src/modules/paquetes/presentation/components/PaqueteCard';
import { SolicitudRecibidaCard, type SolicitudRecibidaConResumen } from '../src/modules/reservas/presentation/components/SolicitudRecibidaCard';
import type { EstadoPaquete, PackageRequest } from '../src/modules/paquetes';
import type { SolicitudDto } from '../src/modules/reservas';
import { ReservaSolicitadaCard } from '../src/presentation/components/reserva/ReservaSolicitadaCard';

describe('tarjetas ante respuestas incompletas', () => {
  it('no renderiza una tarjeta de paquete nula', () => {
    const resultado = render(
      <PaqueteCard paquete={null as unknown as PackageRequest} onCancelar={jest.fn()} />,
    );

    expect(resultado.toJSON()).toBeNull();
  });

  it('no renderiza una tarjeta de reserva nula', () => {
    const resultado = render(
      <ReservaSolicitadaCard solicitud={null as unknown as SolicitudDto} />,
    );

    expect(resultado.toJSON()).toBeNull();
  });

  it('no renderiza una tarjeta de solicitud recibida nula', () => {
    const resultado = render(
      <SolicitudRecibidaCard
        solicitud={null as unknown as SolicitudRecibidaConResumen}
        seleccionada={false}
        onCompartirPdf={jest.fn()}
        onCambiarSeleccion={jest.fn()}
        puntoEdicion=""
        onCambiarPuntoEncuentro={jest.fn()}
        puntoGuardando={false}
        onGuardarPuntoEncuentro={jest.fn()}
      />,
    );

    expect(resultado.toJSON()).toBeNull();
  });

  it('muestra un estado neutro cuando el backend devuelve un estado de paquete desconocido', () => {
    const paquete = {
      id: 'paquete-1',
      viajeId: 'viaje-1',
      viajeResumen: 'Córdoba → Rosario',
      descripcion: 'Documentación',
      tamano: 'chico',
      pesoKg: 1,
      destinatario: 'Ana',
      telefonoDestinatario: '3510000000',
      estado: 'estado-nuevo' as EstadoPaquete,
      creado: 1794000000,
      senaSeguridad: 1500,
      estadoPagoSena: 'pendiente',
      metodoPagoSena: 'mercadopago',
    } satisfies PackageRequest;
    const resultado = render(
      <PaqueteCard paquete={paquete} onCancelar={jest.fn()} />,
    );

    expect(resultado.getByText('Estado desconocido')).toBeTruthy();
  });
});
