// Archivo: mobile/src/modules/reservas/application/__tests__/DelegacionReservas.test.ts
import { SolicitarReservaUseCase } from '../SolicitarReserva';
import { DecidirSolicitudesReservaUseCase } from '../DecidirSolicitudesReserva';
import { GuardarPasajeroReservaUseCase } from '../GuardarPasajeroReserva';
import type { ReservaRepository } from '../../domain/ReservaRepository';
import { RequestPackageUseCase } from '../../../paquetes/application/SolicitarPaquete';
import type { PackageRepository } from '../../../paquetes/domain/PackageRepository';

describe('delegación de operaciones de negocio', () => {
  it('envía la solicitud de reserva al servidor sin aplicar reglas locales', async () => {
    const solicitar = jest.fn().mockResolvedValue({ id: 'reserva-1' });
    const caso = new SolicitarReservaUseCase({ solicitar } as unknown as ReservaRepository);
    const datos = {
      viajeId: '',
      cantidadAsientos: 0,
      metodoPago: undefined,
      asientosIds: [],
      pasajeros: [],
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

    await caso.ejecutar(datos);

    expect(solicitar).toHaveBeenCalledWith(datos);
  });

  it('delega la decisión de reservas sin normalizar identificadores en el cliente', async () => {
    const decidir = jest.fn().mockResolvedValue({ resultados: [] });
    const caso = new DecidirSolicitudesReservaUseCase({ decidir } as unknown as ReservaRepository);
    const ids = [' reserva-1 ', 'reserva-1', ''];

    await caso.ejecutar(ids, 'aceptar');

    expect(decidir).toHaveBeenCalledWith(ids, 'aceptar');
  });

  it('delega la solicitud de paquete y deja que el backend valide sus reglas', async () => {
    const solicitar = jest.fn().mockResolvedValue({ id: 'paquete-1' });
    const caso = new RequestPackageUseCase({ solicitar } as unknown as PackageRepository);
    const datos = {
      viajeId: '',
      viajeResumen: '',
      descripcion: '',
      tamano: 'gigante' as never,
      pesoKg: -1,
      destinatario: '',
      telefonoDestinatario: '',
      metodoPagoSena: 'efectivo' as never,
    };

    await caso.ejecutar(datos);

    expect(solicitar).toHaveBeenCalledWith(datos);
  });
  it('delega el guardado de pasajeros sin validar reglas de identidad localmente', async () => {
    const guardarPasajero = jest.fn().mockResolvedValue({ id: 'pasajero-1' });
    const caso = new GuardarPasajeroReservaUseCase({
      guardarPasajero,
    } as unknown as ReservaRepository);
    const pasajero = {
      nombre: ' ',
      apellido: '',
      fecha_nacimiento: 'fecha-invalida',
    };

    await caso.ejecutar(pasajero);

    expect(guardarPasajero).toHaveBeenCalledWith(pasajero);
  });

});