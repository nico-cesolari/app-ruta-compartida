// Archivo: mobile/__tests__/useFormularioAltaConductor.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import { useFormularioAltaConductor } from '../src/presentation/hooks/useFormularioAltaConductor';

describe('useFormularioAltaConductor · solo licencia', () => {
  it('inicia el trámite sin pedir ni precargar datos de vehículos', () => {
    const { result } = renderHook(() => useFormularioAltaConductor());
    act(() => { result.current.preparar(); });
    expect(result.current.panelAlta).toBe(true);
    expect(result.current.pasoAlta).toBe(1);
    expect(result.current.imagenLicencia).toBeNull();
    expect(result.current.errorAlta).toBeNull();
  });

  it('avanza a la confirmación sin requerir un vehículo', () => {
    const { result } = renderHook(() => useFormularioAltaConductor());
    act(() => { result.current.preparar(); });
    act(() => { result.current.setImagenLicencia('file:///licencia.jpg'); });
    act(() => { result.current.avanzarAConfirmacion(); });
    expect(result.current.pasoAlta).toBe(2);
    expect(result.current.imagenLicencia).toBe('file:///licencia.jpg');
  });

  it('limpia el error y cierra el formulario al cancelar', () => {
    const { result } = renderHook(() => useFormularioAltaConductor());
    act(() => { result.current.preparar(); });
    act(() => { result.current.setErrorAlta('Error de validación'); });
    act(() => { result.current.cancelar(); });
    expect(result.current.panelAlta).toBe(false);
    expect(result.current.errorAlta).toBeNull();
  });
});
