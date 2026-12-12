// Archivo: mobile/src/presentation/hooks/useAltaConductor.ts
/**
 * Fachada del flujo de habilitación de conductor.
 * La licencia y el estado del rol son independientes de la flota de vehículos.
 */
import type { useServiciosRoles } from './useServiciosRoles';
import type { useDialogosAplicacion } from './useDialogosAplicacion';
import { useDatosRolesConductor } from './useDatosRolesConductor';
import { useFormularioAltaConductor } from './useFormularioAltaConductor';
import { useAccionesAltaConductor } from './useAccionesAltaConductor';

interface Props {
  servicios: ReturnType<typeof useServiciosRoles>;
  alertar: ReturnType<typeof useDialogosAplicacion>['alertar'];
}

export function useAltaConductor({ servicios, alertar }: Props) {
  const datos = useDatosRolesConductor({ servicios });
  const formulario = useFormularioAltaConductor();
  const acciones = useAccionesAltaConductor({
    servicios,
    datos,
    formulario,
    alertar,
  });

  return {
    ...datos,
    cambiar: acciones.gestionarPasajero,
    ...formulario,
    ...acciones,
    recargar: datos.cargarDatos,
    gestionarConductor: acciones.gestionarConductor,
    validarLicenciaDeshabilitado: acciones.validarLicenciaDeshabilitado,
  };
}
