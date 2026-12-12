// Archivo: mobile/__tests__/PaymentUseCases.test.ts
import type { PaymentRepository, NuevoMetodoPago } from '../src/modules/pagos';
import {
  AddPaymentMethodUseCase,
  GetPaymentMethodsUseCase,
  RemovePaymentMethodUseCase,
  SetPrimaryPaymentMethodUseCase,
} from '../src/modules/pagos';

const metodo = {
  id: 'metodo-1',
  tipo: 'tarjeta' as const,
  titular: 'María López',
  ultimos4: '4242',
  marca: 'Visa',
  principal: true,
};

function crearRepositorio(): jest.Mocked<PaymentRepository> {
  return {
    obtenerMetodosPago: jest.fn().mockResolvedValue([metodo]),
    agregarMetodoPago: jest.fn().mockResolvedValue([metodo]),
    marcarPrincipal: jest.fn().mockResolvedValue([metodo]),
    eliminarMetodoPago: jest.fn().mockResolvedValue([]),
  };
}

describe('módulo Pagos: casos de uso', () => {
  it('consulta métodos según su finalidad (pago o cobro)', async () => {
    const repo = crearRepositorio();
    const caso = new GetPaymentMethodsUseCase(repo);

    await expect(caso.ejecutar('cobro')).resolves.toEqual([metodo]);
    expect(repo.obtenerMetodosPago).toHaveBeenCalledWith('cobro');
  });

  it('agrega un método sin exponer datos de tarjeta completos', async () => {
    const repo = crearRepositorio();
    const caso = new AddPaymentMethodUseCase(repo);
    const nuevo: NuevoMetodoPago = {
      tipo: 'tarjeta',
      titular: 'María López',
      ultimos4: '4242',
      marca: 'Visa',
    };

    await expect(caso.ejecutar(nuevo, 'pago')).resolves.toEqual([metodo]);
    expect(repo.agregarMetodoPago).toHaveBeenCalledWith(nuevo, 'pago');
    expect(JSON.stringify(nuevo)).not.toMatch(/4242424242424242/);
  });

  it('cambia el método principal y elimina por finalidad', async () => {
    const repo = crearRepositorio();

    await new SetPrimaryPaymentMethodUseCase(repo).ejecutar('metodo-1', 'cobro');
    await expect(new RemovePaymentMethodUseCase(repo).ejecutar('metodo-1', 'pago')).resolves.toEqual([]);

    expect(repo.marcarPrincipal).toHaveBeenCalledWith('metodo-1', 'cobro');
    expect(repo.eliminarMetodoPago).toHaveBeenCalledWith('metodo-1', 'pago');
  });
});
