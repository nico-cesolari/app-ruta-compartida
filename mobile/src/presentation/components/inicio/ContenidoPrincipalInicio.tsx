// Archivo: mobile/src/presentation/components/inicio/ContenidoPrincipalInicio.tsx
import React, { type ComponentProps } from 'react';
import { CabeceraInicio } from './CabeceraInicio';
import { ContenidoPasajeroInicio } from './ContenidoPasajeroInicio';
import { EstadoCuentaInicio } from './EstadoCuentaInicio';

/** Mantiene el resumen principal y ubica los accesos rápidos debajo en ambos modos. */
interface Props {
  esPasajero: boolean;
  cabecera: ComponentProps<typeof CabeceraInicio>;
  pasajero: ComponentProps<typeof ContenidoPasajeroInicio>;
  conductor: ComponentProps<typeof EstadoCuentaInicio>;
  atajos: React.ReactNode;
}

export function ContenidoPrincipalInicio({
  esPasajero,
  cabecera,
  pasajero,
  conductor,
  atajos,
}: Props) {
  return (
    <>
      <CabeceraInicio {...cabecera} busquedaAbierta={pasajero.busquedaAbierta} onVolverBuscador={pasajero.onCerrarBusqueda}/>
      {esPasajero ? (
        <ContenidoPasajeroInicio {...pasajero} atajos={atajos} />
      ) : conductor.esConductor && pasajero.busquedaAbierta ? (
        <ContenidoPasajeroInicio {...pasajero} atajos={atajos} soloBuscador />
      ) : (
        <>
          <EstadoCuentaInicio {...conductor} />
          {atajos}
        </>
      )}
    </>
  );
}
