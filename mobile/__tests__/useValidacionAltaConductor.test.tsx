// Archivo: mobile/__tests__/useValidacionAltaConductor.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import type { EstadoLicenciaDto, RolViajes } from '../src/data/datasources/ViajesApi';
import { useValidacionAltaConductor } from '../src/presentation/hooks/useValidacionAltaConductor';

describe('useValidacionAltaConductor · habilitación independiente', () => {
  it('activa el rol con licencia vigente sin crear, consultar ni modificar vehículos', async () => {
    const licencia: EstadoLicenciaDto = {
      estado: 'validada',
      vencimiento: '2027-12-31',
      nombre_completo: 'Ana Pérez',
      motivo: '',
    };
    const datos = {
      roles: ['pasajero'] as RolViajes[],
      setRoles: jest.fn(),
      licencia,
      setLicencia: jest.fn(),
      montadoRef: { current: true },
    };
    const formulario = {
      imagenLicencia: null,
      setImagenLicencia: jest.fn(),
      setErrorAlta: jest.fn(),
      avanzarAConfirmacion: jest.fn(),
      cerrar: jest.fn(),
    };
    const listarVehiculosConductor = jest.fn();
    const crearVehiculoConductor = jest.fn();
    const guardarPerfilConductor = jest.fn();
    const servicios = {
      guardarRoles: jest.fn(async (roles: RolViajes[]) => [...roles]),
      validarLicencia: jest.fn(),
      elegirDocumento: jest.fn(),
      listarVehiculosConductor,
      crearVehiculoConductor,
      guardarPerfilConductor,
    };
    const alertar = jest.fn();

    const { result } = renderHook(() => useValidacionAltaConductor({
      servicios: servicios as unknown as ReturnType<typeof import('../src/presentation/hooks/useServiciosRoles').useServiciosRoles>,
      datos: datos as unknown as ReturnType<typeof import('../src/presentation/hooks/useDatosRolesConductor').useDatosRolesConductor>,
      formulario: formulario as unknown as ReturnType<typeof import('../src/presentation/hooks/useFormularioAltaConductor').useFormularioAltaConductor>,
      alertar,
    }));

    await act(async () => { await result.current.completarAltaConductor(); });

    expect(servicios.guardarRoles).toHaveBeenCalledWith(['pasajero', 'conductor']);
    expect(servicios.validarLicencia).not.toHaveBeenCalled();
    expect(listarVehiculosConductor).not.toHaveBeenCalled();
    expect(crearVehiculoConductor).not.toHaveBeenCalled();
    expect(guardarPerfilConductor).not.toHaveBeenCalled();
    expect(datos.setRoles).toHaveBeenCalledWith(['pasajero', 'conductor']);
    expect(formulario.cerrar).toHaveBeenCalledTimes(1);
  });
  it('reconcilia una licencia recibida aunque se pierda la respuesta de la subida', async () => {
    const licenciaAnterior: EstadoLicenciaDto = {
      estado: 'pendiente',
      vencimiento: '2027-12-31',
      nombre_completo: 'Ana Pérez',
      motivo: '',
      validada_en: '2026-11-20T10:00:00Z',
    };
    const licenciaGuardada: EstadoLicenciaDto = {
      ...licenciaAnterior,
      validada_en: '2026-11-27T10:00:00Z',
    };
    const datos = {
      roles: ['pasajero'] as RolViajes[],
      setRoles: jest.fn(),
      licencia: licenciaAnterior,
      setLicencia: jest.fn(),
      cargarDatos: jest.fn(async () => undefined),
      montadoRef: { current: true },
    };
    const formulario = {
      imagenLicencia: 'data:image/jpeg;base64,abc',
      setImagenLicencia: jest.fn(),
      setErrorAlta: jest.fn(),
      avanzarAConfirmacion: jest.fn(),
      cerrar: jest.fn(),
    };
    const servicios = {
      guardarRoles: jest.fn(),
      validarLicencia: jest.fn().mockRejectedValue(new Error('Timeout de red')),
      obtenerLicencia: jest.fn().mockResolvedValue(licenciaGuardada),
      elegirDocumento: jest.fn(),
    };
    const { result } = renderHook(() => useValidacionAltaConductor({
      servicios: servicios as unknown as ReturnType<typeof import('../src/presentation/hooks/useServiciosRoles').useServiciosRoles>,
      datos: datos as unknown as ReturnType<typeof import('../src/presentation/hooks/useDatosRolesConductor').useDatosRolesConductor>,
      formulario: formulario as unknown as ReturnType<typeof import('../src/presentation/hooks/useFormularioAltaConductor').useFormularioAltaConductor>,
      alertar: jest.fn(),
    }));

    await act(async () => { result.current.setConsentimientoAnalisisIA(true); });
    await act(async () => { await result.current.continuarLicencia(); });

    expect(servicios.validarLicencia).toHaveBeenCalledTimes(1);
    expect(servicios.obtenerLicencia).toHaveBeenCalledTimes(1);
    expect(datos.setLicencia).toHaveBeenCalledWith(licenciaGuardada);
    expect(datos.cargarDatos).toHaveBeenCalledTimes(1);
    expect(formulario.avanzarAConfirmacion).toHaveBeenCalledTimes(1);
  });

});
