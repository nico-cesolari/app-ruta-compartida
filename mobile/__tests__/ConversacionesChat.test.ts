// Archivo: mobile/__tests__/ConversacionesChat.test.ts
import { ObtenerConversacionesChatUseCase } from '../src/modules/mensajeria/application/ObtenerConversacionesChat';
import type { ConversacionesChatRepository } from '../src/modules/mensajeria/domain/ConversacionesChat';

describe('ObtenerConversacionesChatUseCase', () => {
  it('filtra cuentas de prueba y ordena ambas listas por actividad reciente', async () => {
    const repo: jest.Mocked<ConversacionesChatRepository> = {
      listarViajes: jest.fn().mockResolvedValue([
        { id: 'vieja', viajeId: 'v1', pasajeroId: 'p', conductorId: 'c', fechaSalida: '2026-11-01T10:00:00Z', origen: 'A', destino: 'B', nombreOtro: 'Ana', mensajesNoLeidos: 0 },
        { id: 'nueva', viajeId: 'v2', pasajeroId: 'p', conductorId: 'c', fechaSalida: '2026-11-02T10:00:00Z', origen: 'B', destino: 'C', nombreOtro: 'Luis', ultimoMensajeFecha: '2026-11-02T11:00:00Z', mensajesNoLeidos: 1 },
        { id: 'demo', viajeId: 'v3', pasajeroId: 'p', conductorId: 'c', fechaSalida: '2026-11-03T10:00:00Z', origen: 'A', destino: 'C', nombreOtro: 'Cuenta demo', mensajesNoLeidos: 0 },
      ]),
      listarAmigos: jest.fn().mockResolvedValue([
        { id: 'amigo-viejo', usuario1Id: 'a', usuario2Id: 'b', otroUsuarioId: 'b', nombreOtro: 'Sofi', emailOtro: 'sofi@example.com', mensajesNoLeidos: 0 },
        { id: 'amigo-nuevo', usuario1Id: 'a', usuario2Id: 'c', otroUsuarioId: 'c', nombreOtro: 'Juan', emailOtro: 'juan@example.com', ultimoMensajeFecha: '2026-11-03T11:00:00Z', mensajesNoLeidos: 0 },
        { id: 'amigo-test', usuario1Id: 'a', usuario2Id: 'd', otroUsuarioId: 'd', nombreOtro: 'Usuario', emailOtro: 'test@example.com', mensajesNoLeidos: 0 },
      ]),
    };

    const resultado = await new ObtenerConversacionesChatUseCase(repo).ejecutar();
    expect(resultado.viajes.map(item => item.id)).toEqual(['nueva', 'vieja']);
    expect(resultado.amigos.map(item => item.id)).toEqual(['amigo-nuevo', 'amigo-viejo']);
  });
});
