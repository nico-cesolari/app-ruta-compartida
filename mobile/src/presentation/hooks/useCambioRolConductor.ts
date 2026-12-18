// Archivo: mobile/src/presentation/hooks/useCambioRolConductor.ts
/**
 * Activa o desactiva el rol conductor según la licencia vigente.
 * La asociación de vehículos se gestiona en un módulo independiente.
 */
import { useCallback, useRef, useState } from 'react';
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
}

function mensajeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Intentá de nuevo.';
}

export function useCambioRolConductor({
  servicios,
  datos,
  alertar,
  prepararFormulario,
}: Props) {
  const [guardando, setGuardando] = useState(false);
  const accionEnCurso = useRef(false);

  /** Persiste el rol pasajero de forma independiente al rol conductor. */
  const gestionarPasajero = useCallback(async () => {
    if (guardando || accionEnCurso.current) return;
    const pasajeroActivo = datos.roles.includes('pasajero');
    const siguientes: RolViajes[] = pasajeroActivo
      ? datos.roles.filter(rol => rol !== 'pasajero')
      : [...new Set<RolViajes>([...datos.roles, 'pasajero'])];
    if (siguientes.length === 0) {
      alertar(
        'Mantené al menos un rol activo',
        'Para desactivar Pasajero, primero habilitá Conductor. Así vas a poder seguir usando Ruta Compartida.',
      );
      return;
    }

    accionEnCurso.current = true;
    setGuardando(true);
    try {
      const actualizados = await servicios.guardarRoles(siguientes);
      if (!datos.montadoRef.current) return;
      datos.setRoles(actualizados);
      alertar(
        'Rol actualizado',
        pasajeroActivo
          ? 'El acceso de pasajero fue desactivado. Podés volver a activarlo cuando quieras desde Roles habilitados.'
          : 'El acceso de pasajero está activo. Ya podés buscar viajes y reservar lugares.',
      );
    } catch (error) {
      alertar('No se pudo cambiar el rol', mensajeError(error));
    } finally {
      accionEnCurso.current = false;
      if (datos.montadoRef.current) setGuardando(false);
    }
  }, [alertar, datos, guardando, servicios]);

  const gestionar = useCallback(async () => {
    if (guardando || accionEnCurso.current) return;
    const conductorActivo = datos.roles.includes('conductor');
    if (!conductorActivo && !licenciaVigente(datos.licencia)) {
      prepararFormulario();
      return;
    }
    if (conductorActivo && !datos.roles.includes('pasajero')) {
      alertar(
        'Necesitás mantener un rol activo',
        'Activá Pasajero antes de desactivar Conductor.',
      );
      return;
    }

    accionEnCurso.current = true;
    setGuardando(true);
    const siguientes = conductorActivo
      ? datos.roles.filter(rol => rol !== 'conductor')
      : crearRolesConductor(datos.roles);
    try {
      const actualizados = await servicios.guardarRoles(siguientes);
      if (!datos.montadoRef.current) return;
      datos.setRoles(actualizados);
      alertar(
        conductorActivo ? 'Rol actualizado' : '¡Bienvenido de nuevo!',
        conductorActivo
          ? 'El acceso de conductor fue desactivado. Tu licencia y tus vehículos se conservan por separado.'
          : 'Tu licencia sigue vigente; ya tenés acceso para publicar viajes. Elegí un vehículo al publicar cada viaje.',
      );
    } catch (error) {
      alertar('No se pudo cambiar el rol', mensajeError(error));
    } finally {
      accionEnCurso.current = false;
      if (datos.montadoRef.current) setGuardando(false);
    }
  }, [alertar, datos, guardando, prepararFormulario, servicios]);

  return { guardando, gestionar, gestionarPasajero };
}
