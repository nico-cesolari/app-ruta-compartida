// Archivo: mobile/src/presentation/utils/ReglasAltaConductor.test.ts
import type { EstadoLicenciaDto } from '../../data/datasources/ViajesApi';
import {
  crearRolesConductor,
  licenciaVigente,
  obtenerEstadoLicenciaPresentacion,
} from './ReglasAltaConductor';

function crearLicencia(cambios: Partial<EstadoLicenciaDto> = {}): EstadoLicenciaDto {
  return {
    estado: 'pendiente',
    vencimiento: '2027-05-12',
    nombre_completo: 'María Pérez',
    motivo: 'Pendiente de revisión humana.',
    ...cambios,
  };
}

describe('Reglas de habilitación del conductor', () => {
  it('mantiene pendiente una licencia correctamente recibida', () => {
    expect(obtenerEstadoLicenciaPresentacion(crearLicencia(), '2026-11-27')).toBe('pendiente');
  });

  it('presenta como vencida una licencia aprobada cuyo vencimiento ya pasó', () => {
    const licencia = crearLicencia({ estado: 'validada', vencimiento: '2026-11-26' });
    expect(obtenerEstadoLicenciaPresentacion(licencia, '2026-11-27')).toBe('vencida');
    expect(licenciaVigente(licencia, '2026-11-27')).toBe(false);
  });

  it('considera vigente una licencia aprobada hasta el día de vencimiento inclusive', () => {
    const licencia = crearLicencia({ estado: 'validada', vencimiento: '2026-11-27' });
    expect(obtenerEstadoLicenciaPresentacion(licencia, '2026-11-27')).toBe('validada');
    expect(licenciaVigente(licencia, '2026-11-27')).toBe(true);
  });

  it('no habilita el rol conductor a partir del estado pendiente', () => {
    expect(licenciaVigente(crearLicencia(), '2026-11-27')).toBe(false);
  });

  it('mantiene al pasajero cuando se agrega el rol conductor', () => {
    expect(crearRolesConductor(['pasajero'])).toEqual(['pasajero', 'conductor']);
  });
});
