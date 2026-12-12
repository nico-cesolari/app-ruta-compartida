// Archivo: mobile/src/modules/pagos/presentation/useMetodosPago.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import type { NuevoMetodoPago, PaymentMethod } from '../domain/PaymentMethod';
import { mensajeDeError } from '../../../core/errors/mensajeDeError';

export interface ServiciosMetodosPago {
  obtener: (finalidad: 'pago' | 'cobro') => Promise<PaymentMethod[]>;
  agregar: (nuevo: NuevoMetodoPago, finalidad: 'pago' | 'cobro') => Promise<PaymentMethod[]>;
  marcarPrincipal: (id: string, finalidad: 'pago' | 'cobro') => Promise<PaymentMethod[]>;
  eliminar: (id: string, finalidad: 'pago' | 'cobro') => Promise<PaymentMethod[]>;
}

/** Estado de pantalla para la capacidad Pagos; el transporte se inyecta desde la raíz de composición. */
export function useMetodosPago(
  servicios: ServiciosMetodosPago,
  finalidad: 'pago' | 'cobro' = 'pago',
) {
  const [metodos, setMetodos] = useState<PaymentMethod[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mutando, setMutando] = useState(false);
  const mutacionActivaRef = useRef(false);
  const montadoRef = useRef(true);
  const operacionRef = useRef(0);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      operacionRef.current += 1;
    };
  }, []);

  const ejecutar = useCallback(async (
    accion: () => Promise<PaymentMethod[]>,
    mensaje: string,
    mostrarCarga = false,
    esMutacion = false,
  ) => {
    if (!montadoRef.current || mutacionActivaRef.current) return false;
    if (esMutacion) {
      mutacionActivaRef.current = true;
      setMutando(true);
    }
    const operacion = ++operacionRef.current;
    if (mostrarCarga) setCargando(true);
    setError(null);
    try {
      const resultado = await accion();
      if (!montadoRef.current || operacion !== operacionRef.current) return false;
      setMetodos(resultado);
      return true;
    } catch (e) {
      if (montadoRef.current && operacion === operacionRef.current) {
        setError(mensajeDeError(e, mensaje));
      }
      return false;
    } finally {
      if (montadoRef.current && operacion === operacionRef.current && mostrarCarga) {
        setCargando(false);
      }
      if (esMutacion) {
        mutacionActivaRef.current = false;
        if (montadoRef.current) setMutando(false);
      }
    }
  }, []);

  const recargar = useCallback(
    () => ejecutar(
      () => servicios.obtener(finalidad),
      'No se pudieron cargar tus métodos de pago.',
      true,
    ),
    [ejecutar, finalidad, servicios],
  );

  // La carga inicial parte del estado inicial y solo actualiza React al resolver
  // la operación externa; las acciones manuales usan recargar() y muestran spinner.
  const cargarInicial = useCallback(async () => {
    if (!montadoRef.current) return;
    const operacion = ++operacionRef.current;
    try {
      const resultado = await servicios.obtener(finalidad);
      if (montadoRef.current && operacion === operacionRef.current) {
        setMetodos(resultado);
      }
    } catch (e) {
      if (montadoRef.current && operacion === operacionRef.current) {
        setError(mensajeDeError(e, 'No se pudieron cargar tus métodos de pago.'));
      }
    } finally {
      if (montadoRef.current && operacion === operacionRef.current) {
        setCargando(false);
      }
    }
  }, [finalidad, servicios]);

  useEffect(() => {
    let vigente = true;
    void Promise.resolve().then(() => {
      if (vigente) void cargarInicial();
    });
    return () => { vigente = false; };
  }, [cargarInicial]);

  const agregar = useCallback(
    (nuevo: NuevoMetodoPago) => ejecutar(
      () => servicios.agregar(nuevo, finalidad),
      'No se pudo guardar el método.',
      false,
      true,
    ),
    [ejecutar, finalidad, servicios],
  );
  const marcarPrincipal = useCallback(
    (id: string) => ejecutar(
      () => servicios.marcarPrincipal(id, finalidad),
      'No se pudo cambiar el método principal.',
      false,
      true,
    ),
    [ejecutar, finalidad, servicios],
  );
  const eliminar = useCallback(
    (id: string) => ejecutar(
      () => servicios.eliminar(id, finalidad),
      'No se pudo eliminar el método.',
      false,
      true,
    ),
    [ejecutar, finalidad, servicios],
  );

  const limpiarError = useCallback(() => setError(null), []);

  return { metodos, cargando, mutando, error, limpiarError, recargar, agregar, marcarPrincipal, eliminar };
}
