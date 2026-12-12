// Archivo: mobile/src/modules/mensajeria/index.ts
export type { TipoConversacionChat } from './domain/TipoConversacion';
export { interpretarEventoChatSocket } from './application/InterpretarEventoChatSocket';
export type { EventoChatSocket } from './application/InterpretarEventoChatSocket';
export { useChatEnTiempoReal } from './presentation/useChatEnTiempoReal';
export type { ServiciosChatEnTiempoReal } from './presentation/useChatEnTiempoReal';

export type { ConversacionViaje, ConversacionAmigo, ResultadoConversacionesChat, ConversacionesChatRepository } from './domain/ConversacionesChat';
export { ObtenerConversacionesChatUseCase } from './application/ObtenerConversacionesChat';

/** Adaptador HTTP del módulo para la raíz de composición. */
export { ConversacionesChatRepositoryHttp } from './data/ConversacionesChatRepositoryHttp';
export { combinarMensajesChat, agregarPaginaAnteriorMensajesChat } from './application/CombinarMensajesChat';
