// Archivo: mobile/src/presentation/hooks/useAmpliarBusquedaSinFiltrosInicio.ts
import { useCallback, type Dispatch, type SetStateAction } from 'react';
import type { Evento } from '../../modules/eventos';
import type { LocalidadArgentina } from '../../modules/localidades';
import type { useRides, FranjaHorarioSalida, TipoVehiculoFiltro } from '../../modules/viajes';

interface Props {
  origen: LocalidadArgentina | null;
  destino: LocalidadArgentina | null;
  setMasFiltros: Dispatch<SetStateAction<boolean>>;
  setEvento: Dispatch<SetStateAction<string>>;
  setEventoElegido: Dispatch<SetStateAction<Evento | null>>;
  setAsientosMinimos: Dispatch<SetStateAction<string>>;
  setPrecioMaximo: Dispatch<SetStateAction<string>>;
  setFranjaHorario: Dispatch<SetStateAction<FranjaHorarioSalida | ''>>;
  setTipoVehiculo: Dispatch<SetStateAction<TipoVehiculoFiltro | ''>>;
  setAceptaMascotas: Dispatch<SetStateAction<boolean>>;
  setSoloVerificados: Dispatch<SetStateAction<boolean>>;
  setAceptaPaquetes: Dispatch<SetStateAction<boolean>>;
  setClaveUltimaBusqueda: Dispatch<SetStateAction<string | null>>;
  establecerBusquedaEnCurso: (activa: boolean) => void;
  recargar: ReturnType<typeof useRides>['recargar'];
}

/** Amplía una búsqueda manteniendo la ruta y quitando solo restricciones secundarias. */
export function useAmpliarBusquedaSinFiltrosInicio({
  origen,
  destino,
  setMasFiltros,
  setEvento,
  setEventoElegido,
  setAsientosMinimos,
  setPrecioMaximo,
  setFranjaHorario,
  setTipoVehiculo,
  setAceptaMascotas,
  setSoloVerificados,
  setAceptaPaquetes,
  setClaveUltimaBusqueda,
  establecerBusquedaEnCurso,
  recargar,
}: Props) {
  return useCallback(async () => {
    setMasFiltros(false);
    setEvento('');
    setEventoElegido(null);
    setAsientosMinimos('1');
    setPrecioMaximo('');
    setFranjaHorario('');
    setTipoVehiculo('');
    setAceptaMascotas(false);
    setSoloVerificados(false);
    setAceptaPaquetes(false);
    setClaveUltimaBusqueda(null);
    establecerBusquedaEnCurso(true);

    try {
      await recargar({
        origen: origen?.etiqueta,
        destino: destino?.etiqueta,
      });
      setClaveUltimaBusqueda(JSON.stringify([
        origen?.etiqueta ?? '',
        destino?.etiqueta ?? '',
        '',
        '',
        '',
        '',
        '1',
        '',
        '',
        '',
        false,
        false,
      ]));
    } finally {
      establecerBusquedaEnCurso(false);
    }
  }, [
    destino?.etiqueta,
    establecerBusquedaEnCurso,
    origen?.etiqueta,
    recargar,
    setAsientosMinimos,
    setClaveUltimaBusqueda,
    setEvento,
    setEventoElegido,
    setMasFiltros,
    setPrecioMaximo,
    setFranjaHorario,
    setTipoVehiculo,
    setAceptaMascotas,
    setSoloVerificados,
    setAceptaPaquetes,
  ]);
}
