// Archivo: mobile/src/presentation/hooks/useServiciosLocalidadesRecientes.ts
import { useMemo } from 'react';
import { container } from '../../di/container';
import type { LocalidadArgentina, ServiciosLocalidadesRecientes } from '../../modules/localidades';

/** Adaptador para consultar y registrar las localidades usadas recientemente. */
export function useServiciosLocalidadesRecientes() {
  return useMemo<ServiciosLocalidadesRecientes>(() => ({
    listar: () => container.obtenerLocalidadesRecientes.ejecutar(),
    registrar: (localidad: LocalidadArgentina) => container.registrarLocalidadReciente.ejecutar(localidad),
  }), []);
}
