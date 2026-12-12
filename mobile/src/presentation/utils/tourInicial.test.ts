// Archivo: mobile/src/presentation/utils/tourInicial.test.ts
import { crearPasosTourInicial } from './tourInicial';

describe('crearPasosTourInicial', () => {
  it('presenta Reservas a una persona que usa la app como pasajera', () => {
    const pasos = crearPasosTourInicial(false);

    expect(pasos.map(paso => paso.pestana)).toEqual([
      'home', 'reservas', 'mensajes', 'perfil',
    ]);
    expect(pasos[1].titulo).toBe('Tené tus reservas al día');
  });

  it('presenta Mis viajes a una persona que usa la app como conductora', () => {
    const pasos = crearPasosTourInicial(true);

    expect(pasos.map(paso => paso.pestana)).toEqual([
      'home', 'mis-viajes', 'mensajes', 'atajos',
    ]);
    expect(pasos[1].titulo).toBe('Organizá tus viajes');
    expect(pasos[3].titulo).toBe('Todo a mano en Tus atajos');
  });

  it('explica las cuatro áreas principales sin duplicar destinos', () => {
    const pasos = crearPasosTourInicial(false);

    expect(pasos).toHaveLength(4);
    expect(new Set(pasos.map(paso => paso.pestana)).size).toBe(4);
    expect(pasos.every(paso => paso.titulo.length > 0 && paso.descripcion.length > 30)).toBe(true);
  });
});
