// Archivo: mobile/src/presentation/hooks/useAccionesAltaConductor.ts
/**
 * Fachada de acciones: activa roles y coordina validación/confirmación del alta.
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
}

export function useAccionesAltaConductor({
  servicios,
  datos,
  formulario,
  alertar,
}: Props) {
  const cambioRol = useCambioRolConductor({
    servicios,
    datos,
    alertar,
    prepararFormulario: formulario.preparar,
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
    gestionarPasajero: cambioRol.gestionarPasajero,
    validandoLicencia: validacion.validandoLicencia,
    elegirLicenciaConducir: validacion.elegirLicenciaConducir,
    continuarLicencia: validacion.continuarLicencia,
    completarAltaConductor: validacion.completarAltaConductor,
    validarLicenciaDeshabilitado: validacion.validarLicenciaDeshabilitado,
  };
}
