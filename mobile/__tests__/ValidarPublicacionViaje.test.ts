// Archivo: mobile/__tests__/ValidarPublicacionViaje.test.ts
import {
  calcularReferenciaPrecio,
  mismaRutaPublicacion,
  validarCondicionesPublicacion,
  validarPrecioPublicacion,
  validarPublicacionCompleta,
  validarRutaPublicacion,
} from '../src/presentation/utils/ValidarPublicacionViaje';

const bellVille = {
  id: 'bell-ville',
  nombre: 'Bell Ville',
  provincia: 'Córdoba',
  etiqueta: 'Bell Ville, Córdoba',
  latitud: -32.6259,
  longitud: -62.6887,
};

const villaMaria = {
  id: 'villa-maria',
  nombre: 'Villa María',
  provincia: 'Córdoba',
  etiqueta: 'Villa María, Córdoba',
  latitud: -32.4075,
  longitud: -63.2402,
};

const datosRutaValidos = {
  fechaDia: '2099-11-05',
  horaSalida: '18:30',
  origenTipo: 'lugar' as const,
  destinoTipo: 'lugar' as const,
  origenLocalidad: bellVille,
  destinoLocalidad: villaMaria,
  origenEvento: null,
  destinoEvento: null,
};

describe('reglas de publicación de viajes', () => {
  it('acepta una ruta entre localidades distintas', () => {
    expect(validarRutaPublicacion(datosRutaValidos)).toEqual({});
    expect(mismaRutaPublicacion(datosRutaValidos)).toBe(false);
  });

  it('rechaza fechas anteriores al día actual en Argentina', () => {
    const errores = validarRutaPublicacion(
      { ...datosRutaValidos, fechaDia: '2026-11-22' },
      new Date('2026-11-23T15:00:00.000Z'),
    );
    expect(errores.fecha).toMatch(/no puede ser anterior/i);
  });

  it('rechaza fechas imposibles y acepta el día actual argentino', () => {
    const ahora = new Date('2026-11-23T15:00:00.000Z');
    expect(validarRutaPublicacion(
      { ...datosRutaValidos, fechaDia: '2026-02-30' },
      ahora,
    ).fecha).toMatch(/no es válida/i);
    expect(validarRutaPublicacion(
      { ...datosRutaValidos, fechaDia: '2026-11-23' },
      ahora,
    )).toEqual({});
  });

  it('rechaza horarios pasados para hoy y permite horarios futuros', () => {
    const ahora = new Date('2026-11-23T15:00:00.000Z'); // 12:00 en Argentina.
    expect(validarRutaPublicacion({
      ...datosRutaValidos,
      fechaDia: '2026-11-23',
      horaSalida: '11:45',
    }, ahora).hora).toMatch(/posterior a la hora actual/i);
    expect(validarRutaPublicacion({
      ...datosRutaValidos,
      fechaDia: '2026-11-23',
      horaSalida: '12:15',
    }, ahora).hora).toBeUndefined();
  });

  it('rechaza la misma localidad como origen y destino', () => {
    const errores = validarRutaPublicacion({
      ...datosRutaValidos,
      destinoLocalidad: bellVille,
    });

    expect(errores.origen).toMatch(/deben ser distintos/i);
    expect(errores.destino).toMatch(/deben ser distintos/i);
  });

  it('valida fecha, formato de hora y selección confirmada de localidades', () => {
    const errores = validarRutaPublicacion({
      ...datosRutaValidos,
      fechaDia: '',
      horaSalida: '25:70',
      origenLocalidad: null,
    });

    expect(errores).toMatchObject({
      fecha: expect.any(String),
      hora: expect.any(String),
      origen: expect.any(String),
    });
  });

  it('valida la capacidad, el precio y los medios de pago', () => {
    expect(validarPrecioPublicacion({
      asientos: '0',
      precio: '-100',
      metodosPagoSeleccionados: [],
    })).toMatchObject({
      asientos: expect.any(String),
      precio: expect.any(String),
      pago: expect.any(String),
    });
  });

  it('exige explicar las condiciones cuando se aceptan mascotas o bebés', () => {
    expect(validarCondicionesPublicacion({
      aceptaMascotas: true,
      condicionesMascotas: ' ',
      aceptaBebes: true,
      condicionesBebes: 'ok',
    })).toMatchObject({
      mascotas: expect.any(String),
      bebes: expect.any(String),
    });
  });

  it('permite emojis junto con texto útil y rechaza emojis como única condición', () => {
    expect(validarCondicionesPublicacion({
      aceptaMascotas: true,
      condicionesMascotas: '🐶 perro con correa',
      aceptaBebes: true,
      condicionesBebes: 'Sillita infantil 👶',
    })).toEqual({});

    expect(validarCondicionesPublicacion({
      aceptaMascotas: true,
      condicionesMascotas: '🐶😺🚗',
      aceptaBebes: false,
      condicionesBebes: '',
    }).mascotas).toMatch(/3 letras o números/i);
  });

  it('combina las reglas de todos los pasos para la validación final', () => {
    const errores = validarPublicacionCompleta(
      { ...datosRutaValidos, fechaDia: '' },
      { asientos: '4', precio: '2500', metodosPagoSeleccionados: ['efectivo'] },
      {
        aceptaMascotas: true,
        condicionesMascotas: '',
        aceptaBebes: false,
        condicionesBebes: '',
      },
    );

    expect(errores).toMatchObject({
      fecha: expect.any(String),
      mascotas: expect.any(String),
    });
  });

  it('valida la precisión decimal declarada por la moneda', () => {
    expect(validarPrecioPublicacion({
      asientos: '4',
      precio: '12.34',
      monedaDecimales: 2,
      metodosPagoSeleccionados: ['efectivo'],
    })).toEqual({});

    expect(validarPrecioPublicacion({
      asientos: '4',
      precio: '12.345',
      monedaDecimales: 2,
      metodosPagoSeleccionados: ['efectivo'],
    }).precio).toMatch(/hasta 2 decimales/i);

    expect(validarPrecioPublicacion({
      asientos: '4',
      precio: '12.3',
      monedaDecimales: 0,
      metodosPagoSeleccionados: ['efectivo'],
    }).precio).toMatch(/hasta 0 decimales/i);
  });

  it('calcula una mediana redondeada a centenas y descarta precios inválidos', () => {
    expect(calcularReferenciaPrecio([1000, 1200, 1400, -20, 0, Number.NaN])).toEqual({
      mediana: 1200,
      cantidad: 3,
    });
    expect(calcularReferenciaPrecio([100, 201])).toEqual({
      mediana: 200,
      cantidad: 2,
    });
    expect(calcularReferenciaPrecio([0, -1, Number.NaN])).toBeNull();
    expect(calcularReferenciaPrecio([1100, 1400], 500)).toEqual({
      mediana: 1500,
      cantidad: 2,
    });
  });
});
