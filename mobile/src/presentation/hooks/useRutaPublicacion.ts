// Archivo: mobile/src/presentation/hooks/useRutaPublicacion.ts
import { useState } from 'react';
import type { Evento } from '../../modules/eventos';
import type { LocalidadArgentina } from '../../modules/localidades';

export type TipoExtremoRuta = 'lugar' | 'evento';
export type ExtremoRuta = 'origen' | 'destino';

export function useRutaPublicacion() {
  const [origenTipo, setOrigenTipo] = useState<TipoExtremoRuta>('lugar');
  const [destinoTipo, setDestinoTipo] = useState<TipoExtremoRuta>('lugar');
  const [origenLocalidad, setOrigenLocalidad] = useState<LocalidadArgentina | null>(null);
  const [destinoLocalidad, setDestinoLocalidad] = useState<LocalidadArgentina | null>(null);
  const [origenEvento, setOrigenEvento] = useState<Evento | null>(null);
  const [destinoEvento, setDestinoEvento] = useState<Evento | null>(null);

  const seleccionarTipo = (
    extremo: ExtremoRuta,
    tipo: TipoExtremoRuta,
    abrirSelectorEvento: (extremo: ExtremoRuta) => void,
  ) => {
    if (extremo === 'origen') {
      setOrigenTipo(tipo);
      setOrigenLocalidad(null);
      if (tipo === 'evento') abrirSelectorEvento(extremo);
      else setOrigenEvento(null);
      return;
    }

    setDestinoTipo(tipo);
    setDestinoLocalidad(null);
    if (tipo === 'evento') abrirSelectorEvento(extremo);
    else setDestinoEvento(null);
  };

  const seleccionarLocalidad = (
    extremo: ExtremoRuta,
    localidad: LocalidadArgentina | null,
  ) => {
    if (extremo === 'origen') setOrigenLocalidad(localidad);
    else setDestinoLocalidad(localidad);
  };

  const seleccionarEvento = (extremo: ExtremoRuta, evento: Evento) => {
    if (extremo === 'origen') setOrigenEvento(evento);
    else setDestinoEvento(evento);
  };

  /** Invierte ambos extremos conservando el tipo y el dato seleccionado de cada uno. */
  const intercambiarExtremos = () => {
    setOrigenTipo(destinoTipo);
    setDestinoTipo(origenTipo);
    setOrigenLocalidad(destinoLocalidad);
    setDestinoLocalidad(origenLocalidad);
    setOrigenEvento(destinoEvento);
    setDestinoEvento(origenEvento);
  };

  return {
    origenTipo,
    destinoTipo,
    origenLocalidad,
    destinoLocalidad,
    origenEvento,
    destinoEvento,
    seleccionarTipo,
    seleccionarLocalidad,
    seleccionarEvento,
    intercambiarExtremos,
  };
}
