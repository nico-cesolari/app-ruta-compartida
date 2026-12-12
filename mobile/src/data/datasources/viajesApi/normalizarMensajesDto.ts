// Archivo: mobile/src/data/datasources/viajesApi/normalizarMensajesDto.ts
import { AppConfig } from '../../../core/config/AppConfig';
import type { MensajeDto, MensajeDtoWire } from './dto';

function resolverUrlAdjunto(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  const base = AppConfig.apiBaseUrl.replace(/\/+$/, '');
  return `${base}/${url.replace(/^\/+/, '')}`;
}

function normalizarMensajeDto(mensaje: MensajeDtoWire): MensajeDto {
  const tipo = mensaje.tipo ?? 'text';
  if (tipo === 'location' && !mensaje.location) return { ...mensaje, tipo: 'text' } as MensajeDto;
  if (tipo === 'live_location' && !mensaje.liveLocation) return { ...mensaje, tipo: 'text' } as MensajeDto;
  const adjuntos = mensaje.adjuntos?.map(adjunto => ({
    ...adjunto,
    url: resolverUrlAdjunto(adjunto.url),
    thumbnailUrl: adjunto.thumbnailUrl ? resolverUrlAdjunto(adjunto.thumbnailUrl) : undefined,
  }));
  return { ...mensaje, tipo, adjuntos } as MensajeDto;
}

export function normalizarMensajesDto(mensajes: MensajeDtoWire[]): MensajeDto[] {
  return mensajes.map(normalizarMensajeDto);
}

export function normalizarMensajeDtoPublico(mensaje: MensajeDtoWire): MensajeDto {
  return normalizarMensajeDto(mensaje);
}
