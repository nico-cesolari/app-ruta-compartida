// Archivo: mobile/src/modules/viajes/application/ResolverFechaSalidaAlerta.ts
/** Calcula una salida futura para una alerta sin obligar a abrir filtros secundarios. */
import type { FranjaHorarioSalida } from '../domain/FiltrosViaje';

export type FranjaSalidaAlerta = FranjaHorarioSalida | '';

function fechaLocalComoTexto(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/**
 * Reutiliza la fecha y franja seleccionadas. Si el horario de hoy ya pasó,
 * agenda la alerta para mañana en esa misma franja. Las fechas pasadas o inválidas
 * devuelven null para que la pantalla abra el calendario principal.
 */
export function resolverFechaSalidaAlerta(
  fechaSeleccionada: string,
  franja: FranjaSalidaAlerta,
  ahora: Date = new Date(),
): Date | null {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(fechaSeleccionada)) return null;

  const hora = franja === 'manana'
    ? 9
    : franja === 'tarde'
      ? 15
      : franja === 'noche'
        ? 20
        : 12;
  const [anio, mes, dia] = fechaSeleccionada.split('-').map(Number);
  const salida = new Date(anio, mes - 1, dia, hora, 0, 0, 0);

  if (fechaLocalComoTexto(salida) !== fechaSeleccionada) return null;

  if (salida.getTime() <= ahora.getTime()) {
    if (fechaSeleccionada !== fechaLocalComoTexto(ahora)) return null;
    salida.setDate(salida.getDate() + 1);
  }

  return salida;
}
