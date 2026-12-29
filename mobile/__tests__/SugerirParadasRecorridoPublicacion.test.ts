// Archivo: mobile/__tests__/SugerirParadasRecorridoPublicacion.test.ts
import { sugerirParadasSobreRecorrido } from '../src/presentation/utils/SugerirParadasRecorridoPublicacion';

function codificarCoordenada(valor: number): string {
  let numero = Math.round(valor * 1e5);
  numero = numero < 0 ? ~(numero << 1) : numero << 1;
  let resultado = '';
  while (numero >= 0x20) {
    resultado += String.fromCharCode((0x20 | (numero & 0x1f)) + 63);
    numero >>= 5;
  }
  resultado += String.fromCharCode(numero + 63);
  return resultado;
}

function codificarPolyline(puntos: Array<[number, number]>): string {
  let latitudAnterior = 0;
  let longitudAnterior = 0;
  return puntos.map(([latitud, longitud]) => {
    const latitudE5 = Math.round(latitud * 1e5);
    const longitudE5 = Math.round(longitud * 1e5);
    const fragmento = codificarCoordenada((latitudE5 - latitudAnterior) / 1e5)
      + codificarCoordenada((longitudE5 - longitudAnterior) / 1e5);
    latitudAnterior = latitudE5;
    longitudAnterior = longitudE5;
    return fragmento;
  }).join('');
}

describe('sugerirParadasSobreRecorrido', () => {
  it('prioriza localidades cercanas al trazado y excluye origen y destino', () => {
    const ruta = codificarPolyline([
      [-32.66174, -62.29678],
      [-32.62591, -62.68873],
      [-32.40751, -63.24016],
    ]);

    const sugerencias = sugerirParadasSobreRecorrido(
      ruta,
      'Leones, Córdoba',
      'Villa María, Córdoba',
    );

    const nombres = sugerencias.map(ciudad => ciudad.nombre);
    expect(nombres).toContain('Bell Ville');
    expect(nombres).not.toContain('Leones');
    expect(nombres).not.toContain('Villa María');
  });
});
