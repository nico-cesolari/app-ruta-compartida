// Archivo: mobile/src/presentation/hooks/useDatosRolesConductor.ts
/**
 * Carga el estado persistido de roles y licencia.
 * No consulta vehículos: pertenecen a un módulo independiente.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { EstadoLicenciaDto, RolViajes } from '../../data/datasources/ViajesApi';
import { useServiciosRoles } from './useServiciosRoles';

type Servicios = ReturnType<typeof useServiciosRoles>;
const ERROR_CARGA = 'No se pudieron cargar los roles o la licencia. Intentá de nuevo.';

interface Props { servicios: Servicios; }

export function useDatosRolesConductor({ servicios }: Props) {
  const [roles, setRoles] = useState<RolViajes[]>(['pasajero']);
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
    if (resultadoRoles.status === 'fulfilled') setRoles(resultadoRoles.value);
    else fallos.push('roles');
    if (resultadoLicencia.status === 'fulfilled') setLicencia(resultadoLicencia.value);
    else fallos.push('licencia');

    if (fallos.length) setErrorCarga(ERROR_CARGA);
    setCargando(false);
    setCargaInicialFinalizada(true);
  }, [servicios]);

  useEffect(() => {
    montadoRef.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargarDatos();
    return () => {
      montadoRef.current = false;
      versionCargaRef.current += 1;
    };
  }, [cargarDatos]);

  const cambiarRolLocal = useCallback((rol: RolViajes) => {
    setRoles(actuales => {
      if (actuales.includes(rol)) {
        const nuevos = actuales.filter(actual => actual !== rol);
        return nuevos.length ? nuevos : actuales;
      }
      return [...actuales, rol];
    });
  }, []);

  return {
    roles,
    setRoles,
    cambiarRolLocal,
    licencia,
    setLicencia,
    cargando,
    cargaInicialFinalizada,
    errorCarga,
    cargarDatos,
    montadoRef,
  };
}
