// Archivo: mobile/src/presentation/hooks/useCargaConversacionesChat.ts
import { useCallback, useRef, useState } from 'react';
import { useControlConsultaAsync } from './useControlConsultaAsync';
import type { ConversacionAmigo, ConversacionViaje, TipoConversacionChat } from '../../modules/mensajeria';

interface ResultadoConversaciones {
  viajes: ConversacionViaje[];
  amigos: ConversacionAmigo[];
}

interface Props {
  obtenerConversaciones: () => Promise<ResultadoConversaciones>;
  conversacionInicial?: string;
  conversacionAmigoInicial?: string;
  aplicarEntradaInicial: (id: string, tipo: TipoConversacionChat) => void;
}

const INTERVALO_CACHE_MS = 15_000;

/** Carga conversaciones, evita respuestas obsoletas y aplica un destino inicial una sola vez. */
export function useCargaConversacionesChat({
  obtenerConversaciones,
  conversacionInicial,
  conversacionAmigoInicial,
  aplicarEntradaInicial,
}: Props) {
  const [conversaciones, setConversaciones] = useState<ConversacionViaje[]>([]);
  const [conversacionesAmigos, setConversacionesAmigos] = useState<ConversacionAmigo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const ultimaCargaRef = useRef(0);
  const cargaInicialTerminadaRef = useRef(false);
  const entradaAplicadaRef = useRef<string | null>(null);
  const {
    montadaRef: montadoRef,
    iniciarConsulta,
    consultaVigente,
  } = useControlConsultaAsync();

  const cargarConversaciones = useCallback(async (forzar = false) => {
    if (!montadoRef.current) return;
    if (!forzar && Date.now() - ultimaCargaRef.current < INTERVALO_CACHE_MS) return;

    const consulta = iniciarConsulta();
    if (!cargaInicialTerminadaRef.current) setCargando(true);
    setError(null);

    try {
      const resultado = await obtenerConversaciones();
      if (!consultaVigente(consulta)) return;

      ultimaCargaRef.current = Date.now();
      setConversaciones(resultado.viajes);
      setConversacionesAmigos(resultado.amigos);

      const entradaSolicitada = conversacionAmigoInicial
        ? `amigo:${conversacionAmigoInicial}`
        : conversacionInicial
          ? `viaje:${conversacionInicial}`
          : null;

      if (entradaSolicitada !== entradaAplicadaRef.current) {
        entradaAplicadaRef.current = entradaSolicitada;
        if (entradaSolicitada) {
          aplicarEntradaInicial(
            conversacionAmigoInicial ?? conversacionInicial!,
            conversacionAmigoInicial ? 'amigo' : 'viaje',
          );
        }
      }
    } catch (e) {
      if (consultaVigente(consulta)) {
        setError(e instanceof Error ? e.message : 'No se pudieron cargar los mensajes.');
      }
    } finally {
      if (consultaVigente(consulta)) cargaInicialTerminadaRef.current = true;
      if (consultaVigente(consulta)) setCargando(false);
    }
  }, [
    aplicarEntradaInicial,
    iniciarConsulta,
    consultaVigente,
    conversacionAmigoInicial,
    conversacionInicial,
    obtenerConversaciones,
  ]);

  return {
    conversaciones,
    conversacionesAmigos,
    cargando,
    error,
    setError,
    cargarConversaciones,
  };
}
