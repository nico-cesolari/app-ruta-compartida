// Archivo: mobile/__tests__/ResolverActualizacionAplicacion.test.ts
import { resolverActualizacionAplicacion } from '../src/presentation/services/ResolverActualizacionAplicacion';

describe('resolverActualizacionAplicacion', () => {
  it('devuelve una actualización opcional cuando hay una versión nueva', () => {
    expect(resolverActualizacionAplicacion('1.2.0', {
      version_actual: '1.3.0',
      version_minima: '1.0.0',
      url_actualizacion: 'https://example.com/actualizar',
    })).toEqual({
      versionActual: '1.2.0',
      versionDisponible: '1.3.0',
      urlActualizacion: 'https://example.com/actualizar',
      obligatoria: false,
    });
  });

  it('marca como obligatoria la versión inferior a la mínima', () => {
    expect(resolverActualizacionAplicacion('1.2.0', {
      version_actual: '1.3.0',
      version_minima: '1.2.1',
      url_actualizacion: 'https://example.com/actualizar',
    })).toMatchObject({
      versionActual: '1.2.0',
      versionDisponible: '1.3.0',
      obligatoria: true,
    });
  });

  it('no muestra una actualización cuando la app está al día', () => {
    expect(resolverActualizacionAplicacion('1.3.0', {
      version_actual: '1.3.0',
      version_minima: '1.0.0',
      url_actualizacion: 'https://example.com/actualizar',
    })).toBeNull();
  });

  it('rechaza enlaces que no sean HTTPS aunque haya una versión nueva', () => {
    expect(resolverActualizacionAplicacion('1.2.0', {
      version_actual: '2.0.0',
      version_minima: '1.0.0',
      url_actualizacion: 'http://example.com/actualizar',
    })).toBeNull();
    expect(resolverActualizacionAplicacion('1.2.0', {
      version_actual: '2.0.0',
      version_minima: '1.0.0',
      url_actualizacion: 'javascript:alert(1)',
    })).toBeNull();
  });

  it('usa valores seguros si la API omite versiones', () => {
    expect(resolverActualizacionAplicacion('1.0.0', {
      url_actualizacion: 'https://example.com/actualizar',
    })).toBeNull();
  });
});
