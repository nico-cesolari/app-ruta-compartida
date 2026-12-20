// Archivo: mobile/src/presentation/hooks/useAltaConductor.ts
/**
 * Fachada del flujo de habilitación de Conductor.
 * Pasajero permanece habilitado permanentemente.
 */
import type { useServiciosRoles } from './useServiciosRoles';
import type { useDialogosAplicacion } from './useDialogosAplicacion';
import { useDatosRolesConductor } from './useDatosRolesConductor';
import { useFormularioAltaConductor } from './useFormularioAltaConductor';
import { useAccionesAltaConductor } from './useAccionesAltaConductor';

interface Props {
  servicios: ReturnType<typeof useServiciosRoles>;
  alertar: ReturnType<typeof useDialogosAplicacion>['alertar'];
  notificarViajesAsociados?: (cantidad: number) => void;
}

export function useAltaConductor({
  servicios,
  alertar,
  notificarViajesAsociados,
}: Props) {
  const datos = useDatosRolesConductor({ servicios });
  const formulario = useFormularioAltaConductor();

  const acciones = useAccionesAltaConductor({
    servicios,
    datos,
    formulario,
    alertar,
    notificarViajesAsociados,
  });

  return {
    ...datos,
    ...formulario,
    ...acciones,
    recargar: datos.cargarDatos,
    gestionarConductor: acciones.gestionarConductor,
    validarLicenciaDeshabilitado: acciones.validarLicenciaDeshabilitado,
  };
}