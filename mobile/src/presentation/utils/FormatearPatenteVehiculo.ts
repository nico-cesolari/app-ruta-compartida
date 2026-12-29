// Archivo: mobile/src/presentation/utils/FormatearPatenteVehiculo.ts

/** Agrupa visualmente las patentes argentinas sin alterar el valor persistido. */
export function formatearPatenteVehiculo(patente: string): string {
  const normalizada = patente.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(normalizada)) {
    return `${normalizada.slice(0, 2)} ${normalizada.slice(2, 5)} ${normalizada.slice(5)}`;
  }
  if (/^[A-Z]{3}\d{3}$/.test(normalizada)) {
    return `${normalizada.slice(0, 3)} ${normalizada.slice(3)}`;
  }
  return patente;
}
