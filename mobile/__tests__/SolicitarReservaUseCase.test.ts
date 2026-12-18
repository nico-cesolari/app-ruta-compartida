// Archivo: mobile/__tests__/SolicitarReservaUseCase.test.ts
import type { ReservaRepository, SolicitudReservaDatos } from '../src/modules/reservas';
import { SolicitarReservaUseCase } from '../src/modules/reservas';

const datos: SolicitudReservaDatos = {
  viajeId: 'viaje-1',
  cantidadAsientos: 2,
  motivoViaje: 'trabajo',
  detalleMotivoViaje: '',
  metodoPago: 'transferencia',
  asientosIds: ['A1', 'A2'],
  pasajeros: [
    { nombre: 'María', apellido: 'López', metodo_pago: 'transferencia' },
    { nombre: 'Juan', apellido: 'Pérez', metodo_pago: 'efectivo' },
  ],
  acompanantes: {
    viaja_con_mascota: false,
    cantidad_mascotas: 0,
    detalle_mascotas: '',
    viaja_con_bebe: false,
    cantidad_bebes: 0,
    detalle_bebes: '',
    confirmo_condiciones_bebe: false,
  },
};

describe('SolicitarReservaUseCase', () => {
  it('delegates the validated request and returns the reduced reservation result', async () => {
    const creada = {
      id: 'solicitud-1',
      estado: 'pendiente' as const,
      cantidad_asientos: 2,
      precio_por_asiento: 4500,
      metodo_pago: 'transferencia',
    };
    const solicitar = jest.fn().mockResolvedValue(creada);
    const repo = { solicitar } as unknown as ReservaRepository;

    await expect(new SolicitarReservaUseCase(repo).ejecutar(datos)).resolves.toEqual(creada);
    expect(solicitar).toHaveBeenCalledWith(datos);
  });

  it('propagates the idempotency key to avoid duplicate reservation requests', async () => {
    const creada = {
      id: 'solicitud-2',
      estado: 'pendiente' as const,
      cantidad_asientos: 2,
    };
    const solicitar = jest.fn().mockResolvedValue(creada);
    const repo = { solicitar } as unknown as ReservaRepository;
    const clave = 'reserva-reintento-0001';

    await expect(new SolicitarReservaUseCase(repo).ejecutar(datos, clave)).resolves.toEqual(creada);
    expect(solicitar).toHaveBeenCalledWith(datos, clave);
  });

  it('rejects seat selections that do not match the passenger count', async () => {
    const solicitar = jest.fn();
    const repo = { solicitar } as unknown as ReservaRepository;

    await expect(new SolicitarReservaUseCase(repo).ejecutar({
      ...datos,
      asientosIds: ['A1'],
    })).rejects.toMatchObject({ code: 'VALIDACION' });
    expect(solicitar).not.toHaveBeenCalled();
  });

  it('rejects duplicate seat identifiers', async () => {
    const solicitar = jest.fn();
    const repo = { solicitar } as unknown as ReservaRepository;

    await expect(new SolicitarReservaUseCase(repo).ejecutar({
      ...datos,
      asientosIds: ['A1', 'A1'],
    })).rejects.toMatchObject({ code: 'VALIDACION' });
    expect(solicitar).not.toHaveBeenCalled();
  });
});
