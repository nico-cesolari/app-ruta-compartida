// Archivo: mobile/src/presentation/hooks/useRoles.ts
/**
 * Carga los roles de la sesión una sola vez por identidad y permite reintentar
 * al volver al inicio. Un fallo de red no se interpreta como "sin roles".
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RolViajes } from '../../data/datasources/ViajesApi';
import { useServiciosRoles } from './useServiciosRoles';

const ESPERAS_REINTENTO_MS = [0, 500, 1200] as const;

export function useRoles(usuarioId: string | null, activo = true) {
  const [roles, setRoles] = useState<RolViajes[]>([]);
  const [cargando, setCargando] = useState(Boolean(usuarioId));
  const [error, setError] = useState<string | null>(null);
  const { obtenerRoles } = useServiciosRoles();
  const solicitudRef = useRef(0);
  const cargadosParaRef = useRef<string | null>(null);
  const errorParaRef = useRef<string | null>(null);

  /** Sincroniza los roles recién confirmados por el servidor sin esperar otro ciclo de lectura. */
  const sincronizarRoles = useCallback((rolesActualizados: RolViajes[]) => {
    if (!usuarioId) return;
    setRoles([...new Set(rolesActualizados)]);
    setError(null);
    cargadosParaRef.current = usuarioId;
    errorParaRef.current = null;
    setCargando(false);
  }, [usuarioId]);

  const recargar = useCallback(async () => {
    const solicitud = ++solicitudRef.current;
    if (!usuarioId) {
      cargadosParaRef.current = null;
      errorParaRef.current = null;
      setRoles([]);
      setError(null);
      setCargando(false);
      return;
    }
    if (!activo) return;

    setCargando(cargadosParaRef.current !== usuarioId);
    errorParaRef.current = usuarioId;
    setError(null);
    let ultimoError = 'No pudimos cargar los permisos de tu cuenta.';
    for (const espera of ESPERAS_REINTENTO_MS) {
      if (espera > 0) {
        await new Promise<void>(resolver => setTimeout(resolver, espera));
      }
      if (solicitud !== solicitudRef.current) return;
      try {
        const respuesta = await obtenerRoles();
        if (solicitud !== solicitudRef.current) return;
        setRoles(respuesta);
        setError(null);
        cargadosParaRef.current = usuarioId;
        setCargando(false);
        return;
      } catch (e) {
        ultimoError = e instanceof Error && e.message.trim()
          ? e.message
          : 'No pudimos cargar los permisos de tu cuenta.';
      }
    }
    if (solicitud === solicitudRef.current) {
      // Un error queda visible y no se convierte en una cuenta sin rol.
      setError(ultimoError);
      setCargando(false);
    }
  }, [usuarioId, activo, obtenerRoles]);

  useEffect(() => {
    if (!usuarioId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Logout invalida los roles de la sesión anterior.
      setRoles([]);
      setError(null);
      setCargando(false);
      cargadosParaRef.current = null;
      errorParaRef.current = null;
      solicitudRef.current += 1;
      return;
    }
    if (!activo) return;
    void recargar();
    return () => {
      solicitudRef.current += 1;
    };
  }, [usuarioId, activo, recargar]);

  // Nunca exponer roles de una sesión anterior durante el cambio de cuenta.
  const datosSonDeEstaSesion = Boolean(usuarioId && cargadosParaRef.current === usuarioId);
  const errorEsDeEstaSesion = Boolean(usuarioId && error && errorParaRef.current === usuarioId);
  const rolesVisibles = datosSonDeEstaSesion ? roles : [];
  const cargaVisible = Boolean(
    usuarioId && activo && (cargando || (!datosSonDeEstaSesion && !errorEsDeEstaSesion)),
  );
  const errorVisible = errorEsDeEstaSesion ? error : null;

  return {
    roles: rolesVisibles,
    cargando: cargaVisible,
    error: errorVisible,
    recargar,
    sincronizarRoles,
  };
}
