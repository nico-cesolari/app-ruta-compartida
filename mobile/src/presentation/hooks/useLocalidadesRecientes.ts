// Archivo: mobile/src/presentation/hooks/useLocalidadesRecientes.ts
import { useLocalidadesRecientes as useLocalidadesRecientesModulo } from '../../modules/localidades';
import { useServiciosLocalidadesRecientes } from './useServiciosLocalidadesRecientes';

/** Fachada de presentación que conecta el módulo con su adaptador local. */
export function useLocalidadesRecientes() {
  return useLocalidadesRecientesModulo(useServiciosLocalidadesRecientes());
}
