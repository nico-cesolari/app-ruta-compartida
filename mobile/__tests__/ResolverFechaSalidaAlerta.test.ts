// Archivo: mobile/__tests__/ResolverFechaSalidaAlerta.test.ts
import { resolverFechaSalidaAlerta } from '../src/modules/viajes/application/ResolverFechaSalidaAlerta';

describe('resolverFechaSalidaAlerta', () => {
  it('usa el horario elegido cuando todavía es futuro hoy', () => {
    const ahora = new Date(2026, 11, 4, 8, 30);
    const salida = resolverFechaSalidaAlerta('2026-12-04', '', ahora);

    expect(salida).toEqual(new Date(2026, 11, 4, 12, 0));
  });

  it('pasa a mañana si el horario predeterminado de hoy ya quedó atrás', () => {
    const ahora = new Date(2026, 11, 4, 16, 0);
    const salida = resolverFechaSalidaAlerta('2026-12-04', '', ahora);

    expect(salida).toEqual(new Date(2026, 11, 5, 12, 0));
  });

  it('conserva la franja elegida al pasar la alerta a mañana', () => {
    const ahora = new Date(2026, 11, 4, 16, 0);
    const salida = resolverFechaSalidaAlerta('2026-12-04', 'manana', ahora);

    expect(salida).toEqual(new Date(2026, 11, 5, 9, 0));
  });

  it('conserva una fecha futura elegida', () => {
    const ahora = new Date(2026, 11, 4, 16, 0);
    const salida = resolverFechaSalidaAlerta('2026-12-08', 'tarde', ahora);

    expect(salida).toEqual(new Date(2026, 11, 8, 15, 0));
  });

  it('solicita elegir una fecha cuando no hay fecha o quedó en el pasado', () => {
    const ahora = new Date(2026, 11, 4, 16, 0);

    expect(resolverFechaSalidaAlerta('', '', ahora)).toBeNull();
    expect(resolverFechaSalidaAlerta('2026-12-03', '', ahora)).toBeNull();
    expect(resolverFechaSalidaAlerta('2026-02-31', '', ahora)).toBeNull();
  });
});
