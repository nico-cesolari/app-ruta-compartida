// Archivo: mobile/src/presentation/utils/tourInicial.ts
/** Define el recorrido inicial según el área principal disponible para la cuenta. */
import type { TabId } from '../navigation/BarraPestanas';

export interface PasoTourInicial {
  pestana: TabId;
  titulo: string;
  descripcion: string;
}

export interface RectanguloTourInicial {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const CLAVE_TOUR_INICIAL_COMPLETADO = '@ruta-compartida/tour-inicial-completado-v1';

/** El segundo acceso cambia según el rol que la persona esté usando en ese momento. */
export function crearPasosTourInicial(esConductor: boolean): PasoTourInicial[] {
  return [
    {
      pestana: 'home',
      titulo: 'Encontrá tu próximo viaje',
      descripcion: 'En Viajes podés indicar origen, destino y fecha, comparar recorridos y descubrir nuevas opciones. Si sos conductor, también podés iniciar una publicación desde acá.',
    },
    {
      pestana: esConductor ? 'mis-viajes' : 'reservas',
      titulo: esConductor ? 'Organizá tus viajes' : 'Tené tus reservas al día',
      descripcion: esConductor
        ? 'En Mis viajes administrás tus publicaciones, revisás las solicitudes recibidas y seguís cada recorrido.'
        : 'En Reservas consultás tus solicitudes, confirmaciones, pagos y el seguimiento de cada recorrido.',
    },
    {
      pestana: 'mensajes',
      titulo: 'Coordiná desde Mensajes',
      descripcion: 'Mantené el contacto con pasajeros y conductores, coordiná puntos de encuentro y consultá todas tus conversaciones en un solo lugar.',
    },
    {
      pestana: 'perfil',
      titulo: 'Configurá tu cuenta',
      descripcion: 'Desde Perfil editás tus datos, administrás tus preferencias y configurás tu cuenta.',
    },
  ];
}
