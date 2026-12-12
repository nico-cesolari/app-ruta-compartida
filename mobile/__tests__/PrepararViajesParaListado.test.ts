// Archivo: mobile/__tests__/PrepararViajesParaListado.test.ts
import type { Ride } from '../src/modules/viajes';
import { prepararViajesParaListado } from '../src/modules/viajes';

function viaje(
  id: string,
  salida: string,
  precio: number,
  valoracion: number,
  asientosLibres = 2,
): Ride {
  return {
    id,
    conductor: 'Conductor',
    origen: 'Villa María',
    destino: 'Córdoba',
    salida,
    fechaSalidaISO: salida,
    asientosLibres,
    precio,
    aceptaPaquetes: false,
    valoracion,
  };
}

describe('prepararViajesParaListado', () => {
  const viajes = [
    viaje('tarde', '2026-11-01T15:00:00-03:00', 9000, 4.9),
    viaje('temprano', '2026-11-01T10:00:00-03:00', 5000, 4.5),
    viaje('barato', '2026-11-01T12:00:00-03:00', 3000, 4.7),
    viaje('completo', '2026-11-01T11:00:00-03:00', 1000, 5, 0),
    viaje('pasado', '2026-11-01T08:00:00-03:00', 1000, 5),
  ];

  it('conserva todos los viajes recibidos y solo cambia su orden', () => {
    const resultado = prepararViajesParaListado(viajes, 'salida', 'asc');
    expect(resultado.map(item => item.id))
      .toEqual(['pasado', 'temprano', 'completo', 'barato', 'tarde']);
    expect(resultado).toHaveLength(viajes.length);
    expect(viajes.map(item => item.id))
      .toEqual(['tarde', 'temprano', 'barato', 'completo', 'pasado']);
  });

  it('ordena por precio ascendente o descendente', () => {
    expect(prepararViajesParaListado(viajes, 'precio', 'asc').map(item => item.id))
      .toEqual(['completo', 'pasado', 'barato', 'temprano', 'tarde']);
    expect(prepararViajesParaListado(viajes, 'precio', 'desc').map(item => item.id))
      .toEqual(['tarde', 'temprano', 'barato', 'completo', 'pasado']);
  });

  it('ordena por valoración sin alterar los datos originales', () => {
    expect(prepararViajesParaListado(viajes, 'valoracion', 'desc').map(item => item.id))
      .toEqual(['completo', 'pasado', 'tarde', 'barato', 'temprano']);
    expect(viajes.map(item => item.id)).toEqual(['tarde', 'temprano', 'barato', 'completo', 'pasado']);
  });

  it('ubica fechas inválidas al final cuando el criterio es salida', () => {
    const invalido = viaje('invalido', 'fecha-desconocida', 2500, 4.5);
    const valido = viaje('valido', '2026-11-01T13:00:00-03:00', 2500, 4.5);
    expect(prepararViajesParaListado([invalido, valido], 'salida').map(item => item.id))
      .toEqual(['valido', 'invalido']);
  });

  it('coloca valores numéricos no finitos al final del orden', () => {
    const incompletos = [
      viaje('sin-precio', '2026-11-01T13:00:00-03:00', Number.NaN, 4.2),
      viaje('caro', '2026-11-01T13:00:00-03:00', 8000, 4.2),
      viaje('barato', '2026-11-01T13:00:00-03:00', 3000, 4.2),
    ];
    expect(prepararViajesParaListado(incompletos, 'precio', 'asc').map(item => item.id))
      .toEqual(['barato', 'caro', 'sin-precio']);
  });

  it('desempata por identificador para producir un orden determinista', () => {
    const empatados = [
      viaje('zeta', '2026-11-01T13:00:00-03:00', 5000, 4.5),
      viaje('alfa', '2026-11-01T13:00:00-03:00', 5000, 4.5),
    ];
    expect(prepararViajesParaListado(empatados, 'precio', 'asc').map(item => item.id))
      .toEqual(['alfa', 'zeta']);
  });
});
