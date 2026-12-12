// Archivo: mobile/src/modules/paquetes/presentation/useGestionPaquetesReservas.ts
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { PackageRequest } from '../domain/PackageRequest';

type EstadoPaquete = 'aceptado' | 'entregado';

interface OpcionesGestionPaquetes {
  iniciarCheckout: (paqueteId: string) => Promise<{ init_point: string }>;
  abrirUrl: (url: string) => Promise<unknown>;
  consultarEstadoSena: (paqueteId: string) => Promise<{ estado_pago_sena: 'pendiente' | 'pagada' | 'pendiente_verificacion' }>;
  actualizarEstadoRecibido: (paqueteId: string, estado: EstadoPaquete) => Promise<PackageRequest[]>;
  actualizarEstadoRecibidoIndividual?: (paqueteId: string, estado: EstadoPaquete) => Promise<PackageRequest>;
  actualizarPaqueteRecibido?: (paquete: PackageRequest) => void;
  actualizarPaquetes: Dispatch<SetStateAction<PackageRequest[]>>;
  recargarPaquetes: () => Promise<unknown>;
  mostrarFeedback: (titulo: string, mensaje: string) => void;
  mostrarToast: (mensaje: string) => void;
}

/** Coordina checkout, verificación de señas y cambios de estado de envíos recibidos. */
export function useGestionPaquetesReservas({
  iniciarCheckout,
  abrirUrl,
  consultarEstadoSena,
  actualizarEstadoRecibido,
  actualizarEstadoRecibidoIndividual,
  actualizarPaqueteRecibido,
  actualizarPaquetes,
  recargarPaquetes,
  mostrarFeedback,
  mostrarToast,
}: OpcionesGestionPaquetes) {
  const [paquetesProcesando, setPaquetesProcesando] = useState<ReadonlySet<string>>(() => new Set());
  const operacionesActivasRef = useRef(new Set<string>());
  const montadoRef = useRef(true);

  useEffect(() => {
    montadoRef.current = true;
    return () => { montadoRef.current = false; };
  }, []);

  const ejecutarOperacion = useCallback(async (paqueteId: string, operacion: () => Promise<void>) => {
    if (!montadoRef.current || !paqueteId.trim() || operacionesActivasRef.current.has(paqueteId)) return;
    operacionesActivasRef.current.add(paqueteId);
    setPaquetesProcesando(actuales => new Set([...actuales, paqueteId]));
    try {
      await operacion();
    } finally {
      operacionesActivasRef.current.delete(paqueteId);
      if (montadoRef.current) setPaquetesProcesando(actuales => {
        const siguientes = new Set(actuales);
        siguientes.delete(paqueteId);
        return siguientes;
      });
    }
  }, []);

  const pagarSena = useCallback((paqueteId: string) => ejecutarOperacion(paqueteId, async () => {
    try {
      const checkout = await iniciarCheckout(paqueteId);
      await abrirUrl(checkout.init_point);
      if (!montadoRef.current) return;
      mostrarFeedback(
        'Checkout de Mercado Pago abierto',
        'Completá el pago en Mercado Pago y volvé a Reservas. Después tocá “Ya pagué · verificar”; la seña solo se marcará como abonada si el servidor confirma una transacción aprobada.',
      );
    } catch (error) {
      if (montadoRef.current) mostrarFeedback('No se pudo abrir el pago', error instanceof Error ? error.message : 'Verificá que Mercado Pago esté configurado e intentá de nuevo.');
    }
  }), [abrirUrl, ejecutarOperacion, iniciarCheckout, mostrarFeedback]);

  const cambiarEstadoPaqueteRecibido = useCallback((paqueteId: string, estado: EstadoPaquete) =>
    ejecutarOperacion(paqueteId, async () => {
      try {
        if (actualizarEstadoRecibidoIndividual && actualizarPaqueteRecibido) {
          const actualizado = await actualizarEstadoRecibidoIndividual(paqueteId, estado);
          if (!montadoRef.current) return;
          actualizarPaqueteRecibido(actualizado);
        } else {
          const actualizados = await actualizarEstadoRecibido(paqueteId, estado);
          if (!montadoRef.current) return;
          actualizarPaquetes(actualizados);
        }
        mostrarToast(estado === 'aceptado'
          ? 'Envío aceptado. Ya podés coordinar el traslado.'
          : 'Paquete marcado como entregado.');
      } catch (error) {
        if (montadoRef.current) mostrarFeedback('No se pudo actualizar el envío', error instanceof Error ? error.message : 'Intentá de nuevo.');
      }
    }), [
      actualizarEstadoRecibido,
      actualizarEstadoRecibidoIndividual,
      actualizarPaqueteRecibido,
      actualizarPaquetes,
      ejecutarOperacion,
      mostrarFeedback,
      mostrarToast,
    ]);

  const verificarSena = useCallback((paqueteId: string) => ejecutarOperacion(paqueteId, async () => {
    try {
      const estado = await consultarEstadoSena(paqueteId);
      await recargarPaquetes();
      if (!montadoRef.current) return;
      if (estado.estado_pago_sena === 'pagada') {
        mostrarToast('Seña confirmada por Mercado Pago.');
      } else {
        mostrarFeedback('Pago todavía pendiente', 'Aún no encontramos una seña aprobada por el importe exacto. Si acabás de pagar, esperá unos segundos y volvé a verificar.');
      }
    } catch (error) {
      if (montadoRef.current) mostrarFeedback('No se pudo verificar el pago', error instanceof Error ? error.message : 'Intentá de nuevo.');
    }
  }), [consultarEstadoSena, ejecutarOperacion, mostrarFeedback, mostrarToast, recargarPaquetes]);

  return { paquetesProcesando, pagarSena, cambiarEstadoPaqueteRecibido, verificarSena };
}
