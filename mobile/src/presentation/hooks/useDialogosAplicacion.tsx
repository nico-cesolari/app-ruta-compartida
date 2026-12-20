// Archivo: mobile/src/presentation/hooks/useDialogosAplicacion.tsx
/**
 * Adaptador de avisos y diálogos de Ruta Compartida.
 * Centraliza los toasts y conserva la compatibilidad con Alert.alert.
 */
import React, { useCallback, useRef, useState } from 'react';
import {
  ToastAplicacion,
  type OpcionesToastAplicacion,
} from '../components/ToastAplicacion';
import { DialogoAplicacion, type TipoDialogoAplicacion } from '../components/DialogoAplicacion';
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

interface SolicitudToast {
  id: number;
  opciones: OpcionesToastAplicacion;
}

interface OpcionesDialogosAplicacion {
  /** La pantalla ya está dentro de una SafeAreaView que incluye el borde inferior. */
  dentroAreaSegura?: boolean;
}

export function useDialogosAplicacion({
  dentroAreaSegura = false,
}: OpcionesDialogosAplicacion = {}) {
  const [solicitud, setSolicitud] = useState<SolicitudDialogo | null>(null);
  const [toast, setToast] = useState<SolicitudToast | null>(null);
  const secuenciaToastRef = useRef(0);

  const notificarToast = useCallback((opciones: OpcionesToastAplicacion) => {
    secuenciaToastRef.current += 1;
    setSolicitud(null);
    setToast({
      id: secuenciaToastRef.current,
      opciones,
    });
  }, []);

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
      notificarToast({
        variante: 'exito',
        mensaje: mensaje ?? titulo,
      });
      return;
    }

    setToast(null);
    setSolicitud({
      titulo,
      mensaje: mensaje ?? '',
      tipo,
      confirmar,
      cancelar: cancelar ?? (acciones.length > 1 ? acciones[0] : undefined),
    });
  }, [notificarToast]);

  const preguntar = useCallback((
    titulo: string,
    mensaje: string,
    textoConfirmar: string,
    textoCancelar = 'Cancelar',
    tipo: TipoDialogoAplicacion = 'confirmacion',
  ) => new Promise<boolean>(resolver => {
    setToast(null);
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
    notificarToast({
      variante: 'exito',
      mensaje,
    });
  }, [notificarToast]);

  const ocultarToast = useCallback(() => setToast(null), []);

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

  const renderToast = toast ? (
    <ToastAplicacion
      key={toast.id}
      visible
      {...toast.opciones}
      dentroAreaSegura={dentroAreaSegura}
      onOcultar={ocultarToast}
    />
  ) : null;

  return {
    alertar,
    preguntar,
    renderDialogo,
    renderToast,
    cerrar,
    notificar,
    notificarToast,
    ocultarToast,
  };
}