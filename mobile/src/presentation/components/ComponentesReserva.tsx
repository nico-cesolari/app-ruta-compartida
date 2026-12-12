// Archivo: mobile/src/presentation/components/ComponentesReserva.tsx
/**
 * Punto de entrada compatible para los componentes públicos de reserva.
 * La implementación vive en módulos pequeños dentro de ./reserva.
 */
export { ReservaSolicitadaCard } from './reserva/ReservaSolicitadaCard';
export { DetalleReservaModal } from './reserva/DetalleReservaModal';
export { StatusTracker } from './reserva/StatusTracker';
export { FlyingTokenTransition } from './reserva/FlyingTokenTransition';
export type { PuntoAnimacion } from './reserva/FlyingTokenTransition';
export { CalendarTile } from './reserva/CalendarTile';
export {
  CountdownLabel,
  etiquetaFechaRelativa,
  horaDeSalida,
} from './reserva/FechaReserva';
export { DriverRow } from './reserva/DriverRow';
export { VehicleRow } from './reserva/VehicleRow';
export { PaymentRow } from './reserva/PaymentRow';
