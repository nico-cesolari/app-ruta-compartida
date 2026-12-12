// Archivo: mobile/src/presentation/hooks/__tests__/useControlConsultaAsync.test.ts
import { renderHook } from '@testing-library/react-native';
import { useControlConsultaAsync } from '../useControlConsultaAsync';

describe('useControlConsultaAsync', () => {
  it('invalida respuestas anteriores al iniciar una consulta más reciente', () => {
    const { result, unmount } = renderHook(() => useControlConsultaAsync());

    const primera = result.current.iniciarConsulta();
    expect(result.current.consultaVigente(primera)).toBe(true);

    const segunda = result.current.iniciarConsulta();
    expect(result.current.consultaVigente(primera)).toBe(false);
    expect(result.current.consultaVigente(segunda)).toBe(true);

    unmount();
  });

  it('invalida consultas pendientes al desmontarse', () => {
    const { result, unmount } = renderHook(() => useControlConsultaAsync());
    const version = result.current.iniciarConsulta();

    expect(result.current.montadaRef.current).toBe(true);
    expect(result.current.consultaVigente(version)).toBe(true);

    unmount();

    expect(result.current.montadaRef.current).toBe(false);
    expect(result.current.consultaVigente(version)).toBe(false);
  });
});
