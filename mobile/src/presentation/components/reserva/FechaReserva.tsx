// Archivo: mobile/src/presentation/components/reserva/FechaReserva.tsx
/**
 * Responsabilidad: centraliza formato de fechas y cuenta regresiva de reservas.
 * No conoce pantallas ni datos de transporte.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { reservationColors as c } from '../../../core/theme/theme';

const ZONA_HORARIA_SALIDA = 'America/Argentina/Cordoba';

function partesFechaArgentina(fecha: Date) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONA_HORARIA_SALIDA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);
  const obtener = (tipo: string) => Number(partes.find(parte => parte.type === tipo)?.value ?? 0);
  return { anio: obtener('year'), mes: obtener('month'), dia: obtener('day') };
}

export function fechaValida(valor?: string | null): Date | null {
  if (!valor) return null;
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

export function etiquetaFechaRelativa(valor?: string | null): string {
  const fecha = fechaValida(valor);
  if (!fecha) return 'Fecha pendiente';
  const ahora = new Date();
  const salida = partesFechaArgentina(fecha);
  const hoy = partesFechaArgentina(ahora);
  const salidaDia = Date.UTC(salida.anio, salida.mes - 1, salida.dia);
  const hoyDia = Date.UTC(hoy.anio, hoy.mes - 1, hoy.dia);
  const dias = Math.round((salidaDia - hoyDia) / 86400000);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  return fecha.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    timeZone: ZONA_HORARIA_SALIDA,
  }).replace(/[.,]/g, '');
}

export function horaDeSalida(valor?: string | null): string {
  const fecha = fechaValida(valor);
  return fecha
    ? fecha.toLocaleTimeString('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: ZONA_HORARIA_SALIDA,
    })
    : 'Hora a confirmar';
}

export function fechaDeSalidaLegible(valor?: string | null): string {
  const fecha = fechaValida(valor);
  return fecha
    ? fecha.toLocaleDateString('es-AR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: ZONA_HORARIA_SALIDA,
    })
    : 'Fecha pendiente';
}

export function CountdownLabel({ fechaSalida, ahora: ahoraExterno, compacto = false }: { fechaSalida?: string | null; ahora?: number; compacto?: boolean }) {
  const [ahoraLocal, setAhoraLocal] = useState(Date.now());
  useEffect(() => {
    if (ahoraExterno !== undefined) return;
    const intervalo = setInterval(() => setAhoraLocal(Date.now()), 1000);
    return () => clearInterval(intervalo);
  }, [ahoraExterno]);
  const salida = fechaValida(fechaSalida);
  if (!salida) return <Text numberOfLines={compacto ? 1 : undefined} style={[styles.cuentaAtras, compacto && styles.cuentaAtrasCompacta]}>Horario de salida sin confirmar</Text>;
  const segundos = Math.max(0, Math.floor((salida.getTime() - (ahoraExterno ?? ahoraLocal)) / 1000));
  if (segundos === 0) {
    return <Text numberOfLines={compacto ? 1 : undefined} style={[styles.cuentaAtras, compacto && styles.cuentaAtrasCompacta]}>El horario de salida ya llegó</Text>;
  }
  const dias = Math.floor(segundos / 86400);
  const horas = Math.floor((segundos % 86400) / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  const resto = segundos % 60;
  // En tarjetas de listado, los segundos cambian demasiado y no ayudan a decidir.
  // Conservamos la precisión completa solo para las vistas de detalle.
  const cuenta = compacto
    ? segundos < 60
      ? 'menos de 1 min'
      : `${dias > 0 ? `${dias} d ` : ''}${horas > 0 || dias > 0 ? `${String(horas).padStart(2, '0')} h ` : ''}${String(minutos).padStart(2, '0')} min`
    : `${dias > 0 ? `${dias} d ` : ''}${String(horas).padStart(2, '0')} h ${String(minutos).padStart(2, '0')} min ${String(resto).padStart(2, '0')} s`;
  return <Text numberOfLines={compacto ? 1 : undefined} style={[styles.cuentaAtras, compacto && styles.cuentaAtrasCompacta]}>Sale en <Text style={styles.cuentaAtrasValor}>{cuenta}</Text></Text>;
}

const styles = StyleSheet.create({
  cuentaAtras: { color: c.amberText, fontSize: 12, lineHeight: 16, marginTop: 7, fontWeight: '600' },
  cuentaAtrasCompacta: { fontSize: 12, lineHeight:  16, marginTop: 4 },
  cuentaAtrasValor: { color: c.ink, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
