// Archivo: mobile/__tests__/PrepararSugerenciasLocalidadInicio.test.ts
import type { Ride } from '../src/modules/viajes';
import { CIUDADES_FRECUENTES, localidadDesdeEtiqueta, prepararSugerenciasLocalidadInicio } from '../src/modules/viajes';

function crearViaje(id: string, origen: string, destino: string): Ride {
  return {
    id,
    conductor: 'Conductor',
    origen,
    destino,
    salida: 'Mañana',
    fechaSalidaISO: '2027-01-10T10:00:00.000Z',
    asientosLibres: 3,
    precio: 5000,
    aceptaPaquetes: false,
    valoracion: 5,
  };
}

const villaMaria = {
  id: 'villa-maria',
  nombre: 'Villa María',
  provincia: 'Córdoba',
  etiqueta: 'Villa María, Córdoba',
};

describe('prepararSugerenciasLocalidadInicio', () => {
  it('mantiene el catálogo frecuente disponible desde el índice público de Viajes', () => {
    expect(CIUDADES_FRECUENTES.find(localidad => localidad.id === 'frecuente-villa-maria')).toMatchObject({
      nombre: 'Villa María',
      provincia: 'Córdoba',
      latitud: -32.40751,
      longitud: -63.24016,
    });
  });

  it('convierte etiquetas de viajes al contrato compartido de localidad', () => {
    expect(localidadDesdeEtiqueta('Villa María, Córdoba')).toEqual({
      id: 'viaje-villa maria, cordoba',
      nombre: 'Villa María',
      provincia: 'Córdoba',
      etiqueta: 'Villa María, Córdoba',
    });
  });

  it('prioriza recientes y agrupa localidades con viajes sin duplicarlas', () => {
    const recientes = [{
      id: 'reciente-rosario',
      nombre: 'Rosario',
      provincia: 'Santa Fe',
      etiqueta: 'Rosario, Santa Fe',
    }];
    const viajes = [
      crearViaje('1', 'Villa María, Córdoba', 'Rosario, Santa Fe'),
      crearViaje('2', 'Villa María, Córdoba', 'Rosario, Santa Fe'),
      crearViaje('3', 'Bell Ville, Córdoba', 'Córdoba'),
    ];
    const resultado = prepararSugerenciasLocalidadInicio({
      campo: 'origen',
      origenSeleccionado: null,
      localidadesPersistidas: recientes,
      viajes,
      ocultarSugerencias: false,
    });

    expect(resultado.localidadesRecientesModal).toEqual(recientes);
    expect(resultado.sugerenciasConViajes.map(item => ({
      localidad: item.localidad.etiqueta,
      cantidad: item.cantidad,
    }))).toEqual([{ localidad: 'Villa María, Córdoba', cantidad: 2 }, { localidad: 'Bell Ville, Córdoba', cantidad: 1 }]);
    expect(resultado.sugerenciasRapidasModal[0]).toEqual(recientes[0]);
    expect(resultado.sugerenciasRapidasModal.some(item => item.etiqueta === 'Rosario, Santa Fe')).toBe(true);
    expect(resultado.sugerenciasRapidasModal.length).toBeLessThanOrEqual(5);
  });

  it('mantiene ciudades frecuentes como sugerencias sin depender de la búsqueda por voz', () => {
    const resultado = prepararSugerenciasLocalidadInicio({
      campo: 'origen',
      origenSeleccionado: null,
      localidadesPersistidas: [],
      viajes: [],
      ocultarSugerencias: false,
    });

    expect(resultado.ciudadesFrecuentesModal.map(localidad => localidad.etiqueta)).toContain(
      'Villa María, Córdoba',
    );
    expect(resultado.sugerenciasRapidasModal.length).toBeGreaterThan(0);
  });

  it('conserva las coordenadas del origen y destino al convertir viajes en sugerencias', () => {
    const viaje = {
      ...crearViaje('viaje-coordenado', 'Villa María, Córdoba', 'Rosario, Santa Fe'),
      origenLatitud: -32.40751,
      origenLongitud: -63.24016,
      destinoLatitud: -32.94682,
      destinoLongitud: -60.63932,
    };

    const sugerenciaOrigen = prepararSugerenciasLocalidadInicio({
      campo: 'origen',
      origenSeleccionado: null,
      localidadesPersistidas: [],
      viajes: [viaje],
      ocultarSugerencias: false,
    }).sugerenciasConViajes[0].localidad;
    const sugerenciaDestino = prepararSugerenciasLocalidadInicio({
      campo: 'destino',
      origenSeleccionado: villaMaria,
      localidadesPersistidas: [],
      viajes: [viaje],
      ocultarSugerencias: false,
    }).sugerenciasConViajes[0].localidad;

    expect(sugerenciaOrigen).toMatchObject({
      latitud: -32.40751,
      longitud: -63.24016,
    });
    expect(sugerenciaDestino).toMatchObject({
      latitud: -32.94682,
      longitud: -60.63932,
    });
  });

  it('al elegir destino solo considera viajes desde el origen confirmado', () => {
    const resultado = prepararSugerenciasLocalidadInicio({
      campo: 'destino',
      origenSeleccionado: villaMaria,
      localidadesPersistidas: [],
      viajes: [
        crearViaje('1', 'Villa María, Córdoba', 'Rosario, Santa Fe'),
        crearViaje('2', 'Villa María, Córdoba', 'Bell Ville, Córdoba'),
        crearViaje('3', 'Córdoba', 'Buenos Aires'),
      ],
      ocultarSugerencias: false,
    });

    expect(resultado.sugerenciasConViajes.map(item => item.localidad.etiqueta)).toEqual([
      'Rosario, Santa Fe',
      'Bell Ville, Córdoba',
    ]);
    expect(resultado.ciudadesFrecuentesModal.some(item => item.etiqueta === villaMaria.etiqueta)).toBe(false);
  });

  it('no ofrece sugerencias mientras se ocultan después de borrar', () => {
    const resultado = prepararSugerenciasLocalidadInicio({
      campo: 'origen',
      origenSeleccionado: null,
      localidadesPersistidas: [villaMaria],
      viajes: [crearViaje('1', 'Villa María, Córdoba', 'Rosario, Santa Fe')],
      ocultarSugerencias: true,
    });

    expect(resultado).toEqual({
      localidadesRecientesModal: [],
      sugerenciasConViajes: [],
      ciudadesFrecuentesModal: [],
      sugerenciasRapidasModal: [],
    });
  });
});
