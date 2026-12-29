// Archivo: mobile/src/presentation/components/publicacion/ModalesPublicacion.tsx
import React from 'react';
import { DialogoAplicacion } from '../DialogoAplicacion';
import { SelectorEventoPublicacion } from './SelectorEventoPublicacion';
import { FormularioCrearEventoPublicacion } from './FormularioCrearEventoPublicacion';
import { SelectorHoraSalida } from './SelectorHoraSalida';
import type { useEventosPublicacion } from '../../hooks/useEventosPublicacion';

type EstadoEventosPublicacion = ReturnType<typeof useEventosPublicacion>;

interface Props {
  eventos: EstadoEventosPublicacion;
  horaVisible: boolean;
  hora: string;
  onCambiarHora: (hora: string) => void;
  onConfirmarHora: (hora: string) => void;
  onCerrarHora: () => void;
  avisoVisible: boolean;
  aviso: { titulo: string; mensaje: string; tipo: 'advertencia' | 'error' };
  onCerrarAviso: () => void;
}

/** Compone los overlays asociados al flujo de publicación de viajes. */
export function ModalesPublicacion({
  eventos,
  horaVisible,
  hora,
  onCambiarHora,
  onConfirmarHora,
  onCerrarHora,
  avisoVisible,
  aviso,
  onCerrarAviso,
}: Props) {
  return (
    <>
      <SelectorEventoPublicacion
        visible={eventos.extremoSelector !== null}
        busqueda={eventos.busqueda}
        eventos={eventos.eventos}
        cargando={eventos.cargando}
        error={eventos.error}
        onBuscar={eventos.cambiarBusqueda}
        onReintentar={eventos.reintentar}
        onSeleccionar={eventos.seleccionarEvento}
        onCrear={eventos.abrirCrear}
        onCerrar={eventos.cerrarSelector}
      />

      <FormularioCrearEventoPublicacion
        visible={eventos.crearVisible}
        nombre={eventos.nombre}
        ubicacion={eventos.ubicacion}
        fecha={eventos.fecha}
        guardando={eventos.creando}
        onNombreChange={eventos.setNombre}
        onUbicacionChange={eventos.setUbicacion}
        onFechaChange={eventos.setFecha}
        onCrear={eventos.crear}
        onCerrar={eventos.cerrarCrear}
      />

      <SelectorHoraSalida
        visible={horaVisible}
        hora={hora}
        onCambiar={onCambiarHora}
        onConfirmar={onConfirmarHora}
        onCerrar={onCerrarHora}
      />

      <DialogoAplicacion
        visible={avisoVisible}
        titulo={aviso.titulo}
        mensaje={aviso.mensaje}
        tipo={aviso.tipo}
        textoConfirmar="Entendido"
        onConfirmar={onCerrarAviso}
        onCancelar={onCerrarAviso}
      />
    </>
  );
}
