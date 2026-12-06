// Archivo: mobile/src/modules/paquetes/application/__tests__/DelegacionPaquetes.test.ts
// ¿Para qué sirve? Verifica que las acciones de paquetes deleguen sus reglas al backend.
// ¿Qué hace? Comprueba que cancelación, gestión de estados y checkout envíen los datos sin validaciones de negocio duplicadas.

import { CancelPackageUseCase } from '../CancelarPaquete';
import { ManageReceivedPackagesUseCase } from '../GestionarPaquetesRecibidos';
import { IniciarPagoSenaPaqueteUseCase } from '../IniciarPagoSenaPaquete';
import type { PackageRepository } from '../../domain/PackageRepository';

describe('delegación de operaciones de paquetes', () => {
  it('delega la cancelación sin normalizar el identificador en el cliente', async () => {
    const cancelar = jest.fn().mockResolvedValue([]);
    const caso = new CancelPackageUseCase({ cancelar } as unknown as PackageRepository);
    const id = ' paquete-1 ';

    await caso.ejecutar(id);

    expect(cancelar).toHaveBeenCalledWith(id);
  });

  it('delega las transiciones de estado al backend', async () => {
    const obtenerRecibidos = jest.fn().mockResolvedValue([]);
    const actualizarEstadoRecibido = jest.fn().mockResolvedValue([]);
    const caso = new ManageReceivedPackagesUseCase({
      obtenerRecibidos,
      actualizarEstadoRecibido,
    } as unknown as PackageRepository);
    const id = 'paquete-1';
    const estado = 'entregado';

    await expect(caso.obtenerRecibidos()).resolves.toEqual([]);
    await caso.actualizarEstado(id, estado);

    expect(obtenerRecibidos).toHaveBeenCalledTimes(1);
    expect(actualizarEstadoRecibido).toHaveBeenCalledWith(id, estado);
  });

  it('delega el inicio del checkout sin validar el identificador localmente', async () => {
    const iniciarPagoSena = jest.fn().mockResolvedValue({ initPoint: 'https://pago.example' });
    const caso = new IniciarPagoSenaPaqueteUseCase({
      iniciarPagoSena,
    } as unknown as PackageRepository);
    const id = '';

    await caso.ejecutar(id);

    expect(iniciarPagoSena).toHaveBeenCalledWith(id);
  });
});
