// Archivo: mobile/src/presentation/styles/BusquedaPasajero.styles.ts
/** Medidas del diseño de Buscar viajes. No modifica el formulario de Alertas. */
import { StyleSheet } from 'react-native';
import { colors, shadow } from '../../core/theme/design-system';

const NARANJA_BORDE = '#F28C28';

export const busqueda = StyleSheet.create({
  // Fila superior
  filaFiltros: { minHeight: 40, marginBottom: 10 },
  botonFiltros: { height: 40, minHeight: 40, paddingHorizontal: 18, gap: 13, borderRadius: 20 },
  textoFiltros: { color: colors.ink, fontSize: 13.5, lineHeight: 18, fontWeight: '600' },
  botonLimpiar: { height: 40, minHeight: 40, width: 77, paddingHorizontal: 0, borderRadius: 15 },
  textoLimpiar: { fontSize: 13.5, lineHeight: 18 },

  // Tarjeta de ruta
  tarjetaRuta: { paddingVertical: 0, paddingLeft: 18, paddingRight: 0, borderWidth: 0, borderRadius: 15 },
  filaOrigen: { height: undefined, minHeight: 66, alignItems: 'flex-start', paddingVertical: 0, paddingHorizontal: 0, paddingTop: 13 },
  filaDestino: { minHeight: 65, alignItems: 'flex-start', paddingHorizontal: 0, paddingTop: 9 },
  contenido: { marginLeft: 22, paddingTop: 0, paddingBottom: 0, paddingHorizontal: 0, paddingRight: 77 },
  // Con el origen vacío, el botón de ubicación queda a la izquierda del de intercambio.
  contenidoConUbicacion: { paddingRight: 0 },
  ubicacion: { width: 36, height: 36, minWidth: 36, minHeight: 36, marginTop: 2, marginRight: 69 },
  etiqueta: { fontSize: 13, lineHeight: 18, fontWeight: '700', letterSpacing: 0, marginBottom: 2 },
  valor: { fontSize: 16, lineHeight: 24, fontWeight: '800', letterSpacing: -0.2 },
  placeholder: { fontWeight: '400' },
  divisor: { height: 1, marginLeft: 2, paddingRight: 0, marginRight: 77 },
  intercambiar: { position: 'absolute', top: 34, right: 21, width: 40, height: 40, minWidth: 40, zIndex: 3 },
  circuloIntercambiar: { width: 40, height: 40 },

  // Marcadores y conector
  anillo: { width: 13, height: 13, borderRadius: 6.5, borderWidth: 1.5, borderColor: NARANJA_BORDE },
  punto: { width: 8.5, height: 8.5, borderRadius: 4.25 },
  rombo: { width: 11, height: 11, borderRadius: 1.5, borderWidth: 2, borderColor: NARANJA_BORDE },
  lineaPunteada: { borderColor: colors.primaryAction },
  lineaSolida: { left: -0.25, width: 2.5 },

  // Botón Buscar viajes
  contenedorAccion: { marginTop: 11 },
  accion: { height: 50, minHeight: 50, borderRadius: 15, gap: 11, ...shadow.card },
  textoAccion: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
});
