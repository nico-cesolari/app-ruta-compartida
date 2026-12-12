// Archivo: mobile/src/modules/reservas/presentation/hooks/useCompartirComprobanteReserva.ts
import { useCallback, useEffect, useRef } from 'react';
import type { SolicitudDto } from '../../data/dto/ReservasDtos';
import type { ViajeDto } from '../../../viajes';
import { construirHtmlComprobanteReserva } from '../../application/ConstruirHtmlComprobanteReserva';
import { formatearFechaHoraReserva } from '../../application/FormatearFechaHoraReserva';
import { formatearImporte } from '../../../../core/utils/moneda';

interface OpcionesCompartirComprobante {
  detallesViajes: Record<string, ViajeDto>;
  imprimirArchivo: (html: string) => Promise<{ uri: string; numberOfPages?: number }>;
  compartirDisponible: () => Promise<boolean>;
  imprimir: (html: string) => Promise<unknown>;
  compartir: (uri: string, opciones: {
    mimeType: string;
    UTI: string;
    dialogTitle: string;
  }) => Promise<unknown>;
  mostrarFeedback: (titulo: string, mensaje: string) => void;
}

/** Genera y comparte el comprobante PDF sin mezclar la lógica documental con la pantalla. */
export function useCompartirComprobanteReserva({
  detallesViajes,
  imprimirArchivo,
  compartirDisponible,
  imprimir,
  compartir,
  mostrarFeedback,
}: OpcionesCompartirComprobante) {
  const montadoRef = useRef(true);
  useEffect(() => {
    montadoRef.current = true;
    return () => { montadoRef.current = false; };
  }, []);

  const compartirSolicitudComoPdf = useCallback(async (solicitud: SolicitudDto) => {
    try {
      const viaje = detallesViajes[solicitud.viaje_id];
      const precioInformado = Number(solicitud.precio_por_asiento ?? viaje?.precio_por_asiento);
      // El comprobante conserva la moneda histórica del viaje; ARS solo cubre
      // registros antiguos que todavía no almacenaban el código ISO.
      const codigoMoneda = viaje?.moneda_codigo || 'ARS';
      const precioTexto = Number.isFinite(precioInformado)
        ? formatearImporte(precioInformado, codigoMoneda)
        : 'A coordinar';
      const pasajeros = solicitud.pasajeros?.length
        ? solicitud.pasajeros
        : [{
          nombre_completo: solicitud.pasajero_nombre || 'Pasajero',
          nombre: solicitud.pasajero_nombre || 'Pasajero',
          apellido: '',
        }];
      const extras = [
        solicitud.viaja_con_mascota ? {
          etiqueta: 'Mascotas',
          valor: Number(solicitud.cantidad_mascotas ?? 1) + ' · ' + (solicitud.detalle_mascotas || 'Sin detalle'),
        } : null,
        solicitud.viaja_con_bebe ? {
          etiqueta: 'Bebés',
          valor: Number(solicitud.cantidad_bebes ?? 1) + ' · ' + (solicitud.detalle_bebes || 'Sin detalle')
            + (solicitud.confirmo_condiciones_bebe ? ' · Sillita coordinada' : ''),
        } : null,
        viaje?.vehiculo_patente ? { etiqueta: 'Patente', valor: viaje.vehiculo_patente } : null,
        viaje?.descripcion ? {
          etiqueta: 'Información del viaje',
          valor: String(viaje.descripcion).slice(0, 180),
        } : null,
      ].filter((extra): extra is { etiqueta: string; valor: string } => extra !== null);
      const fechaSalida = formatearFechaHoraReserva(solicitud.fecha_salida || viaje?.fecha_salida) || 'A confirmar';
      const fechaSolicitud = formatearFechaHoraReserva(solicitud.creado) || 'No disponible';
      const html = construirHtmlComprobanteReserva({
        id: solicitud.id,
        origen: solicitud.origen || viaje?.origen || 'Origen',
        destino: solicitud.destino || viaje?.destino || 'Destino',
        estado: solicitud.estado.charAt(0).toUpperCase() + solicitud.estado.slice(1),
        fechaSalida,
        fechaSolicitud,
        conductor: viaje?.conductor_nombre || solicitud.conductor_nombre || 'A confirmar',
        asientos: Number(solicitud.cantidad_asientos) || 0,
        vehiculo: [
          viaje?.vehiculo_marca_modelo,
          viaje?.vehiculo_color,
          viaje?.vehiculo_anio,
        ].filter(Boolean).join(' · ') || 'A confirmar',
        puntoEncuentro: solicitud.punto_encuentro || 'A coordinar',
        metodoPago: solicitud.metodo_pago || 'A coordinar',
        pasajeros: pasajeros.map(pasajero => ({
          nombre: pasajero.nombre_completo
            || [pasajero.nombre, pasajero.apellido].filter(Boolean).join(' ')
            || 'Pasajero',
          importe: precioTexto,
        })),
        extras,
      });
      const archivo = await imprimirArchivo(html);
      if (typeof archivo.numberOfPages === 'number' && archivo.numberOfPages !== pasajeros.length) {
        throw new Error(
          `Se generaron ${archivo.numberOfPages} páginas para ${pasajeros.length} pasajeros. Se canceló el envío para evitar comprobantes incompletos.`,
        );
      }
      if (!montadoRef.current) return;
      if (!await compartirDisponible()) {
        await imprimir(html);
        return;
      }
      if (!montadoRef.current) return;
      await compartir(archivo.uri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: pasajeros.length === 1 ? 'Compartir comprobante de reserva' : 'Compartir comprobantes individuales',
      });
    } catch (error) {
      if (montadoRef.current) mostrarFeedback('No se pudo generar el PDF', error instanceof Error ? error.message : 'Intentá nuevamente.');
    }
  }, [
    compartir, compartirDisponible, detallesViajes, imprimir, imprimirArchivo, mostrarFeedback,
  ]);

  return { compartirSolicitudComoPdf };
}
