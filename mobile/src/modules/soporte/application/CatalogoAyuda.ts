// Archivo: mobile/src/modules/soporte/application/CatalogoAyuda.ts
import type { MotivoSoporte, PreguntaFrecuente } from '../domain/AyudaSoporte';
import type { TipoTicketSoporte } from '../domain/TicketSoporte';

export const PREGUNTAS: PreguntaFrecuente[] = [
  {
    id: 'reserva',
    tema: 'Reservas',
    pregunta: '¿Cómo sé si mi reserva fue aceptada?',
    respuesta: 'Entrá en Reservas para ver el estado. Una solicitud pendiente todavía necesita la respuesta del conductor.',
  },
  {
    id: 'cancelacion',
    tema: 'Reservas',
    pregunta: '¿Qué hago si el conductor no se presenta?',
    respuesta: 'Abrí Ayuda y soporte, elegí “Reportar un problema con un viaje” y seleccioná el recorrido para incluir sus datos en el reclamo.',
  },
  {
    id: 'pago',
    tema: 'Pagos',
    pregunta: '¿Qué hago si veo un cobro que no reconozco?',
    respuesta: 'No compartas claves ni códigos de verificación. Seleccioná el motivo “Pago” al contactar a soporte y adjuntá el importe y la fecha si los tenés.',
  },
  {
    id: 'cuenta',
    tema: 'Cuenta',
    pregunta: '¿Cómo actualizo mis datos?',
    respuesta: 'Desde Perfil podés abrir Editar perfil o Configuración. Si perdiste el acceso, usá la recuperación de contraseña en el ingreso.',
  },
  {
    id: 'seguridad',
    tema: 'Seguridad',
    pregunta: '¿Qué hago ante un problema de seguridad?',
    respuesta: 'Buscá un lugar seguro y contactá a los servicios de emergencia si existe peligro inmediato. Para informar el incidente a la app, elegí “Seguridad” en Contactar a soporte.',
  },
  {
    id: 'paquetes',
    tema: 'Envíos',
    pregunta: '¿Dónde consulto un envío?',
    respuesta: 'Abrí la sección de paquetes para revisar su estado. Para reclamar, elegí “Problema con un viaje” o “Pago”, según corresponda.',
  },
];

export const MOTIVOS: {
  etiqueta: MotivoSoporte;
  icono: 'map' | 'credit-card' | 'user' | 'shield' | 'message-circle';
}[] = [
  { etiqueta: 'Problema con un viaje', icono: 'map' },
  { etiqueta: 'Pago', icono: 'credit-card' },
  { etiqueta: 'Cuenta', icono: 'user' },
  { etiqueta: 'Seguridad', icono: 'shield' },
  { etiqueta: 'Problema técnico', icono: 'message-circle' },
  { etiqueta: 'Reclamo', icono: 'shield' },
  { etiqueta: 'Solicitud de mejora', icono: 'message-circle' },
  { etiqueta: 'Sugerencia', icono: 'message-circle' },
];

export function fechaLegible(valor?: string | null): string {
  if (!valor) return 'Fecha a confirmar';
  const fechaTexto = valor.slice(0, 10);
  const fecha = new Date(/^\d{4}-\d{2}-\d{2}$/.test(fechaTexto) ? fechaTexto + 'T12:00:00' : valor);
  if (Number.isNaN(fecha.getTime())) return 'Fecha a confirmar';
  return fecha.toLocaleDateString('es-AR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const TIPO_POR_MOTIVO: Record<MotivoSoporte, TipoTicketSoporte> = {
  'Problema con un viaje': 'viaje',
  Pago: 'pago',
  Cuenta: 'cuenta',
  Seguridad: 'seguridad',
  Sugerencia: 'mejora',
  'Solicitud de mejora': 'mejora',
  Reclamo: 'reclamo',
  'Problema técnico': 'problema',
};

export function tipoTicketDesdeMotivo(motivo: MotivoSoporte): TipoTicketSoporte {
  return TIPO_POR_MOTIVO[motivo];
}
