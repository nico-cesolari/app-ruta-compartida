// Archivo: mobile/src/presentation/hooks/usePaquetes.ts
import { usePaquetes as usePaquetesModulo } from '../../modules/paquetes';
import { useServiciosPaquetes } from './useServiciosPaquetes';

/** Fachada de presentación que conecta el módulo con su adaptador de infraestructura. */
export function usePaquetes() {
  return usePaquetesModulo(useServiciosPaquetes());
}
