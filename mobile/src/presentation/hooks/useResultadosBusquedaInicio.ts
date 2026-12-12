// Archivo: mobile/src/presentation/hooks/useResultadosBusquedaInicio.ts
import { useCallback, useMemo, useState } from 'react';
import {
  FiltroAsientosDisponibles,
  buscarCombinacionViajesPasajeros,
  type AlternativaViajesPasajeros,
  FiltroPrecioMaximo,
  FiltroFranjaHorario,
  FiltroTipoVehiculo,
  FiltroAceptaMascotas,
  FiltroAceptaPaquetes,
  aplicarFiltrosPolimorficos,
  prepararViajesParaListado,
  type Ride,
  type CriterioOrdenamientoViaje,
  type DireccionOrdenamientoViaje,
  type FranjaHorarioSalida,
  type TipoVehiculoFiltro,
} from '../../modules/viajes';

type CriterioOrdenamientoInicio = CriterioOrdenamientoViaje;
type DireccionesOrdenamientoInicio = Record<Exclude<CriterioOrdenamientoInicio, 'recomendado'>, DireccionOrdenamientoViaje>;

interface OpcionesResultadosBusquedaInicio {
  viajes: Ride[];
  /** Identificador de la cuenta autenticada para excluir sus publicaciones del buscador. */
  usuarioId?: string | null;
  asientosMinimos: string;
  precioMaximo: string;
  franjaHorario: FranjaHorarioSalida | '';
  tipoVehiculo: TipoVehiculoFiltro | '';
  aceptaMascotas: boolean;
  aceptaPaquetes: boolean;
  soloVerificados: boolean;
  claveBusquedaActual: string;
  claveUltimaBusqueda: string | null;
  cargando: boolean;
  error: string | null;
  busquedaEnCurso: boolean;
}

/** Administra preferencias de presentación y el estado de la última búsqueda. */
export function useResultadosBusquedaInicio({
  viajes,
  usuarioId,
  asientosMinimos,
  precioMaximo,
  franjaHorario,
  tipoVehiculo,
  aceptaMascotas,
  aceptaPaquetes,
  soloVerificados,
  claveBusquedaActual,
  claveUltimaBusqueda,
  cargando,
  error,
  busquedaEnCurso,
}: OpcionesResultadosBusquedaInicio) {
  const [vistaResultados, setVistaResultados] = useState<'lista' | 'mapa'>('lista');
  const [criterioOrdenamientoInicio, setCriterioOrdenamientoInicio] =
    useState<CriterioOrdenamientoInicio>('recomendado');
  const [direccionesOrdenamientoInicio, setDireccionesOrdenamientoInicio] =
    useState<DireccionesOrdenamientoInicio>({
      salida: 'asc',
      precio: 'asc',
      valoracion: 'desc',
    });

  const alternarOrdenamientoInicio = useCallback((criterio: CriterioOrdenamientoInicio) => {
    if (criterio === 'recomendado') {
      setCriterioOrdenamientoInicio('recomendado');
      return;
    }
    if (criterio === criterioOrdenamientoInicio) {
      setDireccionesOrdenamientoInicio(actual => ({
        ...actual,
        [criterio]: actual[criterio] === 'asc' ? 'desc' : 'asc',
      }));
      return;
    }
    setCriterioOrdenamientoInicio(criterio);
  }, [criterioOrdenamientoInicio]);

  const cantidadPasajerosSolicitada = Math.max(1, Math.floor(Number(asientosMinimos) || 1));
  const filtrosAplicados = useMemo(() => [
    ...(precioMaximo.trim() && Number.isFinite(Number(precioMaximo))
      ? [new FiltroPrecioMaximo(Number(precioMaximo))]
      : []),
    ...(franjaHorario ? [new FiltroFranjaHorario(franjaHorario)] : []),
    ...(tipoVehiculo ? [new FiltroTipoVehiculo(tipoVehiculo)] : []),
    ...(aceptaMascotas ? [new FiltroAceptaMascotas()] : []),
    ...(aceptaPaquetes ? [new FiltroAceptaPaquetes()] : []),
  ], [precioMaximo, franjaHorario, tipoVehiculo, aceptaMascotas, aceptaPaquetes]);

  // Un conductor no debe encontrar su propia publicación como si fuera reservable.
  // Se filtra solo en la presentación; el viaje permanece en Mis viajes y en el backend.
  const viajesDeOtrosConductores = useMemo(
    () => viajes.filter(viaje => (
      !usuarioId || !viaje.conductorId || viaje.conductorId !== usuarioId
    )),
    [viajes, usuarioId],
  );
  const viajesConPreferenciasAplicadas = useMemo(() => {
    const filtrados = aplicarFiltrosPolimorficos(viajesDeOtrosConductores, filtrosAplicados);
    return soloVerificados ? filtrados.filter(viaje => viaje.conductorVerificado === true) : filtrados;
  }, [viajesDeOtrosConductores, filtrosAplicados, soloVerificados]);

  // Un vehículo con capacidad para todo el grupo tiene prioridad.
  const viajesConCapacidadSuficiente = useMemo(
    () => viajesConPreferenciasAplicadas.filter(
      viaje => new FiltroAsientosDisponibles(cantidadPasajerosSolicitada).cumpleFiltro(viaje),
    ),
    [viajesConPreferenciasAplicadas, cantidadPasajerosSolicitada],
  );
  const alternativaPasajeros = useMemo<AlternativaViajesPasajeros | null>(() => {
    if (cantidadPasajerosSolicitada <= 1 || viajesConCapacidadSuficiente.length > 0) return null;
    return buscarCombinacionViajesPasajeros(
      viajesConPreferenciasAplicadas,
      cantidadPasajerosSolicitada,
    );
  }, [cantidadPasajerosSolicitada, viajesConCapacidadSuficiente.length, viajesConPreferenciasAplicadas]);
  const viajesFiltrados = viajesConCapacidadSuficiente.length > 0
    ? viajesConCapacidadSuficiente
    : alternativaPasajeros?.asignaciones.map(asignacion => asignacion.viaje) ?? [];
  const viajesVirtualizados = useMemo(
    () => prepararViajesParaListado(
      viajesFiltrados,
      criterioOrdenamientoInicio,
      criterioOrdenamientoInicio === 'recomendado'
        ? undefined
        : direccionesOrdenamientoInicio[criterioOrdenamientoInicio],
    ),
    [viajesFiltrados, criterioOrdenamientoInicio, direccionesOrdenamientoInicio],
  );

  const resultadosCorrespondenALaBusqueda = claveUltimaBusqueda === claveBusquedaActual
    && !cargando && !error && !busquedaEnCurso;
  const hayBusquedaSinResultados = resultadosCorrespondenALaBusqueda && viajesVirtualizados.length === 0;
  // El botón conserva siempre la misma etiqueta. Al encontrar viajes, la pantalla
  // reemplaza el formulario por un resumen del recorrido y oculta la acción.
  const etiquetaBotonBusqueda = 'Buscar viajes';

  return {
    vistaResultados,
    setVistaResultados,
    criterioOrdenamientoInicio,
    direccionesOrdenamientoInicio,
    alternarOrdenamientoInicio,
    viajesFiltrados,
    viajesVirtualizados,
    alternativaPasajeros,
    resultadosCorrespondenALaBusqueda,
    hayBusquedaSinResultados,
    etiquetaBotonBusqueda,
  };
}
