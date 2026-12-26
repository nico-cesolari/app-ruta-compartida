
// Archivo: mobile/src/modules/reservas/presentation/components/EncabezadoListaReservas.tsx

import React from 'react';
import { View } from 'react-native';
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
  detalleConductorAbierto?: boolean;
  cabecera: React.ComponentProps<typeof CabeceraReservas>;
  filtroSolicitudes: React.ComponentProps<typeof PanelFiltroSolicitudesRecibidas>;
  busqueda: React.ComponentProps<typeof BusquedaReservas>;
  actividad: React.ComponentProps<typeof PanelActividadPasajero>;
  contenidoRecibidas: React.ComponentProps<typeof ContenidoSolicitudesRecibidas>;
  contenidoConductor?: React.ReactNode;
  contenidoCronologia?: React.ReactNode;
  selectorActividad?: React.ReactNode;
}

/** Compone las secciones superiores según el rol y la bandeja activa. */
export function EncabezadoListaReservas({
  vista,
  puedeReservar,
  puedeGestionar,
  cabecera,
  filtroSolicitudes,
  busqueda,
  actividad,
  contenidoRecibidas,
  contenidoConductor,
  contenidoCronologia,
  selectorActividad,
  detalleConductorAbierto = false,
}: Props) {
  return (
    <>
      <View
        style={vista === 'mias' && puedeReservar
          ? { marginHorizontal: -20 }
          : undefined}
      >
        <CabeceraReservas {...cabecera} />
      </View>

      {!detalleConductorAbierto && vista === 'mias' && puedeReservar ? (
        <View style={{ width: '100%', alignSelf: 'stretch' }}>
          {selectorActividad}
        </View>
      ) : null}

      {!detalleConductorAbierto ? (
        <>
          <PanelFiltroSolicitudesRecibidas {...filtroSolicitudes} />
          {contenidoCronologia ? null : <BusquedaReservas {...busqueda} />}
        </>
      ) : null}

      {/* El panel permanece montado para conservar el detalle seleccionado. */}
      {contenidoConductor}

      {!detalleConductorAbierto ? (
        contenidoConductor ? (
          <ContenidoSolicitudesRecibidas
            {...contenidoRecibidas}
            ocultarSolicitudes
          />
        ) : vista === 'mias' && puedeReservar ? (
          contenidoCronologia ?? <PanelActividadPasajero {...actividad} />
        ) : puedeGestionar ? (
          <ContenidoSolicitudesRecibidas {...contenidoRecibidas} />
        ) : (
          <EstadoVacio
            icono="calendar"
            titulo="No hay reservas para mostrar"
            detalle="La gestión de solicitudes está disponible cuando habilitás el rol Conductor."
          />
        )
      ) : null}
    </>
  );
}
