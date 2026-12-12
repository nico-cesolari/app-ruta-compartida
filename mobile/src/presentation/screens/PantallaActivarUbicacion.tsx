// Archivo: mobile/src/presentation/screens/PantallaActivarUbicacion.tsx
/** Explica y solicita el permiso de ubicación del dispositivo. */
import React from 'react';
import { PermisoPanel } from '../components/PermisoPanel';

interface Props {
  onActivar: () => void;
  onOmitir: () => void;
  cargando?: boolean;
}

export function ActivaTuUbicacion(props: Props) {
  return (
    <PermisoPanel
      icono="map-pin"
      titulo="Activá tu ubicación"
      descripcion="La usamos para mostrarte viajes cerca tuyo y ayudarte a encontrar el punto de encuentro."
      textoBoton="Activar ubicación"
      {...props}
    />
  );
}