// Archivo: mobile/__tests__/useDatosRolesConductor.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { EstadoLicenciaDto, RolViajes } from '../src/data/datasources/ViajesApi';
import { useDatosRolesConductor } from '../src/presentation/hooks/useDatosRolesConductor';

describe('useDatosRolesConductor', () => {
  it('hidrata roles y licencia sin consultar vehículos', async () => {
    const licencia: EstadoLicenciaDto = {
      estado: 'validada', vencimiento: '2027-12-31', nombre_completo: 'Ana Pérez', motivo: '',
    };
    const obtenerPerfilConductor = jest.fn();
    const servicios = {
      obtenerRoles: jest.fn().mockResolvedValue(['pasajero', 'conductor'] as RolViajes[]),
      obtenerLicencia: jest.fn().mockResolvedValue(licencia),
      obtenerPerfilConductor,
      guardarRoles: jest.fn(),
      elegirDocumento: jest.fn(),
      validarLicencia: jest.fn(),
    } as unknown as ReturnType<typeof import('../src/presentation/hooks/useServiciosRoles').useServiciosRoles>;
    const { result } = renderHook(() => useDatosRolesConductor({ servicios }));
    await waitFor(() => expect(result.current.cargaInicialFinalizada).toBe(true));
    expect(result.current.roles).toEqual(['pasajero', 'conductor']);
    expect(result.current.licencia).toEqual(licencia);
    expect(result.current.errorCarga).toBeNull();
    expect(result.current.cargando).toBe(false);
    expect(obtenerPerfilConductor).not.toHaveBeenCalled();
  });

  it('permite reintentar y conserva los datos que pudieron cargarse', async () => {
    const obtenerPerfilConductor = jest.fn();
    const servicios = {
      obtenerRoles: jest.fn().mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValueOnce(['pasajero']),
      obtenerLicencia: jest.fn().mockResolvedValue(null),
      obtenerPerfilConductor,
      guardarRoles: jest.fn(),
      elegirDocumento: jest.fn(),
      validarLicencia: jest.fn(),
    } as unknown as ReturnType<typeof import('../src/presentation/hooks/useServiciosRoles').useServiciosRoles>;
    const { result } = renderHook(() => useDatosRolesConductor({ servicios }));
    await waitFor(() => expect(result.current.errorCarga).not.toBeNull());
    expect(result.current.roles).toEqual(['pasajero']);
    expect(result.current.cargando).toBe(false);
    await act(async () => { await result.current.cargarDatos(); });
    expect(result.current.roles).toEqual(['pasajero']);
    expect(result.current.errorCarga).toBeNull();
    expect(result.current.cargaInicialFinalizada).toBe(true);
    expect(servicios.obtenerRoles).toHaveBeenCalledTimes(2);
  });
});
