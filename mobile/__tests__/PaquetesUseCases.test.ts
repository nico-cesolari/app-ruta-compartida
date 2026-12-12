// Archivo: mobile/__tests__/PaquetesUseCases.test.ts
import {
  CancelPackageUseCase,
  ConsultarEstadoSenaPaqueteUseCase,
  GetMyPackagesUseCase,
  IniciarPagoSenaPaqueteUseCase,
  ManageReceivedPackagesUseCase,
  ObtenerConfiguracionPaquetesUseCase,
  RequestPackageUseCase,
} from '../src/modules/paquetes';
import type { PackageRequest, NuevoPaquete, PackageRepository } from '../src/modules/paquetes';

const paquete: PackageRequest = {
  id: 'paquete-1',
  viajeId: 'viaje-1',
  viajeResumen: 'Villa María → Córdoba',
  descripcion: 'Caja',
  tamano: 'chico',
  pesoKg: 1,
  destinatario: 'Ana',
  telefonoDestinatario: '3510000000',
  estado: 'pendiente',
  creado: 1,
  senaSeguridad: 1000,
  estadoPagoSena: 'pagada',
  metodoPagoSena: 'mercadopago',
};

function crearRepo(): jest.Mocked<PackageRepository> {
  return {
    solicitar: jest.fn().mockResolvedValue(paquete),
    obtenerMios: jest.fn().mockResolvedValue([paquete]),
    cancelar: jest.fn().mockResolvedValue([]),
    obtenerRecibidos: jest.fn().mockResolvedValue([paquete]),
    actualizarEstadoRecibido: jest.fn().mockResolvedValue([]),
    iniciarPagoSena: jest.fn().mockResolvedValue({ preferenceId: 'pref-1', initPoint: 'https://pago.test', senaSeguridad: 1000, moneda: 'ARS' }),
    consultarEstadoSena: jest.fn().mockResolvedValue({ paqueteId: 'paquete-1', estado: 'pendiente', estadoPagoSena: 'pagada', senaSeguridad: 1000, metodoPagoSena: 'mercadopago' }),
    obtenerConfiguracion: jest.fn().mockResolvedValue({ senaSeguridad: 1000, moneda: 'ARS', requierePagoPrevio: true }),
  };
}

describe('módulo Paquetes', () => {
  it('solicita un paquete a través del puerto de dominio', async () => {
    const repo = crearRepo();
    const nuevo: NuevoPaquete = {
      viajeId: 'viaje-1', viajeResumen: 'Villa María → Córdoba',
      descripcion: 'Caja', tamano: 'chico', pesoKg: 1,
      destinatario: 'Ana', telefonoDestinatario: '3510000000',
      metodoPagoSena: 'mercadopago',
    };
    await expect(new RequestPackageUseCase(repo).ejecutar(nuevo)).resolves.toEqual(paquete);
    expect(repo.solicitar).toHaveBeenCalledWith(nuevo);
  });

  it('recupera y cancela solicitudes mediante el repositorio', async () => {
    const repo = crearRepo();
    await expect(new GetMyPackagesUseCase(repo).ejecutar()).resolves.toEqual([paquete]);
    await expect(new CancelPackageUseCase(repo).ejecutar(' paquete-1 ')).resolves.toEqual([]);
    expect(() => new CancelPackageUseCase(repo).ejecutar(' ')).toThrow('La solicitud de envío no es válida.');
    expect(repo.cancelar).toHaveBeenCalledWith('paquete-1');
  });

  it('administra los paquetes recibidos del conductor', async () => {
    const repo = crearRepo();
    const caso = new ManageReceivedPackagesUseCase(repo);
    await expect(caso.obtenerRecibidos()).resolves.toEqual([paquete]);
    await expect(caso.actualizarEstado(' paquete-1 ', 'entregado')).resolves.toEqual([]);
    expect(repo.actualizarEstadoRecibido).toHaveBeenCalledWith('paquete-1', 'entregado');
  });
  it('inicia el checkout de seña con un identificador válido', async () => {
    const repo = crearRepo();
    await expect(new IniciarPagoSenaPaqueteUseCase(repo).ejecutar(' paquete-1 ')).resolves.toMatchObject({
      preferenceId: 'pref-1',
      initPoint: 'https://pago.test',
    });
    expect(repo.iniciarPagoSena).toHaveBeenCalledWith('paquete-1');
    expect(() => new IniciarPagoSenaPaqueteUseCase(repo).ejecutar(' ')).toThrow();
  });

  it('consulta el estado real de la seña y recupera la configuración del módulo', async () => {
    const repo = crearRepo();
    await expect(new ConsultarEstadoSenaPaqueteUseCase(repo).ejecutar('paquete-1')).resolves.toMatchObject({
      estadoPagoSena: 'pagada',
    });
    await expect(new ObtenerConfiguracionPaquetesUseCase(repo).ejecutar()).resolves.toEqual({
      senaSeguridad: 1000,
      moneda: 'ARS',
      requierePagoPrevio: true,
    });
  });

});
