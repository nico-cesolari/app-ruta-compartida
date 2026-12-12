// Archivo: mobile/src/modules/localidades/presentation/useLocalidadesRecientes.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import type { LocalidadArgentina } from '../domain/LocalidadArgentina';

export interface ServiciosLocalidadesRecientes {
  listar: () => Promise<LocalidadArgentina[]>;
  registrar: (localidad: LocalidadArgentina) => Promise<LocalidadArgentina[]>;
}

/** Mantiene la lista local sin depender del contenedor ni del almacenamiento concreto. */
export function useLocalidadesRecientes(servicios: ServiciosLocalidadesRecientes) {
  const [localidades, setLocalidades] = useState<LocalidadArgentina[]>([]);
  const [cargando, setCargando] = useState(true);
  const montadoRef = useRef(true);
  const revisionRef = useRef(0);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      revisionRef.current += 1;
    };
  }, []);

  const cargar = useCallback(async () => {
    if (!montadoRef.current) return;
    const revision = ++revisionRef.current;
    try {
      const recientes = await servicios.listar();
      if (!montadoRef.current || revision !== revisionRef.current) return;
      setLocalidades(recientes);
    } catch {
      // Un fallo de lectura no borra una lista que ya se estaba mostrando.
    } finally {
      if (montadoRef.current && revision === revisionRef.current) setCargando(false);
    }
  }, [servicios]);

  const registrar = useCallback(async (localidad: LocalidadArgentina) => {
    if (!montadoRef.current) return;
    const revision = ++revisionRef.current;
    const recientes = await servicios.registrar(localidad);
    if (!montadoRef.current) return;
    if (revision === revisionRef.current) {
      setLocalidades(recientes);
    } else {
      // Una consulta iniciada en paralelo pudo adelantarse al guardado; reconciliamos al final.
      void cargar();
    }
  }, [cargar, servicios]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  return { localidades, cargando, cargar, registrar };
}
