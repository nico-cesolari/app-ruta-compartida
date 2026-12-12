// Archivo: mobile/src/modules/mensajeria/application/ObtenerConversacionesChat.ts
import type {
  ConversacionAmigo,
  ConversacionViaje,
  ResultadoConversacionesChat,
  ConversacionesChatRepository,
} from '../domain/ConversacionesChat';

function fechaActividad(valor?: string | null): number {
  if (!valor) return 0;
  const timestamp = Date.parse(valor);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

/** Recupera, limpia y ordena los índices por su actividad más reciente. */
export class ObtenerConversacionesChatUseCase {
  constructor(private readonly repositorio: ConversacionesChatRepository) {}

  async ejecutar(): Promise<ResultadoConversacionesChat> {
    const [viajes, amigos] = await Promise.all([
      this.repositorio.listarViajes(),
      this.repositorio.listarAmigos(),
    ]);

    // Los nombres y localidades son datos de usuario, nunca indicadores de datos demo.
    // No se ocultan conversaciones reales por palabras que puedan aparecer en esos campos.
    const viajesVisibles: ConversacionViaje[] = [...viajes]
      .sort((a, b) => fechaActividad(b.ultimoMensajeFecha || b.fechaSalida)
        - fechaActividad(a.ultimoMensajeFecha || a.fechaSalida));

    const amigosVisibles: ConversacionAmigo[] = [...amigos]
      .sort((a, b) => fechaActividad(b.ultimoMensajeFecha) - fechaActividad(a.ultimoMensajeFecha));

    return { viajes: viajesVisibles, amigos: amigosVisibles };
  }
}
