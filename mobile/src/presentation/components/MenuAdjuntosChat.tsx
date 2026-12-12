// Archivo: mobile/src/presentation/components/MenuAdjuntosChat.tsx
import { forwardRef, useCallback, useImperativeHandle, useState } from 'react';
import { Animated, Keyboard, Pressable } from 'react-native';
import type { ArchivoAdjuntoLocal } from '../../data/datasources/ViajesApi';
import { Icono } from './Icono';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { useSeleccionAdjuntosChat } from '../hooks/useSeleccionAdjuntosChat';
import { useUbicacionAdjuntosChat } from '../hooks/useUbicacionAdjuntosChat';
import { styles } from '../styles/MenuAdjuntosChat.styles';
import { colors } from '../../core/theme/theme';
import { MenuOpcionesAdjuntosChat } from './adjuntos/MenuOpcionesAdjuntosChat';
import { PrevisualizacionAdjuntosChat } from './adjuntos/PrevisualizacionAdjuntosChat';
import { CamaraAdjuntoChat } from './adjuntos/CamaraAdjuntoChat';
import { DialogosUbicacionAdjuntosChat } from './adjuntos/DialogosUbicacionAdjuntosChat';
import type { AccionAdjuntoChat } from './adjuntos/TiposAdjuntosChat';

export interface MenuAdjuntosChatHandle {
  abrirCamara: () => void;
}

interface Props {
  deshabilitado?: boolean;
  onEnviar: (archivos: ArchivoAdjuntoLocal[], pie: string) => Promise<void> | void;
  onEnviarUbicacion?: (ubicacion: { lat: number; lng: number; address: string }) => Promise<void> | void;
  onIniciarUbicacionTiempoReal?: (
    duracion: '15m' | '1h' | 'viaje',
    ubicacion: { lat: number; lng: number },
  ) => Promise<void> | void;
  permitirUbicacionTiempoReal?: boolean;
  habilitarUbicaciones?: boolean;
  nombreDestinatario?: string;
}

/** Coordina la selección de archivos y los flujos de ubicación del chat. */
export const MenuAdjuntosChat = forwardRef<MenuAdjuntosChatHandle, Props>(function MenuAdjuntosChat({
  deshabilitado = false,
  onEnviar,
  onEnviarUbicacion,
  onIniciarUbicacionTiempoReal,
  permitirUbicacionTiempoReal = false,
  habilitarUbicaciones = false,
  nombreDestinatario = 'la otra persona',
}, ref) {
  const { alertar, renderDialogo, renderToast } = useDialogosAplicacion();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [giro] = useState(() => new Animated.Value(0));
  const rotacion = giro.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  const cerrarMenu = useCallback(() => {
    setMenuAbierto(false);
    return new Promise<void>(resolver => {
      Animated.timing(giro, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        // Deja que React Native quite el Modal nativo antes de abrir otro selector.
        requestAnimationFrame(() => requestAnimationFrame(() => resolver()));
      });
    });
  }, [giro]);

  const cambiarMenu = useCallback((abierto: boolean) => {
    if (!abierto) {
      void cerrarMenu();
      return;
    }
    Keyboard.dismiss();
    setMenuAbierto(true);
    Animated.timing(giro, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [cerrarMenu, giro]);

  const seleccion = useSeleccionAdjuntosChat({
    deshabilitado,
    onEnviar,
    alertar,
    cerrarMenu,
  });
  const ubicacion = useUbicacionAdjuntosChat({
    habilitarUbicaciones,
    permitirUbicacionTiempoReal,
    onEnviarUbicacion,
    onIniciarUbicacionTiempoReal,
    alertar,
    cerrarMenu,
  });

  useImperativeHandle(ref, () => ({
    abrirCamara: () => {
      if (!deshabilitado) void seleccion.abrirCamara();
    },
  }), [deshabilitado, seleccion.abrirCamara]);

  const elegirOpcion = (accion: AccionAdjuntoChat) => {
    switch (accion) {
      case 'camara':
        void seleccion.abrirCamara();
        break;
      case 'fotos':
        void seleccion.abrirGaleria();
        break;
      case 'archivo':
        void seleccion.abrirDocumentos();
        break;
      case 'ubicacion':
        void ubicacion.compartirUbicacion(false);
        break;
      case 'ubicacionViva':
        void ubicacion.compartirUbicacion(true);
        break;
    }
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={menuAbierto ? 'Cerrar menú de adjuntos' : 'Adjuntar foto o archivo'}
        accessibilityHint="Abre opciones para enviar fotos, archivos y compartir ubicación."
        accessibilityState={{ disabled: deshabilitado }}
        disabled={deshabilitado}
        onPress={() => cambiarMenu(!menuAbierto)}
        style={({ pressed }) => [
          styles.mas,
          pressed && !deshabilitado && styles.masPresionado,
          deshabilitado && styles.opacidad,
        ]}
      >
        <Animated.View style={{ transform: [{ rotate: rotacion }] }}>
          <Icono nombre="plus" tamano={24} color={colors.primaryAction} />
        </Animated.View>
      </Pressable>

      <MenuOpcionesAdjuntosChat
        visible={menuAbierto}
        procesando={seleccion.procesando}
        ubicacionCargando={ubicacion.ubicacionCargando}
        habilitarUbicaciones={habilitarUbicaciones}
        permitirUbicacionTiempoReal={permitirUbicacionTiempoReal}
        onCerrar={cerrarMenu}
        onSeleccionar={elegirOpcion}
      />

      <DialogosUbicacionAdjuntosChat
        previewUbicacion={ubicacion.previewUbicacion}
        previewTiempoReal={ubicacion.previewTiempoReal}
        punto={ubicacion.punto}
        direccion={ubicacion.direccion}
        duracion={ubicacion.duracion}
        cargando={ubicacion.ubicacionCargando}
        nombreDestinatario={nombreDestinatario}
        onCambiarPreviewUbicacion={ubicacion.setPreviewUbicacion}
        onCambiarPreviewTiempoReal={ubicacion.setPreviewTiempoReal}
        onMoverPunto={ubicacion.actualizarPunto}
        onCambiarDuracion={ubicacion.setDuracion}
        onConfirmarUbicacion={() => { void ubicacion.confirmarUbicacion(); }}
        onConfirmarTiempoReal={() => { void ubicacion.confirmarTiempoReal(); }}
      />

      <CamaraAdjuntoChat
        visible={seleccion.camaraAbierta}
        onCancelar={seleccion.cancelarCamara}
        onConfirmar={foto => { void seleccion.confirmarFotoCamara(foto); }}
      />

      <PrevisualizacionAdjuntosChat
        visible={seleccion.previsualizacionAbierta}
        archivos={seleccion.seleccionados}
        pie={seleccion.pie}
        procesando={seleccion.procesando}
        error={seleccion.error}
        deshabilitado={deshabilitado}
        onCambiarPie={seleccion.setPie}
        onQuitar={seleccion.quitarAdjunto}
        onCerrar={seleccion.cerrarPreview}
        onEnviar={() => { void seleccion.enviarSeleccion(); }}
        puedeRepetirCamara={seleccion.puedeRepetirCamara}
        onRepetirCamara={() => { void seleccion.repetirCamara(); }}
      />
      {renderDialogo}
      {renderToast}
    </>
  );
});

MenuAdjuntosChat.displayName = 'MenuAdjuntosChat';
