// Archivo: mobile/src/modules/paquetes/presentation/usePaquetes.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CheckoutSenaPaquete,
  EstadoSenaPaquete,
  PackageRequest,
  PaginaPaquetes,
} from '../domain/PackageRequest';

export interface ServiciosPaquetes {
  obtenerMios: () => Promise<PackageRequest[]>;
  obtenerMiosPagina?: (cursor?: string | null, limite?: number) => Promise<PaginaPaquetes>;
  cancelar: (id: string) => Promise<PackageRequest[]>;
  cancelarIndividual?: (id: string) => Promise<PackageRequest>;
  iniciarCheckoutSena?: (id: string) => Promise<CheckoutSenaPaquete>;
  consultarEstadoSena?: (id: string) => Promise<EstadoSenaPaquete>;
}

const TAMANO_PAGINA = 30;

function unirPaquetes(
  actuales: PackageRequest[],
  nuevos: PackageRequest[],
): PackageRequest[] {
  const porId = new Map(actuales.map(paquete => [paquete.id, paquete]));
  nuevos.forEach(paquete => porId.set(paquete.id, paquete));
  return Array.from(porId.values());
}

export function usePaquetes(servicios: ServiciosPaquetes) {
  const [paquetes, setPaquetes] = useState<PackageRequest[]>([]);
  const [cargando, setCargando] = useState(true);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [hayMas, setHayMas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelandoIds, setCancelandoIds] = useState<Set<string>>(() => new Set());
  const consultaRef = useRef(0);
  const montadoRef = useRef(true);
  const cursorRef = useRef<string | null>(null);
  const cargandoMasRef = useRef(false);
  const cancelacionesRef = useRef(new Set<string>());

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      consultaRef.current += 1;
      cargandoMasRef.current = false;
    };
  }, []);

  const limpiarError = useCallback(() => setError(null), []);

  const recargar = useCallback(async () => {
    if (!montadoRef.current) return;
    const consulta = ++consultaRef.current;
    cargandoMasRef.current = false;
    cursorRef.current = null;
    setCargando(true);
    setCargandoMas(false);
    setHayMas(false);
    setError(null);
    try {
      if (servicios.obtenerMiosPagina) {
        const pagina = await servicios.obtenerMiosPagina(null, TAMANO_PAGINA);
        if (!montadoRef.current || consulta !== consultaRef.current) return;
        setPaquetes(pagina.paquetes);
        cursorRef.current = pagina.siguienteCursor;
        setHayMas(Boolean(pagina.siguienteCursor));
      } else {
        const resultado = await servicios.obtenerMios();
        if (!montadoRef.current || consulta !== consultaRef.current) return;
        setPaquetes(resultado);
        cursorRef.current = null;
        setHayMas(false);
      }
    } catch (e) {
      if (montadoRef.current && consulta === consultaRef.current) {
        setError(e instanceof Error ? e.message : 'No se pudieron cargar tus paquetes.');
      }
    } finally {
      if (montadoRef.current && consulta === consultaRef.current) setCargando(false);
    }
  }, [servicios]);

  const cargarMas = useCallback(async () => {
    if (
      !montadoRef.current
      || !servicios.obtenerMiosPagina
      || !hayMas
      || cargandoMasRef.current
      || !cursorRef.current
    ) return;

    const consulta = consultaRef.current;
    const cursorSolicitado = cursorRef.current;
    cargandoMasRef.current = true;
    setCargandoMas(true);
    setError(null);
    try {
      const pagina = await servicios.obtenerMiosPagina(cursorSolicitado, TAMANO_PAGINA);
      if (
        !montadoRef.current
        || consulta !== consultaRef.current
        || cursorRef.current !== cursorSolicitado
      ) return;
      setPaquetes(actuales => unirPaquetes(actuales, pagina.paquetes));
      cursorRef.current = pagina.siguienteCursor;
      setHayMas(Boolean(pagina.siguienteCursor));
    } catch (e) {
      if (montadoRef.current && consulta === consultaRef.current) {
        setError(e instanceof Error ? e.message : 'No se pudieron cargar más paquetes.');
      }
    } finally {
      if (montadoRef.current && consulta === consultaRef.current) {
        cargandoMasRef.current = false;
        setCargandoMas(false);
      }
    }
  }, [hayMas, servicios]);

  const cancelar = useCallback(async (id: string) => {
    const identificador = id.trim();
    if (!identificador || !montadoRef.current || cancelacionesRef.current.has(identificador)) return;
    cancelacionesRef.current.add(identificador);
    setCancelandoIds(actual => new Set(actual).add(identificador));
    const consulta = ++consultaRef.current;
    const cancelarIndividual = servicios.cancelarIndividual;
    cargandoMasRef.current = false;
    setCargandoMas(false);
    if (!cancelarIndividual) {
      cursorRef.current = null;
      setHayMas(false);
    }
    setError(null);
    try {
      if (cancelarIndividual) {
        const actualizado = await cancelarIndividual(identificador);
        if (!montadoRef.current || consulta !== consultaRef.current) return;
        setPaquetes(actuales => actuales.map(paquete =>
          paquete.id === identificador ? actualizado : paquete,
        ));
      } else {
        const resultado = await servicios.cancelar(identificador);
        if (!montadoRef.current || consulta !== consultaRef.current) return;
        // Compatibilidad para repositorios anteriores que devuelven el historial entero.
        setPaquetes(resultado);
      }
    } catch (e) {
      if (montadoRef.current && consulta === consultaRef.current) {
        setError(e instanceof Error ? e.message : 'No se pudo cancelar la solicitud.');
      }
    } finally {
      cancelacionesRef.current.delete(identificador);
      if (montadoRef.current) {
        setCancelandoIds(actual => {
          const siguiente = new Set(actual);
          siguiente.delete(identificador);
          return siguiente;
        });
      }
      if (montadoRef.current && consulta !== consultaRef.current) {
        void recargar();
      }
    }
  }, [recargar, servicios]);

  useEffect(() => {
    // Primera carga del catálogo; las recargas conservan el contenido previamente visible.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void recargar();
  }, [recargar]);

  return {
    paquetes,
    cargando,
    cargandoMas,
    hayMas,
    error,
    recargar,
    cargarMas,
    cancelar,
    cancelandoIds,
    limpiarError,
    iniciarCheckoutSena: servicios.iniciarCheckoutSena,
    consultarEstadoSena: servicios.consultarEstadoSena,
  };
}
