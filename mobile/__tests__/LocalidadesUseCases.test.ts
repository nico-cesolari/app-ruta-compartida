// Archivo: mobile/__tests__/LocalidadesUseCases.test.ts
import { ObtenerLocalidadesRecientes, RegistrarLocalidadReciente } from '../src/modules/localidades';
import type { LocalidadArgentina, LocalidadRecienteRepository } from '../src/modules/localidades';

const localidad: LocalidadArgentina = {
  id: 'villa-maria',
  nombre: 'Villa María',
  provincia: 'Córdoba',
  etiqueta: 'Villa María, Córdoba',
  latitud: -32.4075,
  longitud: -63.2402,
};

function crearRepositorio(): jest.Mocked<LocalidadRecienteRepository> {
  return {
    listar: jest.fn().mockResolvedValue([localidad]),
    guardar: jest.fn().mockResolvedValue([localidad]),
  };
}

describe('módulo Localidades', () => {
  it('recupera las localidades recientes por el contrato del repositorio', async () => {
    const repo = crearRepositorio();
    await expect(new ObtenerLocalidadesRecientes(repo).ejecutar()).resolves.toEqual([localidad]);
    expect(repo.listar).toHaveBeenCalledTimes(1);
  });

  it('registra una localidad y devuelve la lista actualizada', async () => {
    const repo = crearRepositorio();
    await expect(new RegistrarLocalidadReciente(repo).ejecutar(localidad)).resolves.toEqual([localidad]);
    expect(repo.guardar).toHaveBeenCalledWith(localidad);
  });
});
