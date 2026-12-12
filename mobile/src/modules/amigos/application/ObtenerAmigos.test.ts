// Archivo: mobile/src/modules/amigos/application/ObtenerAmigos.test.ts
import type { AmigosRepository } from '../domain/AmigosRepository';
import type { Amigo } from '../domain/Amistad';
import { ObtenerAmigosUseCase } from './ObtenerAmigos';

describe('ObtenerAmigosUseCase', () => {
  it('conserva todos los contactos devueltos por el backend', async () => {
    const amigos: Amigo[] = [
      { id: '1', nombre: 'Ana', email: 'ana@example.com', mensajesNoLeidos: 0 },
      { id: '2', nombre: 'Usuario demo', email: 'demo@example.com', mensajesNoLeidos: 0 },
      { id: '3', nombre: 'Test User', email: 'test@example.com', mensajesNoLeidos: 0 },
    ];
    const repositorio = {
      listarAmigos: jest.fn().mockResolvedValue(amigos),
    } as unknown as AmigosRepository;

    await expect(new ObtenerAmigosUseCase(repositorio).ejecutar()).resolves.toEqual(amigos);
    expect(repositorio.listarAmigos).toHaveBeenCalledTimes(1);
  });
});
