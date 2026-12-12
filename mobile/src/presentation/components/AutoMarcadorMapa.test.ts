// Archivo: mobile/src/presentation/components/AutoMarcadorMapa.test.ts
import {
  crearAutoMarcadorMapaSvg,
  resolverColorAuto,
} from './AutoMarcadorMapa';

describe('AutoMarcadorMapa', () => {
  describe('resolverColorAuto', () => {
    it('usa un color seguro cuando no hay color registrado', () => {
      expect(resolverColorAuto()).toBe('#F2F2EF');
      expect(resolverColorAuto(null)).toBe('#F2F2EF');
      expect(resolverColorAuto('   ')).toBe('#F2F2EF');
    });

    it('normaliza nombres en español sin depender de Intl o del locale del dispositivo', () => {
      expect(resolverColorAuto(' ROJO ')).toBe('#B92B32');
      expect(resolverColorAuto('BORDÓ')).toBe('#70283A');
      expect(resolverColorAuto('MARRÓN')).toBe('#76543B');
    });

    it('acepta códigos hexadecimales cortos y completos', () => {
      expect(resolverColorAuto('#AbC')).toBe('#abc');
      expect(resolverColorAuto(' #A1B2C3 ')).toBe('#a1b2c3');
    });

    it('no falla ante datos heredados con un tipo inesperado', () => {
      expect(resolverColorAuto(42 as unknown as string)).toBe('#F2F2EF');
    });
  });

  it('genera SVG válido aunque el color sea nulo o desconocido', () => {
    expect(crearAutoMarcadorMapaSvg(null)).toContain('fill="#F2F2EF"');
    expect(crearAutoMarcadorMapaSvg('color sin catálogo')).toContain('fill="#F2F2EF"');
    expect(crearAutoMarcadorMapaSvg('Rojo', 'colectivo')).toContain('fill="#B92B32"');
    expect(crearAutoMarcadorMapaSvg('Azul', 'trafic')).toContain('fill="#285A91"');
  });

});
