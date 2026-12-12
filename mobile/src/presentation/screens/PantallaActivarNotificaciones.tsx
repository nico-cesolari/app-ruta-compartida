// Archivo: mobile/src/presentation/screens/PantallaActivarNotificaciones.tsx
/** Explica y solicita el permiso para recibir notificaciones. */
import React from 'react';
import { PermisoPanel } from '../components/PermisoPanel';

interface Props {
  onActivar: () => void;
  onOmitir: () => void;
  cargando?: boolean;
}

export function ActivaTusNotificaciones(props: Props) {
  return (
    <PermisoPanel
      icono="bell"
      titulo="Activá las notificaciones"
      descripcion="Te avisamos cuando tu viaje sea confirmado, cuando el conductor esté llegando o haya cambios."
      textoBoton="Activar notificaciones"
      {...props}
    />
  );
}