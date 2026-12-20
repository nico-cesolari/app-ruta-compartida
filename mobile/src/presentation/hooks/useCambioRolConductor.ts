// Archivo: mobile/src/presentation/hooks/useCambioRolConductor.ts
/**
 * Activa o desactiva el rol Conductor.
 * Pasajero permanece habilitado permanentemente.
 */
import { useCallback, useRef, useState } from 'react';
import { AppError } from '../../core/errors/AppError';
import type { RolViajes } from '../../data/datasources/ViajesApi';
import type { useServiciosRoles } from './useServiciosRoles';
import type { useDatosRolesConductor } from './useDatosRolesConductor';
import { crearRolesConductor, licenciaVigente } from '../utils/ReglasAltaConductor';

type Servicios = ReturnType<typeof useServiciosRoles>;
type Datos = ReturnType<typeof useDatosRolesConductor>;
type Alertar = (titulo: string, mensaje?: string) => void;

interface Props {
  servicios: Servicios;
  datos: Datos;
  alertar: Alertar;
  prepararFormulario: () => void;
  notificarViajesAsociados?: (cantidad: number) => void;
}

function mensajeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Intentá de nuevo.';
}

function obtenerCantidadViajesAsociados(error: unknown): number | null {
  if (!(error instanceof AppError) || error.code !== 'CONFLICTO') {
    return null;
  }

  if (typeof error.detalles !== 'object' || error.detalles === null) {
    return null;
  }

  const detalles = error.detalles as {
    codigo?: unknown;
    cantidad?: unknown;
  };

  if (
    detalles.codigo !== 'viajes_asociados'
    || typeof detalles.cantidad !== 'number'
    || !Number.isSafeInteger(detalles.cantidad)
    || detalles.cantidad <= 0
  ) {
    return null;
  }

  return detalles.cantidad;
}

export function useCambioRolConductor({
  servicios,
  datos,
  alertar,
  prepararFormulario,
  notificarViajesAsociados,
}: Props) {
  const [guardando, setGuardando] = useState(false);
  const accionEnCurso = useRef(false);

  const gestionar = useCallback(async () => {
    if (guardando || accionEnCurso.current) return;

    const conductorActivo = datos.roles.includes('conductor');

    if (!conductorActivo && !licenciaVigente(datos.licencia)) {
      prepararFormulario();
      return;
    }

    accionEnCurso.current = true;
    setGuardando(true);

    // crearRolesConductor garantiza también la presencia de Pasajero.
    const siguientes: RolViajes[] = conductorActivo
      ? [
          ...new Set<RolViajes>([
            ...datos.roles.filter(rol => rol !== 'conductor'),
            'pasajero',
          ]),
        ]
      : crearRolesConductor(datos.roles);
    try {
      const actualizados = await servicios.guardarRoles(siguientes);

      if (!datos.montadoRef.current) return;

      datos.setRoles(actualizados);

      alertar(
        conductorActivo ? 'Rol actualizado' : '¡Bienvenido de nuevo!',
        conductorActivo
          ? 'Al desactivar el rol, tu información se conserva.'
          : 'Tu licencia sigue vigente; ya tenés acceso para publicar viajes. Elegí un vehículo al publicar cada viaje.',
      );
    } catch (error) {
      const cantidad = obtenerCantidadViajesAsociados(error);

      if (cantidad !== null && notificarViajesAsociados) {
        notificarViajesAsociados(cantidad);
      } else {
        alertar('No se pudo cambiar el rol', mensajeError(error));
      }
    } finally {
      accionEnCurso.current = false;

      if (datos.montadoRef.current) {
        setGuardando(false);
      }
    }
  }, [
    alertar,
    datos,
    guardando,
    notificarViajesAsociados,
    prepararFormulario,
    servicios,
  ]);

  return { guardando, gestionar };
}