// Archivo: mobile/src/presentation/hooks/useAccionesAltaConductor.ts
/**
 * Fachada de acciones: activa y desactiva Conductor y coordina el alta.
 */
import type { useServiciosRoles } from './useServiciosRoles';
import type { useDatosRolesConductor } from './useDatosRolesConductor';
import type { useFormularioAltaConductor } from './useFormularioAltaConductor';
import type { useDialogosAplicacion } from './useDialogosAplicacion';
import { useCambioRolConductor } from './useCambioRolConductor';
import { useValidacionAltaConductor } from './useValidacionAltaConductor';

interface Props {
  servicios: ReturnType<typeof useServiciosRoles>;
  datos: ReturnType<typeof useDatosRolesConductor>;
  formulario: ReturnType<typeof useFormularioAltaConductor>;
  alertar: ReturnType<typeof useDialogosAplicacion>['alertar'];
  notificarViajesAsociados?: (cantidad: number) => void;
}

export function useAccionesAltaConductor({
  servicios,
  datos,
  formulario,
  alertar,
  notificarViajesAsociados,
}: Props) {
  const cambioRol = useCambioRolConductor({
    servicios,
    datos,
    alertar,
    prepararFormulario: formulario.preparar,
    notificarViajesAsociados,
  });

  const validacion = useValidacionAltaConductor({
    servicios,
    datos,
    formulario,
    alertar,
  });

  return {
    guardando: cambioRol.guardando,
    gestionarConductor: cambioRol.gestionar,
    validandoLicencia: validacion.validandoLicencia,
    elegirLicenciaConducir: validacion.elegirLicenciaConducir,
    continuarLicencia: validacion.continuarLicencia,
    completarAltaConductor: validacion.completarAltaConductor,
    validarLicenciaDeshabilitado: validacion.validarLicenciaDeshabilitado,
  };
}