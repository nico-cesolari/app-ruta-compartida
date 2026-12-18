// Archivo: mobile/__tests__/MarcadorSeguimientoMapa.component.test.ts
import { StyleSheet } from 'react-native';
import { styles } from '../src/presentation/styles/PantallaSeguimientoViaje.styles';

describe('marcador de vehículo del seguimiento', () => {
  it('mantiene el auto en un tamaño fijo de pantalla', () => {
    const estilo = StyleSheet.flatten(styles.autoMarcadorSedan);
    expect(estilo?.width).toBe(20);
    expect(estilo?.height).toBe(40);
  });

  it('mantiene el marcador de transporte grande dentro de un viewport fijo', () => {
    const estilo = StyleSheet.flatten(styles.autoMarcador);
    expect(estilo?.width).toBe(40);
    expect(estilo?.height).toBe(40);
  });
});
