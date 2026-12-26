// Archivo: mobile/src/modules/soporte/presentation/useReporteAyudaSoporte.ts
/**
 * Orquesta selección del viaje, contexto y envío de tickets de soporte.
 * La pantalla solo presenta estados y recoge las acciones de la persona.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '../../identidad';
import { construirMensajeSoporte } from '../application/ConstruirMensajeSoporte';
import { fechaLegible, tipoTicketDesdeMotivo } from '../application/CatalogoAyuda';
import { prepararViajesReportables } from '../application/PrepararViajesReportables';
import { filaDesdeSolicitud, filaDesdeViaje } from '../application/MapearViajeReportable';
import type {
  MotivoSoporte,
  SolicitudSoporteFuente,
  ViajeSoporteFuente,
  ViajeReportable,
  VistaAyuda,
} from '../domain/AyudaSoporte';
import type {
  NuevoTicketSoporte,
  TicketSoporteRegistrado,
} from '../domain/TicketSoporte';
import {
  modeloDispositivo,
  sistemaOperativo,
  VERSION_APP,
} from './InformacionDispositivo';

interface Servicios {
  obtenerMisViajes: () => Promise<ViajeSoporteFuente[]>;
  obtenerMisSolicitudes: () => Promise<SolicitudSoporteFuente[]>;
  registrarTicket: (ticket: NuevoTicketSoporte) => Promise<TicketSoporteRegistrado>;
}

interface Props {
  usuario: User | null;
  vista: VistaAyuda;
  servicios: Servicios;
}

export function useReporteAyudaSoporte({ usuario, vista, servicios }: Props) {
  const [motivo, setMotivo] = useState<MotivoSoporte>('Problema con un viaje');
  const [detalle, setDetalle] = useState('');
  const [viajes, setViajes] = useState<ViajeReportable[]>([]);
  const [viajeSeleccionado, setViajeSeleccionado] = useState<string | null>(null);
  const [cargandoViajes, setCargandoViajes] = useState(false);
  const [errorViajes, setErrorViajes] = useState<string | null>(null);
  const [enviandoSolicitud, setEnviandoSolicitud] = useState(false);
  const [ticketEnviado, setTicketEnviado] = useState<string | null>(null);
  const [errorSolicitud, setErrorSolicitud] = useState<string | null>(null);
  const versionCarga = useRef(0);

  const cargarViajes = useCallback(async () => {
    const version = ++versionCarga.current;
    setCargandoViajes(true);
    setErrorViajes(null);
    const [respuestaConductor, respuestaPasajero] = await Promise.allSettled([
      servicios.obtenerMisViajes(),
      servicios.obtenerMisSolicitudes(),
    ]);
    if (version !== versionCarga.current) return;

    const pudoCargar = respuestaConductor.status === 'fulfilled'
      || respuestaPasajero.status === 'fulfilled';
    const lista: ViajeReportable[] = [
      ...(respuestaConductor.status === 'fulfilled'
        ? respuestaConductor.value.map(filaDesdeViaje)
        : []),
      ...(respuestaPasajero.status === 'fulfilled'
        ? respuestaPasajero.value.map(filaDesdeSolicitud)
        : []),
    ];
    setViajes(prepararViajesReportables(lista));
    if (!pudoCargar) {
      setErrorViajes('No pudimos consultar tus viajes. Revisá tu conexión e intentá nuevamente.');
    }
    setCargandoViajes(false);
  }, [servicios]);

  // Carga datos externos solo cuando se abre la vista de reporte.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (vista !== 'reporte') {
      versionCarga.current += 1;
      return;
    }
    void cargarViajes();
    return () => {
      versionCarga.current += 1;
    };
  }, [vista, cargarViajes]);

  const viajeActual = useMemo(
    () => viajes.find(item => `${item.rol}:${item.id}` === viajeSeleccionado) ?? null,
    [viajes, viajeSeleccionado],
  );



  const contactar = useCallback(async () => {
    if (enviandoSolicitud) return;
    const { asunto, cuerpo } = construirMensajeSoporte({
      motivo,
      usuario,
      versionApp: VERSION_APP,
      sistemaOperativo: sistemaOperativo(),
      modeloDispositivo: modeloDispositivo(),
      viaje: viajeActual,
      detalle,
    });
    setEnviandoSolicitud(true);
    setErrorSolicitud(null);
    setTicketEnviado(null);
    try {
      const respuesta = await servicios.registrarTicket({
        nombre: usuario?.nombre?.trim() || 'Usuario de Ruta Compartida',
        email: usuario?.email?.trim() || '',
        tipo: tipoTicketDesdeMotivo(motivo),
        asunto: asunto.slice(0, 120),
        descripcion: cuerpo,
        origen: 'mobile',
      });
      setTicketEnviado(respuesta.id || 'Registrada');
      setDetalle('');
    } catch (cause) {
      setErrorSolicitud(
        cause instanceof Error
          ? cause.message
          : 'No pudimos registrar tu solicitud. Intentá nuevamente.',
      );
    } finally {
      setEnviandoSolicitud(false);
    }
  }, [detalle, enviandoSolicitud, motivo, servicios, usuario, viajeActual]);

  const prepararReporte = useCallback(() => {
    setTicketEnviado(null);
    setErrorSolicitud(null);
    setMotivo('Problema con un viaje');
    setViajeSeleccionado(null);
  }, []);

  const prepararContacto = useCallback((motivoInicial?: MotivoSoporte) => {
    setTicketEnviado(null);
    setErrorSolicitud(null);
    if (motivoInicial) setMotivo(motivoInicial);
  }, []);

  const seleccionarMotivo = useCallback((siguiente: MotivoSoporte) => {
    setMotivo(siguiente);
    setTicketEnviado(null);
    setErrorSolicitud(null);
    if (siguiente === 'Problema con un viaje') setViajeSeleccionado(null);
  }, []);

  const cambiarDetalle = useCallback((valor: string) => {
    setDetalle(valor);
    setTicketEnviado(null);
    setErrorSolicitud(null);
  }, []);

  const seleccionarViaje = useCallback((seleccion: string) => {
    setViajeSeleccionado(seleccion);
    setMotivo('Problema con un viaje');
    setTicketEnviado(null);
    setErrorSolicitud(null);
  }, []);

  return {
    motivo,
    detalle,
    viajes,
    viajeSeleccionado,
    viajeActual,
    cargandoViajes,
    errorViajes,
    enviandoSolicitud,
    ticketEnviado,
    errorSolicitud,
    cargarViajes,
    contactar,
    prepararReporte,
    prepararContacto,
    seleccionarMotivo,
    cambiarDetalle,
    seleccionarViaje,
  };
}
