// Archivo: mobile/src/presentation/hooks/useDialogosAplicacion.tsx
/**
 * Adaptador de avisos nativos a los diálogos visuales de Ruta Compartida.
 * Conserva el flujo de callbacks de Alert.alert para facilitar migraciones por pantalla.
 */
import React, { useCallback, useState } from 'react';
import { DialogoAplicacion, type TipoDialogoAplicacion } from '../components/DialogoAplicacion';
import { ToastAplicacion } from '../components/ToastAplicacion';
import { PanelConfirmacionAccion } from '../components/PanelConfirmacionAccion';

export interface BotonAlertaAplicacion {
  text?: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export type PreguntarAplicacion = (
  titulo: string,
  mensaje: string,
  textoConfirmar: string,
  textoCancelar?: string,
  tipo?: TipoDialogoAplicacion,
) => Promise<boolean>;

interface SolicitudDialogo {
  titulo: string;
  mensaje: string;
  tipo: TipoDialogoAplicacion;
  confirmar: BotonAlertaAplicacion;
  cancelar?: BotonAlertaAplicacion;
}

/** Reemplazo gradual y seguro de Alert.alert, conservando botones y acciones. */
export function useDialogosAplicacion() {
  const [solicitud, setSolicitud] = useState<SolicitudDialogo | null>(null);
  const [mensajeToast, setMensajeToast] = useState<string | null>(null);

  const alertar = useCallback((
    titulo: string,
    mensaje?: string,
    botones?: BotonAlertaAplicacion[],
  ) => {
    const disponibles = botones?.length ? botones : [{ text: 'Entendido' }];
    const cancelar = disponibles.find(boton => boton.style === 'cancel');
    const acciones = disponibles.filter(boton => boton.style !== 'cancel');
    const confirmar = acciones[acciones.length - 1] ?? disponibles[0] ?? { text: 'Entendido' };
    const tituloNormalizado = `${titulo} ${mensaje ?? ''}`.toLocaleLowerCase('es-AR');
    const tipo: TipoDialogoAplicacion = confirmar.style === 'destructive'
      ? 'peligro'
      : /no se pudo|no se pudieron|error|inválid|falta/.test(tituloNormalizado)
        ? 'error'
        : /listo|actualizad[oa]s?|guardad[oa]s?|enviado|iniciad[oa]s?|activ[oa]s?|bloquead[oa]s?|desbloquead[oa]s?|amigos|bienvenido|rechazada|aceptad[oa]s?|entregad[oa]s?|confirmad[oa]s?/.test(tituloNormalizado)
          ? 'exito'
          : acciones.length > 1
            ? 'confirmacion'
            : 'informacion';

    if (tipo === 'exito' && !botones?.length) {
      setSolicitud(null);
      setMensajeToast(mensaje ?? titulo);
      return;
    }
    setMensajeToast(null);
    setSolicitud({
      titulo,
      mensaje: mensaje ?? '',
      tipo,
      confirmar,
      cancelar: cancelar ?? (acciones.length > 1 ? acciones[0] : undefined),
    });
  }, []);

  const preguntar = useCallback((
    titulo: string,
    mensaje: string,
    textoConfirmar: string,
    textoCancelar = 'Cancelar',
    tipo: TipoDialogoAplicacion = 'confirmacion',
  ) => new Promise<boolean>(resolver => {
    setMensajeToast(null);
    setSolicitud({
      titulo,
      mensaje,
      tipo,
      confirmar: { text: textoConfirmar, onPress: () => resolver(true) },
      cancelar: { text: textoCancelar, style: 'cancel', onPress: () => resolver(false) },
    });
  }), []);

  const cerrar = useCallback(() => setSolicitud(null), []);
  const notificar = useCallback((mensaje: string) => {
    setSolicitud(null);
    setMensajeToast(mensaje);
  }, []);
  const ocultarToast = useCallback(() => setMensajeToast(null), []);

  const confirmar = useCallback(() => {
    if (!solicitud) return;
    const accion = solicitud.confirmar.onPress;
    setSolicitud(null);
    accion?.();
  }, [solicitud]);

  const cancelar = useCallback(() => {
    if (!solicitud) return;
    const accion = solicitud.cancelar?.onPress;
    setSolicitud(null);
    accion?.();
  }, [solicitud]);

  const renderDialogo = solicitud?.tipo === 'peligro' ? (
    <PanelConfirmacionAccion
      visible
      titulo={solicitud.titulo}
      mensaje={solicitud.mensaje}
      textoConfirmar={solicitud.confirmar.text ?? 'Confirmar'}
      textoCancelar={solicitud.cancelar?.text ?? 'Cancelar'}
      onConfirmar={confirmar}
      onCancelar={cancelar}
    />
  ) : solicitud ? (
    <DialogoAplicacion
      visible
      titulo={solicitud.titulo}
      mensaje={solicitud.mensaje}
      tipo={solicitud.tipo}
      textoConfirmar={solicitud.confirmar.text ?? 'Entendido'}
      textoCancelar={solicitud.cancelar?.text ?? 'Cancelar'}
      onConfirmar={confirmar}
      onCancelar={solicitud.cancelar ? cancelar : undefined}
    />
  ) : null;

  const renderToast = mensajeToast !== null ? (
    <ToastAplicacion visible mensaje={mensajeToast} onOcultar={ocultarToast} />
  ) : null;

  return { alertar, preguntar, renderDialogo, renderToast, cerrar, notificar };
}
