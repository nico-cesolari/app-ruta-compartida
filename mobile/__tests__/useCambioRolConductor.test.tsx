// Archivo: mobile/__tests__/useCambioRolConductor.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import type { EstadoLicenciaDto, RolViajes } from '../src/data/datasources/ViajesApi';
import { useCambioRolConductor } from '../src/presentation/hooks/useCambioRolConductor';

function licenciaValida(): EstadoLicenciaDto {
  return { estado: 'validada', vencimiento: '2027-12-31', nombre_completo: 'Ana Pérez', motivo: '' };
}

function crearDatos(rolesIniciales: RolViajes[], licencia: EstadoLicenciaDto | null = null) {
  const datos: {
    roles: RolViajes[];
    setRoles: jest.Mock;
    montadoRef: { current: boolean };
    licencia: EstadoLicenciaDto | null;
  } = {
    roles: [...rolesIniciales],
    setRoles: jest.fn((roles: RolViajes[]) => { datos.roles = roles; }),
    montadoRef: { current: true },
    licencia,
  };
  return datos;
}

function crearServicios() {
  return { guardarRoles: jest.fn(async (roles: RolViajes[]) => [...roles]) };
}

describe('useCambioRolConductor · independencia de los vehículos', () => {
  it('permite habilitar Conductor con licencia vigente sin exigir un perfil de vehículo', async () => {
    const datos = crearDatos(['pasajero'], licenciaValida());
    const servicios = crearServicios();
    const prepararFormulario = jest.fn();
    const { result } = renderHook(() => useCambioRolConductor({
      servicios: servicios as unknown as ReturnType<typeof import('../src/presentation/hooks/useServiciosRoles').useServiciosRoles>,
      datos: datos as unknown as ReturnType<typeof import('../src/presentation/hooks/useDatosRolesConductor').useDatosRolesConductor>,
      alertar: jest.fn(),
      prepararFormulario,
    }));
    await act(async () => { await result.current.gestionar(); });
    expect(prepararFormulario).not.toHaveBeenCalled();
    expect(servicios.guardarRoles).toHaveBeenCalledWith(['pasajero', 'conductor']);
    expect(datos.roles).toEqual(['pasajero', 'conductor']);
  });

  it('solicita la licencia cuando todavía no está validada', async () => {
    const datos = crearDatos(['pasajero']);
    const servicios = crearServicios();
    const prepararFormulario = jest.fn();
    const { result } = renderHook(() => useCambioRolConductor({
      servicios: servicios as unknown as ReturnType<typeof import('../src/presentation/hooks/useServiciosRoles').useServiciosRoles>,
      datos: datos as unknown as ReturnType<typeof import('../src/presentation/hooks/useDatosRolesConductor').useDatosRolesConductor>,
      alertar: jest.fn(),
      prepararFormulario,
    }));
    await act(async () => { await result.current.gestionar(); });
    expect(prepararFormulario).toHaveBeenCalledTimes(1);
    expect(servicios.guardarRoles).not.toHaveBeenCalled();
  });

  it('permite a un conductor volver a habilitar pasajero', async () => {
    const datos = crearDatos(['conductor']);
    const servicios = crearServicios();
    const { result } = renderHook(() => useCambioRolConductor({
      servicios: servicios as unknown as ReturnType<typeof import('../src/presentation/hooks/useServiciosRoles').useServiciosRoles>,
      datos: datos as unknown as ReturnType<typeof import('../src/presentation/hooks/useDatosRolesConductor').useDatosRolesConductor>,
      alertar: jest.fn(),
      prepararFormulario: jest.fn(),
    }));
    await act(async () => { await result.current.gestionarPasajero(); });
    expect(servicios.guardarRoles).toHaveBeenCalledWith(['conductor', 'pasajero']);
    expect(datos.roles).toEqual(['conductor', 'pasajero']);
  });

  it('no permite deshabilitar pasajero cuando es el único rol activo', async () => {
    const datos = crearDatos(['pasajero']);
    const servicios = crearServicios();
    const alertar = jest.fn();
    const { result } = renderHook(() => useCambioRolConductor({
      servicios: servicios as unknown as ReturnType<typeof import('../src/presentation/hooks/useServiciosRoles').useServiciosRoles>,
      datos: datos as unknown as ReturnType<typeof import('../src/presentation/hooks/useDatosRolesConductor').useDatosRolesConductor>,
      alertar,
      prepararFormulario: jest.fn(),
    }));
    await act(async () => { await result.current.gestionarPasajero(); });
    expect(servicios.guardarRoles).not.toHaveBeenCalled();
    expect(datos.roles).toEqual(['pasajero']);
    expect(alertar).toHaveBeenCalledWith('Mantené al menos un rol activo', expect.stringContaining('habilitá Conductor'));
  });
  it('no permite deshabilitar Conductor cuando es el único rol activo', async () => {
    const datos = crearDatos(['conductor'], licenciaValida());
    const servicios = crearServicios();
    const alertar = jest.fn();
    const { result } = renderHook(() => useCambioRolConductor({
      servicios: servicios as unknown as ReturnType<typeof import('../src/presentation/hooks/useServiciosRoles').useServiciosRoles>,
      datos: datos as unknown as ReturnType<typeof import('../src/presentation/hooks/useDatosRolesConductor').useDatosRolesConductor>,
      alertar,
      prepararFormulario: jest.fn(),
    }));

    await act(async () => { await result.current.gestionar(); });

    expect(servicios.guardarRoles).not.toHaveBeenCalled();
    expect(datos.roles).toEqual(['conductor']);
    expect(alertar).toHaveBeenCalledWith(
      'Necesitás mantener un rol activo',
      'Activá Pasajero antes de desactivar Conductor.',
    );
  });

});
