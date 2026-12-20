
// Archivo: mobile/__tests__/useCambioRolConductor.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { AppError } from '../src/core/errors/AppError';
import type { EstadoLicenciaDto, RolViajes } from '../src/data/datasources/ViajesApi';
import { useCambioRolConductor } from '../src/presentation/hooks/useCambioRolConductor';

function licenciaValida(): EstadoLicenciaDto {
  return {
    estado: 'validada',
    vencimiento: '2027-12-31',
    nombre_completo: 'Ana Pérez',
    motivo: '',
  };
}

function crearDatos(
  rolesIniciales: RolViajes[],
  licencia: EstadoLicenciaDto | null = null,
) {
  const datos: {
    roles: RolViajes[];
    setRoles: jest.Mock;
    montadoRef: { current: boolean };
    licencia: EstadoLicenciaDto | null;
  } = {
    roles: [...rolesIniciales],
    setRoles: jest.fn((roles: RolViajes[]) => {
      datos.roles = roles;
    }),
    montadoRef: { current: true },
    licencia,
  };

  return datos;
}

function crearServicios() {
  return {
    guardarRoles: jest.fn(async (roles: RolViajes[]) => [...roles]),
  };
}

const serviciosTipo = {} as ReturnType<
  typeof import('../src/presentation/hooks/useServiciosRoles').useServiciosRoles
>;

const datosTipo = {} as ReturnType<
  typeof import('../src/presentation/hooks/useDatosRolesConductor').useDatosRolesConductor
>;

describe('useCambioRolConductor · Pasajero permanente', () => {
  it('permite habilitar Conductor con licencia vigente sin exigir un vehículo', async () => {
    const datos = crearDatos(['pasajero'], licenciaValida());
    const servicios = crearServicios();
    const prepararFormulario = jest.fn();

    const { result } = renderHook(() => useCambioRolConductor({
      servicios: servicios as unknown as typeof serviciosTipo,
      datos: datos as unknown as typeof datosTipo,
      alertar: jest.fn(),
      prepararFormulario,
    }));

    await act(async () => {
      await result.current.gestionar();
    });

    expect(prepararFormulario).not.toHaveBeenCalled();
    expect(servicios.guardarRoles).toHaveBeenCalledWith([
      'pasajero',
      'conductor',
    ]);
    expect(datos.roles).toEqual(['pasajero', 'conductor']);
  });

  it('solicita la licencia cuando todavía no está validada', async () => {
    const datos = crearDatos(['pasajero']);
    const servicios = crearServicios();
    const prepararFormulario = jest.fn();

    const { result } = renderHook(() => useCambioRolConductor({
      servicios: servicios as unknown as typeof serviciosTipo,
      datos: datos as unknown as typeof datosTipo,
      alertar: jest.fn(),
      prepararFormulario,
    }));

    await act(async () => {
      await result.current.gestionar();
    });

    expect(prepararFormulario).toHaveBeenCalledTimes(1);
    expect(servicios.guardarRoles).not.toHaveBeenCalled();
  });

  it('permite desactivar Conductor aunque el estado recibido no incluya Pasajero', async () => {
    const datos = crearDatos(['conductor'], licenciaValida());
    const servicios = crearServicios();
    const alertar = jest.fn();

    const { result } = renderHook(() => useCambioRolConductor({
      servicios: servicios as unknown as typeof serviciosTipo,
      datos: datos as unknown as typeof datosTipo,
      alertar,
      prepararFormulario: jest.fn(),
    }));

    await act(async () => {
      await result.current.gestionar();
    });

    expect(servicios.guardarRoles).toHaveBeenCalledWith(['pasajero']);
    expect(datos.roles).toEqual(['pasajero']);
    expect(alertar).toHaveBeenCalledWith(
      'Rol actualizado',
      'Al desactivar el rol, tu información se conserva.',
    );
  });

  it('no expone una acción para desactivar Pasajero', () => {
    const datos = crearDatos(['pasajero', 'conductor'], licenciaValida());

    const { result } = renderHook(() => useCambioRolConductor({
      servicios: crearServicios() as unknown as typeof serviciosTipo,
      datos: datos as unknown as typeof datosTipo,
      alertar: jest.fn(),
      prepararFormulario: jest.fn(),
    }));

    expect('gestionarPasajero' in result.current).toBe(false);
  });

  it('conserva los roles y muestra el conteo cuando existen viajes asociados', async () => {
    const datos = crearDatos(['pasajero', 'conductor'], licenciaValida());
    const servicios = crearServicios();

    servicios.guardarRoles.mockRejectedValue(
      new AppError(
        'No se pudo desactivar el rol Conductor.',
        'CONFLICTO',
        {
          codigo: 'viajes_asociados',
          cantidad: 2,
        },
      ),
    );

    const notificarViajesAsociados = jest.fn();
    const alertar = jest.fn();

    const { result } = renderHook(() => useCambioRolConductor({
      servicios: servicios as unknown as typeof serviciosTipo,
      datos: datos as unknown as typeof datosTipo,
      alertar,
      prepararFormulario: jest.fn(),
      notificarViajesAsociados,
    }));

    await act(async () => {
      await result.current.gestionar();
    });

    expect(notificarViajesAsociados).toHaveBeenCalledWith(2);
    expect(datos.setRoles).not.toHaveBeenCalled();
    expect(datos.roles).toEqual(['pasajero', 'conductor']);
    expect(alertar).not.toHaveBeenCalled();
  });
});
