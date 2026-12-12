// Archivo: mobile/__tests__/ObtenerConversacionesChat.test.ts
import { ObtenerConversacionesChatUseCase } from '../src/modules/mensajeria/application/ObtenerConversacionesChat';
import type { ConversacionesChatRepository } from '../src/modules/mensajeria/domain/ConversacionesChat';

describe('ObtenerConversacionesChatUseCase', () => {
  it('no oculta conversaciones reales por nombres que contienen demo, prueba o test', async () => {
    const repositorio: ConversacionesChatRepository = {
      listarViajes: jest.fn().mockResolvedValue([
        {
          id: 'chat-1', viajeId: 'viaje-1', pasajeroId: 'p1', conductorId: 'c1',
          fechaSalida: '2026-11-25T10:00:00-03:00', origen: 'Villa María',
          destino: 'Córdoba', nombreOtro: 'Juan Test', mensajesNoLeidos: 0,
        },
        {
          id: 'chat-2', viajeId: 'viaje-2', pasajeroId: 'p2', conductorId: 'c2',
          fechaSalida: '2026-11-26T10:00:00-03:00', origen: 'Prueba',
          destino: 'Leones', nombreOtro: 'María', mensajesNoLeidos: 0,
        },
      ]),
      listarAmigos: jest.fn().mockResolvedValue([
        {
          id: 'amigo-1', usuario1Id: 'u1', usuario2Id: 'u2', otroUsuarioId: 'u2',
          nombreOtro: 'Ana Demo', emailOtro: 'ana@example.com', mensajesNoLeidos: 0,
        },
        {
          id: 'amigo-2', usuario1Id: 'u1', usuario2Id: 'u3', otroUsuarioId: 'u3',
          nombreOtro: 'Pedro', emailOtro: 'test@example.com', mensajesNoLeidos: 0,
        },
      ]),
    };

    const resultado = await new ObtenerConversacionesChatUseCase(repositorio).ejecutar();

    expect(resultado.viajes.map(item => item.id).sort()).toEqual(['chat-1', 'chat-2']);
    expect(resultado.amigos.map(item => item.id).sort()).toEqual(['amigo-1', 'amigo-2']);
  });
});
