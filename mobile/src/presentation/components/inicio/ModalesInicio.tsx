// Archivo: mobile/src/presentation/components/inicio/ModalesInicio.tsx
import React, { type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { ModalCalificacion } from '../ModalCalificacion';
import { ModalDetalleViajeInicio } from './ModalDetalleViajeInicio';
import { ModalReservaInicio } from '../reservas/ModalReservaInicio';
import { ModalSelectorLocalidadInicio } from './ModalSelectorLocalidadInicio';
import { PermisoUbicacionInicio } from './PermisoUbicacionInicio';
import { DialogoAlertaGenerada } from './DialogoAlertaGenerada';

interface Props {
  detalle: ComponentProps<typeof ModalDetalleViajeInicio>;
  reserva: ComponentProps<typeof ModalReservaInicio>;
  selector: ComponentProps<typeof ModalSelectorLocalidadInicio>;
  calificacion: ComponentProps<typeof ModalCalificacion> | null;
  calificacionKey: string | null;
  permiso: ComponentProps<typeof PermisoUbicacionInicio>;
  secuenciaOrigenActiva: boolean;
  selectorLocalidadAbierto: boolean;
  onOmitirSecuencia: () => void;
  dialogo: ReactNode;
  toast: ReactNode;
  alerta: ComponentProps<typeof DialogoAlertaGenerada>;
}

/** Compone la capa de overlays de Inicio y mantiene las pantallas base desacopladas. */
export function ModalesInicio({
  detalle,
  reserva,
  selector,
  calificacion,
  calificacionKey,
  permiso,
  secuenciaOrigenActiva,
  selectorLocalidadAbierto,
  onOmitirSecuencia,
  dialogo,
  toast,
  alerta,
}: Props) {
  return (
    <>
      {secuenciaOrigenActiva && !selectorLocalidadAbierto ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Omitir transición y abrir destinos"
          style={StyleSheet.absoluteFill}
          onPress={onOmitirSecuencia}
        />
      ) : null}
      <ModalDetalleViajeInicio {...detalle} />
      <ModalReservaInicio {...reserva} />
      <ModalSelectorLocalidadInicio {...selector} />
      {calificacion ? <ModalCalificacion key={calificacionKey ?? undefined} {...calificacion} /> : null}
      <PermisoUbicacionInicio {...permiso} />
      <DialogoAlertaGenerada {...alerta} />
      {dialogo}
      {toast}
    </>
  );
}
