// Archivo: mobile/src/presentation/hooks/useServiciosPaquetes.ts
import { useMemo } from 'react';
import { container } from '../../di/container';
import type { ServiciosPaquetes } from '../../modules/paquetes';

/** Adaptador de infraestructura para las consultas y cancelaciones de paquetes. */
export function useServiciosPaquetes() {
  return useMemo<ServiciosPaquetes>(() => ({
    obtenerMios: () => container.getMyPackages.ejecutar(),
    obtenerMiosPagina: (cursor, limite) => container.getMyPackages.ejecutarPagina(cursor, limite),
    cancelar: (id: string) => container.cancelPackage.ejecutar(id),
    cancelarIndividual: (id: string) => container.cancelPackage.ejecutarIndividual(id),
    iniciarCheckoutSena: (id: string) => container.iniciarPagoSenaPaquete.ejecutar(id),
    consultarEstadoSena: (id: string) => container.consultarEstadoSenaPaquete.ejecutar(id),
  }), []);
}
