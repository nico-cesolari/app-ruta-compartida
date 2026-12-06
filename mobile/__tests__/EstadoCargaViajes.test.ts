/**
 * Archivo: mobile/__tests__/EstadoCargaViajes.test.ts
 * Responsabilidad: Verifica el comportamiento de «estado carga viajes.test».
 * Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
 * Principio SOLID: SRP: un escenario observable por prueba.
 * @ruta-compartida-doc:v1:start
 * Diseño: Prueba unitaria de la máquina de estados: valida transiciones sin montar componentes React.
 * Diseño: Comprueba invariantes del modelo: error conserva viajes previos y éxito reemplaza el resultado.
 * Diseño: Esto reduce regresiones del flujo de carga y hace verificable el patrón State/Reducer.
 * @ruta-compartida-doc:v1:end
 */
import type { Ride } from '../src/domain/entities/Ride';
import {
  ESTADO_CARGA_VIAJES_INICIAL,
  reducirEstadoCargaViajes,
} from '../src/presentation/state/EstadoCargaViajes';

const viaje: Ride = {
  id: 'viaje-1',
  conductor: 'Conductor',
  origen: 'Villa María',
  destino: 'Córdoba',
  salida: 'Mañana · 10:00',
  fechaSalidaISO: '2026-11-01T10:00:00-03:00',
  asientosLibres: 2,
  precio: 2500,
  aceptaPaquetes: false,
  valoracion: 4.8,
};

describe('reducirEstadoCargaViajes (State)', () => {
  it('conserva el listado anterior mientras recarga', () => {
    const listo = reducirEstadoCargaViajes(ESTADO_CARGA_VIAJES_INICIAL, { tipo: 'exito', viajes: [viaje] });
    expect(reducirEstadoCargaViajes(listo, { tipo: 'iniciar' })).toEqual({
      estado: 'cargando',
      viajes: [viaje],
    });
  });

  it('mantiene el listado visible durante una actualización silenciosa', () => {
    const listo = reducirEstadoCargaViajes(ESTADO_CARGA_VIAJES_INICIAL, { tipo: 'exito', viajes: [viaje] });
    expect(reducirEstadoCargaViajes(listo, { tipo: 'actualizar' })).toEqual({
      estado: 'listo',
      viajes: [viaje],
    });
  });

  it('representa el error sin descartar los viajes previamente cargados', () => {
    const listo = reducirEstadoCargaViajes(ESTADO_CARGA_VIAJES_INICIAL, { tipo: 'exito', viajes: [viaje] });
    expect(reducirEstadoCargaViajes(listo, { tipo: 'fallo', mensaje: 'Sin conexión' })).toEqual({
      estado: 'error',
      viajes: [viaje],
      mensaje: 'Sin conexión',
    });
  });

  it('reemplaza el listado cuando la carga termina bien', () => {
    expect(reducirEstadoCargaViajes(ESTADO_CARGA_VIAJES_INICIAL, { tipo: 'exito', viajes: [viaje] })).toEqual({
      estado: 'listo',
      viajes: [viaje],
    });
  });
});
