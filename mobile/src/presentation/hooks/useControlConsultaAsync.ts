// Archivo: mobile/src/presentation/hooks/useControlConsultaAsync.ts
import { useCallback, useEffect, useRef } from 'react';

/**
 * Centraliza el ciclo de vida de consultas asíncronas en hooks de presentación.
 * La versión permite descartar respuestas obsoletas y el flag evita setState
 * después de desmontar el componente.
 */
export function useControlConsultaAsync() {
  const montadaRef = useRef(true);
  const consultaRef = useRef(0);

  useEffect(() => {
    montadaRef.current = true;
    return () => {
      montadaRef.current = false;
      consultaRef.current += 1;
    };
  }, []);

  const iniciarConsulta = useCallback(() => {
    consultaRef.current += 1;
    return consultaRef.current;
  }, []);

  const consultaVigente = useCallback((version: number) => (
    montadaRef.current && consultaRef.current === version
  ), []);

  const estaMontada = useCallback(() => montadaRef.current, []);

  const invalidarConsultas = useCallback(() => {
    consultaRef.current += 1;
  }, []);

  return {
    montadaRef,
    consultaRef,
    iniciarConsulta,
    consultaVigente,
    estaMontada,
    invalidarConsultas,
  };
}
