// Archivo: mobile/src/presentation/components/inicio/PermisoUbicacionInicio.tsx
import React from 'react';
import { Modal } from 'react-native';
import { PermisoPanel } from '../PermisoPanel';

interface Props {
  visible: boolean;
  cargando: boolean;
  onActivar: () => void;
  onOmitir: () => void;
}

/** Presenta el permiso de ubicación como paso opcional para completar el origen. */
export function PermisoUbicacionInicio({
  visible,
  cargando,
  onActivar,
  onOmitir,
}: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onOmitir}
    >
      <PermisoPanel
        icono="map-pin"
        titulo="Encontrá viajes cerca tuyo"
        descripcion="Usamos tu ubicación para completar el origen y mostrarte viajes cercanos. No la compartimos sin tu permiso."
        textoBoton="Permitir ubicación"
        onActivar={onActivar}
        onOmitir={onOmitir}
        cargando={cargando}
      />
    </Modal>
  );
}
