// Archivo: mobile/src/presentation/components/inicio/FormularioRutaInicio.tsx
/** Mantiene los filtros exclusivos de búsqueda alrededor del formulario compartido. */
import type { Dispatch, SetStateAction } from 'react';
import type { Evento } from '../../../modules/eventos';
import type { FranjaHorarioSalida, TipoVehiculoFiltro } from '../../../modules/viajes';
import type { PropsFormularioRutaCompartido } from './FormularioRutaCompartido';
import { FormularioRutaCompartido } from './FormularioRutaCompartido';
import { FiltrosExtraBusqueda } from './FiltrosExtraBusqueda';

interface Props extends Omit<PropsFormularioRutaCompartido,
  'mostrarHorario' | 'mostrarEvento' | 'contenidoHorario' | 'contenidoEvento' | 'contenidoAcciones'> {
  filtros: {
    masFiltros: boolean;
    reducirMovimiento: boolean | null;
    eventos: Evento[];
    evento: string;
    setEvento: Dispatch<SetStateAction<string>>;
    eventoElegido: Evento | null;
    setEventoElegido: Dispatch<SetStateAction<Evento | null>>;
    precioMaximo: string;
    setPrecioMaximo: Dispatch<SetStateAction<string>>;
    franjaHorario: FranjaHorarioSalida | '';
    setFranjaHorario: Dispatch<SetStateAction<FranjaHorarioSalida | ''>>;
    tipoVehiculo: TipoVehiculoFiltro | '';
    setTipoVehiculo: Dispatch<SetStateAction<TipoVehiculoFiltro | ''>>;
    aceptaMascotas: boolean;
    setAceptaMascotas: Dispatch<SetStateAction<boolean>>;
    soloVerificados: boolean;
    setSoloVerificados: Dispatch<SetStateAction<boolean>>;
    aceptaPaquetes: boolean;
    setAceptaPaquetes: Dispatch<SetStateAction<boolean>>;
    onCerrarFiltros?: () => void;
  };
}

/** La búsqueda conserva sus filtros, estado y animaciones; comparte solo los campos base. */
export function FormularioRutaInicio({
  ruta,
  animacion,
  fecha,
  pasajeros,
  filtros,
  usandoUbicacion,
  onUsarUbicacionActual,
  onEditarOrigen,
  onEditarDestino,
  onIntercambiar,
}: Props) {
  return (
    <FormularioRutaCompartido
      ruta={ruta}
      animacion={animacion}
      fecha={fecha}
      pasajeros={pasajeros}
      varianteFechaPasajeros="busqueda"
      usandoUbicacion={usandoUbicacion}
      onUsarUbicacionActual={onUsarUbicacionActual}
      onEditarOrigen={onEditarOrigen}
      onEditarDestino={onEditarDestino}
      onIntercambiar={onIntercambiar}
      contenidoAcciones={(
        <FiltrosExtraBusqueda
          visible={filtros.masFiltros}
          reducirMovimiento={filtros.reducirMovimiento}
          eventos={filtros.eventos}
          evento={filtros.evento}
          setEvento={filtros.setEvento}
          eventoElegido={filtros.eventoElegido}
          setEventoElegido={filtros.setEventoElegido}
          precioMaximo={filtros.precioMaximo}
          setPrecioMaximo={filtros.setPrecioMaximo}
          franjaHorario={filtros.franjaHorario}
          setFranjaHorario={filtros.setFranjaHorario}
          tipoVehiculo={filtros.tipoVehiculo}
          setTipoVehiculo={filtros.setTipoVehiculo}
          aceptaMascotas={filtros.aceptaMascotas}
          setAceptaMascotas={filtros.setAceptaMascotas}
          soloVerificados={filtros.soloVerificados}
          setSoloVerificados={filtros.setSoloVerificados}
          aceptaPaquetes={filtros.aceptaPaquetes}
          setAceptaPaquetes={filtros.setAceptaPaquetes}
          onCerrar={() => filtros.onCerrarFiltros?.()}
        />
      )}
    />
  );
}
