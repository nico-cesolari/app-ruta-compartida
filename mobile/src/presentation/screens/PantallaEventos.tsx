// Archivo: mobile/src/presentation/screens/PantallaEventos.tsx
/** Presenta el catálogo de eventos y sus detalles. */
import React from 'react';
import { EventosScreen as PantallaEventosModulo } from '../../modules/eventos';
import type { Evento } from '../../modules/eventos';
import { useServiciosEventos } from '../hooks/useServiciosEventos';

interface Props {
  onVolver: () => void;
  eventoInicial?: Evento;
  onAbrirViaje?: (viajeId: string) => void;
}

export function EventosScreen({ onVolver, eventoInicial, onAbrirViaje }: Props) {
  const servicios = useServiciosEventos();

  return (
    <PantallaEventosModulo
      onVolver={onVolver}
      eventoInicial={eventoInicial}
      onAbrirViaje={onAbrirViaje}
      servicios={servicios}
    />
  );
}
