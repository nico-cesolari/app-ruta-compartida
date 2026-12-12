// Archivo: mobile/src/core/theme/design-system.test.ts
import { tokensSistema } from './design-system';

describe('contrato del Design System móvil', () => {
  it('mantiene una escala táctil accesible', () => {
    expect(tokensSistema.dimensions.touchTarget).toBeGreaterThanOrEqual(44);
    expect(tokensSistema.dimensions.buttonHeight).toBeGreaterThanOrEqual(
      tokensSistema.dimensions.touchTarget,
    );
  });

  it('define un tamaño reutilizable para los estados vacíos', () => {
    expect(tokensSistema.dimensions.emptyStateIcon).toBeGreaterThanOrEqual(44);
  });

  it('mantiene jerarquía entre chips normales y compactos', () => {
    expect(tokensSistema.dimensions.statusChipHeight).toBeGreaterThan(
      tokensSistema.dimensions.statusChipCompactHeight,
    );
  });

  it('expone los colores semánticos básicos', () => {
    expect(tokensSistema.color.brandAccent).toBe('#F28C28');
    expect(tokensSistema.color.action).toBeTruthy();
    expect(tokensSistema.color.onAction).toBeTruthy();
    expect(tokensSistema.color.success).toBeTruthy();
    expect(tokensSistema.color.warning).toBeTruthy();
    expect(tokensSistema.color.danger).toBeTruthy();
  });

  it('mantiene el espaciado sobre una base positiva de cuatro puntos', () => {
    expect(tokensSistema.spacing.xs).toBeGreaterThan(0);
    expect(tokensSistema.spacing.sm).toBeGreaterThan(tokensSistema.spacing.xs);
    expect(tokensSistema.spacing.md).toBeGreaterThan(tokensSistema.spacing.sm);
  });
});
