// Archivo: mobile/src/presentation/hooks/useDatosRolesConductor.ts
/**
 * Carga el estado persistido de roles y licencia.
 * Pasajero se normaliza como rol permanente.
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type { EstadoLicenciaDto, RolViajes } from '../../data/datasources/ViajesApi';
import { useServiciosRoles } from './useServiciosRoles';

type Servicios = ReturnType<typeof useServiciosRoles>;
const ERROR_CARGA = 'No se pudieron cargar los roles o la licencia. Intentá de nuevo.';

interface Props {
  servicios: Servicios;
}

function normalizarRoles(roles: RolViajes[]): RolViajes[] {
  return [...new Set<RolViajes>([...roles, 'pasajero'])];
}

export function useDatosRolesConductor({ servicios }: Props) {
  const [rolesInternos, setRolesInternos] = useState<RolViajes[]>(['pasajero']);

  const setRoles = useCallback<Dispatch<SetStateAction<RolViajes[]>>>(
    actualizacion => {
      setRolesInternos(actuales => {
        const siguientes = typeof actualizacion === 'function'
          ? actualizacion(actuales)
          : actualizacion;

        return normalizarRoles(siguientes);
      });
    },
    [],
  );

  const [licencia, setLicencia] = useState<EstadoLicenciaDto | null>(null);
  const [cargando, setCargando] = useState(true);
  const [cargaInicialFinalizada, setCargaInicialFinalizada] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const montadoRef = useRef(false);
  const versionCargaRef = useRef(0);

  const cargarDatos = useCallback(async () => {
    const version = ++versionCargaRef.current;

    setCargando(true);
    setErrorCarga(null);

    const [resultadoRoles, resultadoLicencia] = await Promise.allSettled([
      servicios.obtenerRoles(),
      servicios.obtenerLicencia(),
    ]);

    if (!montadoRef.current || version !== versionCargaRef.current) return;

    const fallos: string[] = [];

    if (resultadoRoles.status === 'fulfilled') {
      setRoles(resultadoRoles.value);
    } else {
      fallos.push('roles');
    }

    if (resultadoLicencia.status === 'fulfilled') {
      setLicencia(resultadoLicencia.value);
    } else {
      fallos.push('licencia');
    }

    if (fallos.length) {
      setErrorCarga(ERROR_CARGA);
    }

    setCargando(false);
    setCargaInicialFinalizada(true);
  }, [servicios, setRoles]);

  useEffect(() => {
    montadoRef.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargarDatos();

    return () => {
      montadoRef.current = false;
      versionCargaRef.current += 1;
    };
  }, [cargarDatos]);

  return {
    roles: rolesInternos,
    setRoles,
    licencia,
    setLicencia,
    cargando,
    cargaInicialFinalizada,
    errorCarga,
    cargarDatos,
    montadoRef,
  };
}