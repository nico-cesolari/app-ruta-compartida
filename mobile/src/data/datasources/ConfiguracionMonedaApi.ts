// Archivo: mobile/src/data/datasources/ConfiguracionMonedaApi.ts
import type { HttpClient } from '../../core/http/HttpClient';

/** Metadatos públicos de la moneda habilitada para nuevas operaciones. */
export interface ConfiguracionMonedaDto {
  codigo: string;
  nombre: string;
  simbolo: string;
  decimales: number;
}

/** Consulta configuración monetaria sin requerir sesión de usuario. */
export class ConfiguracionMonedaApi {
  constructor(private readonly http: HttpClient) {}

  obtener(): Promise<ConfiguracionMonedaDto> {
    return this.http.get<ConfiguracionMonedaDto>('/configuracion/moneda');
  }
}
