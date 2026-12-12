// Archivo: mobile/src/modules/pagos/data/PaymentRepositoryImpl.ts
import type { NuevoMetodoPago, PaymentMethod, TipoPago } from '../domain/PaymentMethod';
import type { PaymentRepository } from '../domain/PaymentRepository';
import type { AuthorizedApi } from '../../../data/datasources/AuthorizedApi';

interface MetodoPagoDto {
  id: string;
  tipo: TipoPago;
  titular: string;
  ultimos4: string;
  marca?: string | null;
  referencia?: string | null;
  principal: number;
}

function aMetodo(dto: MetodoPagoDto): PaymentMethod {
  return {
    id: dto.id,
    tipo: dto.tipo,
    titular: dto.titular,
    ultimos4: dto.ultimos4,
    marca: dto.marca ?? undefined,
    referencia: dto.referencia ?? undefined,
    principal: dto.principal === 1,
  };
}

export class PaymentRepositoryImpl implements PaymentRepository {
  constructor(private readonly api: AuthorizedApi) {}

  async obtenerMetodosPago(finalidad: 'pago' | 'cobro' = 'pago'): Promise<PaymentMethod[]> {
    const lista = await this.api.get<MetodoPagoDto[]>(`/me/metodos-pago?finalidad=${finalidad}`);
    return lista.map(aMetodo);
  }

  async agregarMetodoPago(nuevo: NuevoMetodoPago, finalidad: 'pago' | 'cobro' = 'pago'): Promise<PaymentMethod[]> {
    const lista = await this.api.post<MetodoPagoDto[]>('/me/metodos-pago', {
      tipo: nuevo.tipo,
      titular: nuevo.titular,
      ultimos4: nuevo.ultimos4 ?? '0000',
      marca: nuevo.marca,
      ...(nuevo.referencia ? { referencia: nuevo.referencia } : {}),
      finalidad,
    });
    return lista.map(aMetodo);
  }

  async marcarPrincipal(id: string, finalidad: 'pago' | 'cobro' = 'pago'): Promise<PaymentMethod[]> {
    const lista = await this.api.post<MetodoPagoDto[]>(
      `/me/metodos-pago/${id}/principal?finalidad=${finalidad}`,
    );
    return lista.map(aMetodo);
  }

  async eliminarMetodoPago(id: string, finalidad: 'pago' | 'cobro' = 'pago'): Promise<PaymentMethod[]> {
    const lista = await this.api.delete<MetodoPagoDto[]>(`/me/metodos-pago/${id}?finalidad=${finalidad}`);
    return lista.map(aMetodo);
  }
}
