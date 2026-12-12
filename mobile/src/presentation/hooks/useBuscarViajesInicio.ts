// Archivo: mobile/src/presentation/hooks/useBuscarViajesInicio.ts
import { useCallback, useRef, useState } from 'react';
import { useControlConsultaAsync } from './useControlConsultaAsync';
import type { Evento } from '../../modules/eventos';
import type { FiltrosViaje, FranjaHorarioSalida, TipoVehiculoFiltro } from '../../modules/viajes';
import type { LocalidadArgentina } from '../components/LocalidadAutocomplete';
import { sameRoute } from '../../core/utils/localidad';
import type { BusquedaReciente } from '../../modules/viajes';

interface OpcionesBuscarViajesInicio {
  recargar: (filtros?: FiltrosViaje) => Promise<void>;
  origen: LocalidadArgentina | null;
  destino: LocalidadArgentina | null;
  evento: string;
  eventoElegido: Evento | null;
  fecha: string;
  desde: string;
  hasta: string;
  fechaManual: boolean;
  asientosMinimos: string;
  precioMaximo: string;
  franjaHorario: FranjaHorarioSalida | '';
  tipoVehiculo: TipoVehiculoFiltro | '';
  aceptaMascotas: boolean;
  aceptaPaquetes: boolean;
  soloVerificados: boolean;
  registrarBusquedaReciente: (busqueda: BusquedaReciente) => void;
  desplazarAResultados: () => void;
  sacudirOrigen: () => void;
  sacudirDestino: () => void;
}

/** Coordina búsquedas parciales o completas, evitando consultas sin criterios. */
export function useBuscarViajesInicio({
  recargar,
  origen,
  destino,
  evento,
  eventoElegido,
  fecha,
  desde,
  hasta,
  fechaManual,
  asientosMinimos,
  precioMaximo,
  franjaHorario,
  tipoVehiculo,
  aceptaMascotas,
  aceptaPaquetes,
  soloVerificados,
  registrarBusquedaReciente,
  desplazarAResultados,
  sacudirOrigen,
  sacudirDestino,
}: OpcionesBuscarViajesInicio) {
  const [busquedaEnCurso, setBusquedaEnCurso] = useState(false);
  const [claveUltimaBusqueda, setClaveUltimaBusqueda] = useState<string | null>(null);
  const enCursoRef = useRef(false);
  const establecerBusquedaEnCurso = useCallback((activa: boolean) => {
    enCursoRef.current = activa;
    setBusquedaEnCurso(activa);
  }, []);
  const { montadaRef } = useControlConsultaAsync();

  const buscar = useCallback(async (resultadosCorrespondenALaBusqueda: boolean) => {
    const fechaFiltro = fechaManual ? fecha.trim() : '';
    if (resultadosCorrespondenALaBusqueda && !enCursoRef.current) {
      desplazarAResultados();
      return;
    }

    const hayCriteriosBusqueda = Boolean(
      origen || destino || eventoElegido?.nombre || evento.trim() || fechaFiltro
      || desde.trim() || hasta.trim() || Number(asientosMinimos) > 1 || precioMaximo.trim()
      || franjaHorario || tipoVehiculo || aceptaMascotas || aceptaPaquetes || soloVerificados,
    );
    const destinosIguales = Boolean(origen && destino && sameRoute(origen.etiqueta, destino.etiqueta));
    if (!hayCriteriosBusqueda || destinosIguales || enCursoRef.current) {
      if (destinosIguales) {
        sacudirOrigen();
        sacudirDestino();
      }
      return;
    }

    const claveBusquedaSolicitada = JSON.stringify([
      origen?.etiqueta ?? '',
      destino?.etiqueta ?? '',
      eventoElegido?.nombre || evento.trim(),
      fechaFiltro,
      desde.trim(),
      hasta.trim(),
      asientosMinimos,
      precioMaximo.trim(),
      franjaHorario,
      tipoVehiculo,
      aceptaMascotas,
      aceptaPaquetes,
      soloVerificados,
    ]);

    establecerBusquedaEnCurso(true);
    try {
      const filtros: FiltrosViaje = {
        origen: origen?.etiqueta,
        destino: destino?.etiqueta,
        evento: eventoElegido?.nombre || evento.trim() || undefined,
        fecha: fechaFiltro || undefined,
        desde: desde.trim() || undefined,
        hasta: hasta.trim() || undefined,
      };
      const minimoAsientos = Number(asientosMinimos);
      if (Number.isFinite(minimoAsientos) && minimoAsientos > 1) {
        filtros.asientos_minimos = Math.min(20, Math.floor(minimoAsientos));
      }
      if (franjaHorario) filtros.franja_horaria = franjaHorario;
      if (tipoVehiculo) filtros.tipo_vehiculo = tipoVehiculo;
      if (aceptaMascotas) filtros.acepta_mascotas = true;
      if (aceptaPaquetes) filtros.acepta_paquetes = true;
      await recargar(filtros);
      if (!montadaRef.current) return;
      setClaveUltimaBusqueda(claveBusquedaSolicitada);
      desplazarAResultados();

      if (origen && destino) {
        registrarBusquedaReciente({
          origen,
          destino,
          fecha,
          desde,
          hasta,
          fechaManual,
          evento,
          eventoElegido,
          asientosMinimos,
          precioMaximo,
        });
      }
    } finally {
      enCursoRef.current = false;
      if (montadaRef.current) setBusquedaEnCurso(false);
    }
  }, [
    aceptaMascotas, aceptaPaquetes, soloVerificados, asientosMinimos, destino, desde, desplazarAResultados, establecerBusquedaEnCurso,
    evento, eventoElegido, fecha, fechaManual, franjaHorario, origen, precioMaximo, recargar,
    registrarBusquedaReciente, sacudirDestino, sacudirOrigen, hasta, tipoVehiculo,
  ]);

  return { busquedaEnCurso, establecerBusquedaEnCurso, claveUltimaBusqueda, setClaveUltimaBusqueda, buscar };
}
