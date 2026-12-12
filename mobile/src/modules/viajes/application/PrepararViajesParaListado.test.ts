// Archivo: mobile/src/modules/viajes/application/PrepararViajesParaListado.test.ts
import type { Ride } from '../domain/Ride';
import { prepararViajesParaListado } from './PrepararViajesParaListado';

function viaje(id: string, cambios: Partial<Ride> = {}): Ride {
  return {
    id,
    conductor: 'Conductor',
    origen: 'Villa María',
    destino: 'Córdoba',
    salida: '10:00',
    fechaSalidaISO: '2026-01-15T13:00:00.000Z',
    asientosLibres: 2,
    precio: 1000,
    aceptaPaquetes: false,
    valoracion: 4,
    ...cambios,
  };
}

describe('prepararViajesParaListado', () => {
  it('recomienda el mejor equilibrio entre precio, reputación y disponibilidad', () => {
    const entrada = [
      viaje('barato', {
        precio: 500, valoracion: 3.4, asientosLibres: 1,
        conductorVerificado: false, conductorViajes: 0,
      }),
      viaje('equilibrado', {
        precio: 1000, valoracion: 4.8, asientosLibres: 4,
        conductorVerificado: true, conductorViajes: 18,
      }),
      viaje('caro', {
        precio: 1500, valoracion: 4.9, asientosLibres: 2,
        conductorVerificado: true, conductorViajes: 20,
      }),
    ];

    expect(prepararViajesParaListado(entrada, 'recomendado').map(item => item.id))
      .toEqual(['equilibrado', 'caro', 'barato']);
    expect(entrada.map(item => item.id)).toEqual(['barato', 'equilibrado', 'caro']);
  });

  it('no compara importes de monedas diferentes como si fueran equivalentes', () => {
    const entrada = [
      viaje('usd', {
        precio: 100, monedaCodigo: 'USD', valoracion: 5,
        asientosLibres: 4, conductorVerificado: true, conductorViajes: 20,
      }),
      viaje('ars', {
        precio: 10000, monedaCodigo: 'ARS', valoracion: 5,
        asientosLibres: 4, conductorVerificado: true, conductorViajes: 20,
      }),
    ];

    // Cada moneda tiene un único importe: el factor precio queda neutral para ambas.
    expect(prepararViajesParaListado(entrada, 'recomendado').map(item => item.id))
      .toEqual(['ars', 'usd']);
  });

  it('trata datos faltantes como neutrales y desempata por ID', () => {
    const entrada = [
      viaje('z', { precio: 1000, valoracion: 0, asientosLibres: Number.NaN }),
      viaje('a', { precio: 1000, valoracion: 0, asientosLibres: Number.NaN }),
    ];

    expect(prepararViajesParaListado(entrada, 'recomendado').map(item => item.id))
      .toEqual(['a', 'z']);
  });

  it('mantiene el ordenamiento estable si todos los precios son iguales', () => {
    const entrada = [
      viaje('b', { precio: 1000, valoracion: 4 }),
      viaje('a', { precio: 1000, valoracion: 4 }),
    ];
    expect(prepararViajesParaListado(entrada, 'recomendado').map(item => item.id))
      .toEqual(['a', 'b']);
  });

  it('ordena por precio sin mutar la colección original', () => {
    const entrada = [viaje('b', { precio: 2000 }), viaje('a', { precio: 500 })];
    expect(prepararViajesParaListado(entrada, 'precio').map(item => item.id)).toEqual(['a', 'b']);
    expect(entrada.map(item => item.id)).toEqual(['b', 'a']);
  });

  it('mantiene los precios inválidos al final también en orden descendente', () => {
    const entrada = [
      viaje('sin-precio', { precio: Number.NaN }),
      viaje('caro', { precio: 3000 }),
      viaje('barato', { precio: 500 }),
    ];
    expect(prepararViajesParaListado(entrada, 'precio', 'asc').map(item => item.id))
      .toEqual(['barato', 'caro', 'sin-precio']);
    expect(prepararViajesParaListado(entrada, 'precio', 'desc').map(item => item.id))
      .toEqual(['caro', 'barato', 'sin-precio']);
  });

  it('ubica fechas inválidas al final sin importar el sentido', () => {
    const entrada = [
      viaje('sin-fecha', { fechaSalidaISO: 'no-es-fecha' }),
      viaje('posterior', { fechaSalidaISO: '2026-01-16T13:00:00.000Z' }),
      viaje('anterior', { fechaSalidaISO: '2026-01-14T13:00:00.000Z' }),
    ];
    expect(prepararViajesParaListado(entrada, 'salida').map(item => item.id))
      .toEqual(['anterior', 'posterior', 'sin-fecha']);
    expect(prepararViajesParaListado(entrada, 'salida', 'desc').map(item => item.id))
      .toEqual(['posterior', 'anterior', 'sin-fecha']);
  });

  it('usa el identificador como desempate determinista', () => {
    const entrada = [viaje('z', { precio: 1000 }), viaje('a', { precio: 1000 })];
    expect(prepararViajesParaListado(entrada, 'precio').map(item => item.id)).toEqual(['a', 'z']);
  });
});
