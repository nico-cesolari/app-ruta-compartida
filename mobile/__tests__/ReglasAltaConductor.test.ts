// Archivo: mobile/__tests__/ReglasAltaConductor.test.ts
import { crearRolesConductor, licenciaVigente } from '../src/presentation/utils/ReglasAltaConductor';
import type { EstadoLicenciaDto } from '../src/data/datasources/ViajesApi';

describe('ReglasAltaConductor', () => {
  it('exige licencia validada, con nombre y vencimiento vigente', () => {
    const base: EstadoLicenciaDto = {
      estado: 'validada', vencimiento: '2027-12-31', nombre_completo: 'Ana Pérez', motivo: '',
    };
    expect(licenciaVigente(base, '2026-11-01')).toBe(true);
    expect(licenciaVigente({ ...base, vencimiento: '2026-10-31' }, '2026-11-01')).toBe(false);
    expect(licenciaVigente({ ...base, nombre_completo: null }, '2026-11-01')).toBe(false);
    expect(licenciaVigente({ ...base, estado: 'pendiente' }, '2026-11-01')).toBe(false);
  });

  it('activa el rol conductor sin duplicarlo y conserva pasajero si está habilitado', () => {
    expect(crearRolesConductor(['pasajero'])).toEqual(['pasajero', 'conductor']);
    expect(crearRolesConductor(['conductor'])).toEqual(['conductor']);
    expect(crearRolesConductor(['pasajero', 'conductor'])).toEqual(['pasajero', 'conductor']);
  });
});
