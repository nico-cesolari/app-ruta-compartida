// Archivo: mobile/src/modules/paquetes/data/PackageRepositoryHttp.ts
// ¿Para qué sirve? Implementa el repositorio de paquetes sobre la API autenticada.
// ¿Qué hace? Traduce solicitudes y respuestas HTTP a los contratos de dominio del módulo.

import type { AuthorizedApi } from '../../../data/datasources/AuthorizedApi';
import type {
  CheckoutSenaPaquete,
  ConfiguracionPaquetes,
  EstadoSenaPaquete,
  NuevoPaquete,
  PackageRequest,
  PaginaPaquetes,
  EstadoPaquete,
  TamanoPaquete,
} from '../domain/PackageRequest';
import type { PackageRepository } from '../domain/PackageRepository';

interface PaginaPaquetesDto {
  paquetes?: (PaqueteDto | null | undefined)[] | null;
  siguiente_cursor?: string | null;
}

interface PaqueteDto {
  id: string;
  viaje_id: string;
  viaje_resumen: string;
  descripcion: string;
  tamano: TamanoPaquete;
  peso_kg: number;
  destinatario: string;
  telefono_dest: string;
  estado: EstadoPaquete;
  es_demo?: boolean | number;
  creado: number;
  sena_seguridad: number;
  moneda_codigo?: string;
  moneda_simbolo?: string;
  moneda_decimales?: number;
  estado_pago_sena: 'pendiente' | 'pagada' | 'pendiente_verificacion';
  metodo_pago_sena: 'mercadopago' | 'transferencia' | 'efectivo';
}

interface CheckoutSenaDto {
  preference_id: string;
  init_point: string;
  sandbox_init_point?: string | null;
  sena_seguridad: number;
  moneda: string;
  moneda_codigo?: string;
  moneda_simbolo?: string;
  moneda_decimales?: number;
}

interface EstadoSenaDto {
  paquete_id: string;
  estado: string;
  estado_pago_sena: 'pendiente' | 'pagada' | 'pendiente_verificacion';
  sena_seguridad: number;
  moneda_codigo?: string;
  moneda_simbolo?: string;
  moneda_decimales?: number;
  metodo_pago_sena: string;
  sena_pagada_en?: string | null;
}

interface ConfiguracionPaquetesDto {
  sena_seguridad: number;
  moneda: string;
  moneda_codigo?: string;
  moneda_simbolo?: string;
  moneda_decimales?: number;
  requiere_pago_previo: boolean;
  peso_maximo_kg: number;
}

function mapearPaquete(dto: PaqueteDto): PackageRequest {
  return {
    id: dto.id,
    viajeId: dto.viaje_id,
    viajeResumen: dto.viaje_resumen,
    descripcion: dto.descripcion,
    tamano: dto.tamano,
    pesoKg: dto.peso_kg,
    destinatario: dto.destinatario,
    telefonoDestinatario: dto.telefono_dest,
    estado: dto.estado,
    esDemo: dto.es_demo,
    creado: dto.creado,
    senaSeguridad: dto.sena_seguridad,
    monedaCodigo: dto.moneda_codigo ?? 'ARS',
    monedaSimbolo: dto.moneda_simbolo,
    monedaDecimales: dto.moneda_decimales,
    estadoPagoSena: dto.estado_pago_sena,
    metodoPagoSena: dto.metodo_pago_sena,
  };
}

function mapearPaquetes(dtos: readonly (PaqueteDto | null | undefined)[] | null | undefined): PackageRequest[] {
  if (!Array.isArray(dtos)) return [];
  return dtos
    .filter((dto): dto is PaqueteDto => Boolean(
      dto
      && typeof dto === 'object'
      && typeof dto.id === 'string'
      && typeof dto.estado === 'string',
    ))
    .map(mapearPaquete);
}

/** Adapta las rutas y respuestas HTTP de paquetes a los contratos del dominio. */
export class PackageRepositoryHttp implements PackageRepository {
  constructor(private readonly api: AuthorizedApi) {}

  private async listarPagina(
    ruta: string, cursor?: string | null, limite = 30,
  ): Promise<PaginaPaquetes> {
    const parametros = new URLSearchParams();
    const cantidad = Number.isFinite(limite) ? Math.max(1, Math.min(100, Math.floor(limite))) : 30;
    parametros.set('limite', String(cantidad));
    if (cursor) parametros.set('cursor', cursor);
    const dto = await this.api.get<PaginaPaquetesDto>(`${ruta}?${parametros.toString()}`);
    return {
      paquetes: mapearPaquetes(dto?.paquetes),
      siguienteCursor: typeof dto?.siguiente_cursor === 'string' && dto.siguiente_cursor.length > 0
        ? dto.siguiente_cursor
        : null,
    };
  }

  /** Envía una solicitud de paquete y adapta el registro creado por el backend. */
  async solicitar(nuevo: NuevoPaquete): Promise<PackageRequest> {
    const dto = await this.api.post<PaqueteDto>('/paquetes', {
      viaje_id: nuevo.viajeId,
      viaje_resumen: nuevo.viajeResumen,
      descripcion: nuevo.descripcion.trim(),
      tamano: nuevo.tamano,
      peso_kg: nuevo.pesoKg,
      destinatario: nuevo.destinatario.trim(),
      telefono_dest: nuevo.telefonoDestinatario.trim(),
      metodo_pago_sena: nuevo.metodoPagoSena,
    });
    return mapearPaquete(dto);
  }

  /** Recupera los paquetes solicitados por la cuenta autenticada. */
  async obtenerMios(): Promise<PackageRequest[]> {
    const dtos = await this.api.get<PaqueteDto[]>('/paquetes');
    return mapearPaquetes(dtos);
  }

  /** Recupera una página de envíos propios sin descargar el historial completo. */
  obtenerMiosPagina(cursor?: string | null, limite = 30): Promise<PaginaPaquetes> {
    return this.listarPagina('/paquetes/pagina', cursor, limite);
  }

  /** Recupera una página de envíos recibidos por los viajes del conductor. */
  obtenerRecibidosPagina(cursor?: string | null, limite = 30): Promise<PaginaPaquetes> {
    return this.listarPagina('/paquetes/recibidos/pagina', cursor, limite);
  }

  /** Cancela un envío sin volver a descargar todo el historial del remitente. */
  async cancelarIndividual(id: string): Promise<PackageRequest> {
    const dto = await this.api.post<PaqueteDto>(
      `/paquetes/${encodeURIComponent(id)}/cancelar-individual`,
    );
    return mapearPaquete(dto);
  }

  /** Solicita cancelar un paquete y devuelve la lista actualizada. */
  async cancelar(id: string): Promise<PackageRequest[]> {
    const dtos = await this.api.post<PaqueteDto[]>(`/paquetes/${encodeURIComponent(id)}/cancelar`);
    return mapearPaquetes(dtos);
  }

  /** Recupera los paquetes asociados a los viajes del conductor. */
  async obtenerRecibidos(): Promise<PackageRequest[]> {
    const dtos = await this.api.get<PaqueteDto[]>('/paquetes/recibidos');
    return mapearPaquetes(dtos);
  }

  /** Actualiza un envío del conductor y devuelve solo el registro modificado. */
  async actualizarEstadoRecibidoIndividual(
    id: string, estado: 'aceptado' | 'entregado',
  ): Promise<PackageRequest> {
    const dto = await this.api.post<PaqueteDto>(
      `/paquetes/${encodeURIComponent(id)}/estado-individual`,
      { estado },
    );
    return mapearPaquete(dto);
  }

  /** Envía al backend la transición solicitada para un paquete recibido. */
  async actualizarEstadoRecibido(id: string, estado: 'aceptado' | 'entregado'): Promise<PackageRequest[]> {
    const dtos = await this.api.post<PaqueteDto[]>(
      `/paquetes/${encodeURIComponent(id)}/estado`,
      { estado },
    );
    return mapearPaquetes(dtos);
  }

  /** Inicia el checkout de la seña y adapta el enlace de pago devuelto. */
  async iniciarPagoSena(id: string): Promise<CheckoutSenaPaquete> {
    const dto = await this.api.post<CheckoutSenaDto>(
      `/paquetes/${encodeURIComponent(id)}/checkout`,
      {},
    );
    return {
      preferenceId: dto.preference_id,
      initPoint: dto.init_point,
      sandboxInitPoint: dto.sandbox_init_point,
      senaSeguridad: dto.sena_seguridad,
      moneda: dto.moneda_codigo ?? dto.moneda,
      monedaCodigo: dto.moneda_codigo ?? dto.moneda,
      monedaSimbolo: dto.moneda_simbolo,
      monedaDecimales: dto.moneda_decimales,
    };
  }

  /** Consulta el estado de la seña confirmado por el backend. */
  async consultarEstadoSena(id: string): Promise<EstadoSenaPaquete> {
    const dto = await this.api.get<EstadoSenaDto>(
      `/paquetes/${encodeURIComponent(id)}/estado-sena`,
    );
    return {
      paqueteId: dto.paquete_id,
      estado: dto.estado,
      estadoPagoSena: dto.estado_pago_sena,
      senaSeguridad: dto.sena_seguridad,
      monedaCodigo: dto.moneda_codigo ?? 'ARS',
      monedaSimbolo: dto.moneda_simbolo,
      monedaDecimales: dto.moneda_decimales,
      metodoPagoSena: dto.metodo_pago_sena,
      senaPagadaEn: dto.sena_pagada_en,
    };
  }

  /** Obtiene la seña, moneda, requisito de pago y peso máximo vigentes. */
  async obtenerConfiguracion(): Promise<ConfiguracionPaquetes> {
    const dto = await this.api.get<ConfiguracionPaquetesDto>('/paquetes/configuracion');
    return {
      senaSeguridad: dto.sena_seguridad,
      moneda: dto.moneda_codigo ?? dto.moneda,
      monedaCodigo: dto.moneda_codigo ?? dto.moneda,
      monedaSimbolo: dto.moneda_simbolo,
      monedaDecimales: dto.moneda_decimales,
      requierePagoPrevio: dto.requiere_pago_previo,
      pesoMaximoKg: dto.peso_maximo_kg,
    };
  }
}
