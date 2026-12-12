// Archivo: mobile/src/presentation/components/publicacion/PrecioYMediosPagoPublicacion.tsx
import React from 'react';
import type { MetodoPagoViaje } from '../../utils/ConstruirSolicitudPublicarViaje';
import { PrecioPorAsientoPublicacion } from './PrecioPorAsientoPublicacion';
import { SelectorMetodosPagoPublicacion } from './SelectorMetodosPagoPublicacion';

interface Props {
  precio: string;
  monedaCodigo: string;
  monedaNombre: string;
  monedaDecimales: number;
  incrementoPrecio: number;
  errorPrecio?: string;
  onPrecioChange: (valor: string) => void;
  consultandoReferencia: boolean;
  referencia: { mediana: number; cantidad: number } | null;
  onCampoEnfocado?: (target: number) => void;
  metodosSeleccionados: MetodoPagoViaje[];
  errorPago?: string;
  onAlternarMetodo: (metodo: MetodoPagoViaje) => void;
  deshabilitado?: boolean;
}

/** Compone el precio individual y los medios de pago aceptados. */
export function PrecioYMediosPagoPublicacion(props: Props) {
  return (
    <>
      <PrecioPorAsientoPublicacion
        precio={props.precio}
        monedaCodigo={props.monedaCodigo}
        monedaNombre={props.monedaNombre}
        monedaDecimales={props.monedaDecimales}
        incrementoPrecio={props.incrementoPrecio}
        error={props.errorPrecio}
        consultandoReferencia={props.consultandoReferencia}
        referencia={props.referencia}
        onCampoEnfocado={props.onCampoEnfocado}
        onChange={props.onPrecioChange}
        deshabilitado={props.deshabilitado}
      />
      <SelectorMetodosPagoPublicacion
        seleccionados={props.metodosSeleccionados}
        error={props.errorPago}
        onAlternar={props.onAlternarMetodo}
        deshabilitado={props.deshabilitado}
      />
    </>
  );
}
