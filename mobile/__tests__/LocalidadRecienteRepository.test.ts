/**
 * Archivo: mobile/__tests__/LocalidadRecienteRepository.test.ts
 * Responsabilidad: Verifica el comportamiento de «localidad reciente repository.test».
 * Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
 * Principio SOLID: SRP: un escenario observable por prueba.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import { LocalidadRecienteRepositoryImpl } from '../src/data/repositories/LocalidadRecienteRepositoryImpl';
import type { KeyValueStorage } from '../src/core/storage/KeyValueStorage';
import type { LocalidadArgentina } from '../src/domain/entities/LocalidadArgentina';

function crearAlmacenamientoInicial(valores: Record<string, string> = {}) {
  const guardados = new Map(Object.entries(valores));
  const almacenamiento: KeyValueStorage = {
    get: async clave => guardados.get(clave) ?? null,
    set: async (clave, valor) => { guardados.set(clave, valor); },
    remove: async clave => { guardados.delete(clave); },
  };
  return { almacenamiento, guardados };
}

function localidad(indice: number): LocalidadArgentina {
  return {
    id: `localidad-${indice}`,
    nombre: `Ciudad ${indice}`,
    provincia: 'Córdoba',
    etiqueta: `Ciudad ${indice}, Córdoba`,
  };
}

describe('LocalidadRecienteRepositoryImpl', () => {
  it('guarda una selección y la devuelve desde el almacenamiento persistente', async () => {
    const { almacenamiento } = crearAlmacenamientoInicial();
    const repositorio = new LocalidadRecienteRepositoryImpl(almacenamiento);

    const recientes = await repositorio.guardar(localidad(1));

    expect(recientes).toEqual([localidad(1)]);
    await expect(repositorio.listar()).resolves.toEqual([localidad(1)]);
  });

  it('sube la localidad repetida al principio sin duplicarla', async () => {
    const { almacenamiento } = crearAlmacenamientoInicial();
    const repositorio = new LocalidadRecienteRepositoryImpl(almacenamiento);

    await repositorio.guardar(localidad(1));
    await repositorio.guardar(localidad(2));
    const recientes = await repositorio.guardar(localidad(1));

    expect(recientes.map(item => item.id)).toEqual(['localidad-1', 'localidad-2']);
  });

  it('no pierde selecciones cuando dos escrituras llegan al mismo tiempo', async () => {
    const { almacenamiento } = crearAlmacenamientoInicial();
    const repositorio = new LocalidadRecienteRepositoryImpl(almacenamiento);

    await Promise.all([
      repositorio.guardar(localidad(1)),
      repositorio.guardar(localidad(2)),
    ]);

    await expect(repositorio.listar()).resolves.toEqual([localidad(2), localidad(1)]);
  });

  it('mantiene como máximo ocho localidades', async () => {
    const { almacenamiento } = crearAlmacenamientoInicial();
    const repositorio = new LocalidadRecienteRepositoryImpl(almacenamiento);

    for (let indice = 1; indice <= 10; indice += 1) {
      await repositorio.guardar(localidad(indice));
    }

    const recientes = await repositorio.listar();
    expect(recientes).toHaveLength(8);
    expect(recientes[0].id).toBe('localidad-10');
    expect(recientes[7].id).toBe('localidad-3');
  });

  it('ignora JSON inválido sin romper la pantalla', async () => {
    const { almacenamiento } = crearAlmacenamientoInicial({ 'localidades-recientes': '{invalido' });
    const repositorio = new LocalidadRecienteRepositoryImpl(almacenamiento);

    await expect(repositorio.listar()).resolves.toEqual([]);
  });
});
