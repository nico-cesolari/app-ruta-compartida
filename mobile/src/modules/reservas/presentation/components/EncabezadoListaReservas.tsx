// Archivo: mobile/src/modules/reservas/presentation/components/EncabezadoListaReservas.tsx
import React from 'react';
import { EstadoVacio } from '../../../../presentation/components/EstadoVacio';
import { BusquedaReservas } from './BusquedaReservas';
import { CabeceraReservas } from './CabeceraReservas';
import { ContenidoSolicitudesRecibidas } from './ContenidoSolicitudesRecibidas';
import { PanelActividadPasajero } from './PanelActividadPasajero';
import { PanelFiltroSolicitudesRecibidas } from './PanelFiltroSolicitudesRecibidas';

interface Props {
  vista: 'mias' | 'recibidas';
  puedeReservar: boolean;
  puedeGestionar: boolean;
  cabecera: React.ComponentProps<typeof CabeceraReservas>;
  filtroSolicitudes: React.ComponentProps<typeof PanelFiltroSolicitudesRecibidas>;
  busqueda: React.ComponentProps<typeof BusquedaReservas>;
  actividad: React.ComponentProps<typeof PanelActividadPasajero>;
  contenidoRecibidas: React.ComponentProps<typeof ContenidoSolicitudesRecibidas>;
}

/** Compone las secciones superiores de la lista según el rol y la bandeja activa. */
export function EncabezadoListaReservas({
  vista,
  puedeReservar,
  puedeGestionar,
  cabecera,
  filtroSolicitudes,
  busqueda,
  actividad,
  contenidoRecibidas,
}: Props) {
  return (
    <>
      <CabeceraReservas {...cabecera} />
      <PanelFiltroSolicitudesRecibidas {...filtroSolicitudes} />
      <BusquedaReservas {...busqueda} />
      {vista === 'mias' && puedeReservar ? (
        <PanelActividadPasajero {...actividad} />
      ) : puedeGestionar ? (
        <ContenidoSolicitudesRecibidas {...contenidoRecibidas} />
      ) : (
        <EstadoVacio
          icono="calendar"
          titulo="No hay reservas para mostrar"
          detalle="La gestión de solicitudes está disponible cuando habilitás el rol Conductor."
        />
      )}
    </>
  );
}
