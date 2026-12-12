// Archivo: mobile/src/modules/soporte/application/CatalogoAyuda.test.ts
import { fechaLegible, tipoTicketDesdeMotivo } from './CatalogoAyuda';

describe('Catálogo de ayuda', () => {
  it.each([
    ['Problema con un viaje', 'viaje'],
    ['Pago', 'pago'],
    ['Cuenta', 'cuenta'],
    ['Seguridad', 'seguridad'],
    ['Sugerencia', 'mejora'],
    ['Solicitud de mejora', 'mejora'],
    ['Reclamo', 'reclamo'],
    ['Problema técnico', 'problema'],
  ] as const)('traduce el motivo %s al tipo %s', (motivo, esperado) => {
    expect(tipoTicketDesdeMotivo(motivo)).toBe(esperado);
  });

  it('devuelve un texto seguro cuando la fecha no está disponible', () => {
    expect(fechaLegible(null)).toBe('Fecha a confirmar');
    expect(fechaLegible('no-es-fecha')).toBe('Fecha a confirmar');
  });
});
