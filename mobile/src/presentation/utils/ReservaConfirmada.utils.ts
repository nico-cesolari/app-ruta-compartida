// Archivo: mobile/src/presentation/utils/ReservaConfirmada.utils.ts
// ¿Para qué sirve? Prepara los datos visibles del comprobante al confirmar una solicitud.
// ¿Qué hace? Normaliza textos, duración, plazas y total a partir del viaje y la reserva.

import type { Ride } from '../../domain/entities/Ride';
import type { SolicitudCreada } from '../../modules/reservas';

export interface DatosResumenReservaConfirmada {
  fechaSalida: string;
  nombreConductor: string;
  subtituloConductor: string;
  puntoEncuentro: string;
  duracion: string;
  puntoYDuracion: string;
  cantidadFinal: number;
  total: number;
}

/** Sustituye cadenas vacías por una etiqueta consistente antes de mostrarlas. */
export function revisarRuta(valor: string): string {
  return valor.trim() || 'Sin especificar';
}

/** Convierte minutos de duración en una etiqueta breve, sin mostrar segmentos vacíos. */
function formatearDuracion(minutos?: number | null): string {
  if (typeof minutos !== 'number' || minutos <= 0) return '';
  const horas = Math.floor(minutos / 60);
  const minutosRestantes = minutos % 60;
  return [
    horas > 0 ? `${horas} h` : '',
    minutosRestantes > 0 ? `${minutosRestantes} min` : '',
  ].filter(Boolean).join(' ');
}

/** Calcula el resumen final usando los datos confirmados de la solicitud cuando existen. */
export function prepararDatosResumenReservaConfirmada(
  viaje: Ride,
  asientos: number,
  solicitud?: SolicitudCreada,
): DatosResumenReservaConfirmada {
  const nombreConductor = viaje.conductor || 'Conductor';
  const modeloAuto = [
    viaje.vehiculoMarcaModelo?.trim(),
    viaje.vehiculoColor?.trim(),
  ].filter(Boolean).join(' ');
  const subtituloConductor = [
    modeloAuto || null,
    typeof viaje.conductorViajes === 'number' ? `${viaje.conductorViajes} viajes` : null,
  ].filter(Boolean).join(' · ');
  const puntoEncuentro = solicitud?.punto_encuentro?.trim()
    || viaje.puntoEncuentro?.trim()
    || 'Punto de encuentro a coordinar';
  const duracion = formatearDuracion(viaje.duracionMinutos);
  const cantidadFinal = solicitud?.cantidad_asientos ?? asientos;

  return {
    fechaSalida: solicitud?.fecha_salida ?? viaje.fechaSalidaISO ?? '',
    nombreConductor,
    subtituloConductor,
    puntoEncuentro,
    duracion,
    puntoYDuracion: [puntoEncuentro, duracion].filter(Boolean).join(' · '),
    cantidadFinal,
    total: (solicitud?.precio_por_asiento ?? viaje.precio) * cantidadFinal,
  };
}
