// Archivo: mobile/src/modules/paquetes/presentation/usePaquetesRecibidos.ts
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { PackageRequest, PaginaPaquetes } from '../domain/PackageRequest';

export interface ServiciosPaquetesRecibidos {
  obtenerRecibidos: () => Promise<PackageRequest[]>;
  obtenerRecibidosPagina?: (cursor?: string | null, limite?: number) => Promise<PaginaPaquetes>;
}

const TAMANO_PAGINA = 30;

function unirPaquetes(actuales: PackageRequest[], nuevos: PackageRequest[]): PackageRequest[] {
  const porId = new Map(actuales.map(paquete => [paquete.id, paquete]));
  nuevos.forEach(paquete => porId.set(paquete.id, paquete));
  return Array.from(porId.values());
}

/** Mantiene la bandeja de envíos recibidos por el conductor y permite actualizarla. */
export function usePaquetesRecibidos(servicios: ServiciosPaquetesRecibidos, activo = true) {
  const [paquetes, setPaquetesInterno] = useState<PackageRequest[]>([]);
  const [cargando, setCargando] = useState(true);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [hayMas, setHayMas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const consultaRef = useRef(0);
  const montadoRef = useRef(true);
  const cargadoRef = useRef(false);
  const cursorRef = useRef<string | null>(null);
  const cargandoMasRef = useRef(false);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      consultaRef.current += 1;
      cargandoMasRef.current = false;
    };
  }, []);

  // Las transiciones actuales devuelven una lista completa. Se conserva esa
  // compatibilidad y se invalida el cursor hasta la próxima lectura paginada.
  const setPaquetes: Dispatch<SetStateAction<PackageRequest[]>> = useCallback(actualizacion => {
    setPaquetesInterno(actuales =>
      typeof actualizacion === 'function' ? actualizacion(actuales) : actualizacion,
    );
    cursorRef.current = null;
    cargandoMasRef.current = false;
    setCargandoMas(false);
    setHayMas(false);
  }, []);

  const actualizarPaquete = useCallback((paqueteActualizado: PackageRequest) => {
    // El estado cambió mientras una página podía estar en vuelo: se invalida
    // esa respuesta, pero se conserva el cursor porque el orden no se modifica.
    consultaRef.current += 1;
    cargandoMasRef.current = false;
    setCargandoMas(false);
    setPaquetesInterno(actuales => actuales.map(paquete =>
      paquete.id === paqueteActualizado.id ? paqueteActualizado : paquete,
    ));
  }, []);

  const recargar = useCallback(async () => {
    const consulta = ++consultaRef.current;
    cargandoMasRef.current = false;
    cursorRef.current = null;
    setCargandoMas(false);
    setHayMas(false);
    if (!cargadoRef.current) setCargando(true);
    setError(null);
    try {
      if (servicios.obtenerRecibidosPagina) {
        const pagina = await servicios.obtenerRecibidosPagina(null, TAMANO_PAGINA);
        if (!montadoRef.current || consulta !== consultaRef.current) return;
        setPaquetesInterno(pagina.paquetes);
        cursorRef.current = pagina.siguienteCursor;
        setHayMas(Boolean(pagina.siguienteCursor));
      } else {
        const resultado = await servicios.obtenerRecibidos();
        if (!montadoRef.current || consulta !== consultaRef.current) return;
        setPaquetesInterno(resultado);
      }
      cargadoRef.current = true;
    } catch (e) {
      if (montadoRef.current && consulta === consultaRef.current) {
        setError(e instanceof Error ? e.message : 'No se pudieron cargar los envíos recibidos.');
      }
    } finally {
      if (montadoRef.current && consulta === consultaRef.current) setCargando(false);
    }
  }, [servicios]);

  const cargarMas = useCallback(async () => {
    if (
      !servicios.obtenerRecibidosPagina
      || !hayMas
      || !cursorRef.current
      || cargandoMasRef.current
      || !montadoRef.current
    ) return;
    const consulta = consultaRef.current;
    const cursor = cursorRef.current;
    cargandoMasRef.current = true;
    setCargandoMas(true);
    setError(null);
    try {
      const pagina = await servicios.obtenerRecibidosPagina(cursor, TAMANO_PAGINA);
      if (
        !montadoRef.current
        || consulta !== consultaRef.current
        || cursorRef.current !== cursor
      ) return;
      setPaquetesInterno(actuales => unirPaquetes(actuales, pagina.paquetes));
      cursorRef.current = pagina.siguienteCursor;
      setHayMas(Boolean(pagina.siguienteCursor));
    } catch (e) {
      if (montadoRef.current && consulta === consultaRef.current) {
        setError(e instanceof Error ? e.message : 'No se pudieron cargar más envíos.');
      }
    } finally {
      if (montadoRef.current && consulta === consultaRef.current) {
        cargandoMasRef.current = false;
        setCargandoMas(false);
      }
    }
  }, [hayMas, servicios]);

  useEffect(() => {
    if (!activo) return;
    // La consulta se ejecuta al mostrar la bandeja, no al montar una pestaña oculta.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void recargar();
  }, [activo, recargar]);

  return { paquetes, setPaquetes, actualizarPaquete, cargando, cargandoMas, hayMas, error, recargar, cargarMas };
}
