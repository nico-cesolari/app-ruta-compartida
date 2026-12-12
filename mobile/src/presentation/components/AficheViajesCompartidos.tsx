// Archivo: mobile/src/presentation/components/AficheViajesCompartidos.tsx
/** Flyer vertical individual para compartir un viaje en historias y estados. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ParadaViajeDto, ViajeDto } from '../../data/datasources/ViajesApi';
import { colors } from '../../core/theme/theme';
import { formatearPrecio } from '../../core/utils/formato';
import { localidadVisible } from '../../core/utils/localidad';
import { fechaViajeLegible } from '../utils/MisViajes.utils';

interface Props {
  viajes: ViajeDto[];
  paradas?: ParadaViajeDto[];
  enlace: string;
  ancho?: number;
}

/** Arte de relación 9:16 con un recorrido principal y sus paradas reales. */
export function AficheViajesCompartidos({ viajes, paradas = [], enlace, ancho = 360 }: Props) {
  const viaje = viajes[0];
  if (!viaje) return null;
  const origen = localidadVisible(viaje.origen);
  const destino = localidadVisible(viaje.destino);
  const paradasVisibles = paradas.slice(0, 4);

  return (
    <View style={[styles.afiche, { width: ancho, height: ancho * 16 / 9 }]}>
      <View style={styles.fondoSuperior} />
      <View style={styles.fondoInferior} />

      <View style={styles.marcaFila}>
        <View style={styles.marcaIcono}>
          <Text style={styles.marcaIconoTexto}>R</Text>
        </View>
        <View style={styles.marcaTextos}>
          <Text style={styles.marcaNombre}>RUTA COMPARTIDA</Text>
          <Text style={styles.marcaSubtitulo}>Cada camino se disfruta más acompañado</Text>
        </View>
        <View style={styles.etiquetaHistoria}>
          <Text style={styles.etiquetaHistoriaTexto}>TU PRÓXIMO VIAJE</Text>
        </View>
      </View>

      <View style={styles.tituloBloque}>
        <Text style={styles.eyebrow}>HAY UN LUGAR PARA VOS</Text>
        <Text style={styles.titulo}>Compartí el camino.</Text>
        <Text style={styles.intro}>Sumate a este recorrido y viajemos mejor.</Text>
      </View>

      <View style={styles.rutaCard}>
        <View style={styles.rutaEncabezado}>
          <Text style={styles.rutaEyebrow}>RECORRIDO</Text>
          <Text style={styles.fecha}>{fechaViajeLegible(viaje.fecha_salida)}</Text>
        </View>
        <View style={styles.rutaFila}>
          <View style={styles.puntosRuta}>
            <View style={styles.puntoOrigen} />
            <View style={styles.lineaRuta} />
            {paradasVisibles.map(parada => (
              <React.Fragment key={parada.id}>
                <View style={styles.puntoParada} />
                <View style={styles.lineaRuta} />
              </React.Fragment>
            ))}
            <View style={styles.puntoDestino} />
          </View>
          <View style={styles.localidades}>
            <Text numberOfLines={2} style={styles.origen}>{origen}</Text>
            {paradasVisibles.map((parada, indice) => (
              <Text key={parada.id} numberOfLines={1} style={styles.parada}>
                {parada.nombre}
              </Text>
            ))}
            {paradas.length > paradasVisibles.length ? (
              <Text style={styles.masParadas}>+ {paradas.length - paradasVisibles.length} paradas más</Text>
            ) : null}
            <Text numberOfLines={2} style={styles.destino}>{destino}</Text>
          </View>
        </View>
      </View>

      <View style={styles.detalles}>
        <View style={styles.detallePrecio}>
          <Text style={styles.detalleEtiqueta}>POR ASIENTO</Text>
          <Text style={styles.precio}>
            {viaje.precio_por_asiento > 0
              ? formatearPrecio(viaje.precio_por_asiento, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 0)
              : 'A confirmar'}
          </Text>
        </View>
        <View style={styles.detalleSeparador} />
        <View style={styles.detallePlazas}>
          <Text style={styles.detalleEtiqueta}>LUGARES DISPONIBLES</Text>
          <Text style={styles.plazas}>{viaje.asientos_disponibles}</Text>
        </View>
      </View>

      <View style={styles.conductorFila}>
        <View style={styles.conductorAvatar}>
          <Text style={styles.conductorInicial}>{(viaje.conductor_nombre || 'R').trim().slice(0, 1).toLocaleUpperCase('es-AR')}</Text>
        </View>
        <View style={styles.conductorTextos}>
          <Text style={styles.conductorEtiqueta}>CONDUCTOR</Text>
          <Text style={styles.conductorNombre} numberOfLines={1}>{viaje.conductor_nombre}</Text>
        </View>
        <Text style={styles.logoCierre}>RC</Text>
      </View>

      <View style={styles.cta}>
        <Text style={styles.ctaTitulo}>¿Te sumás al viaje?</Text>
        <Text style={styles.ctaDetalle}>Conocé el recorrido completo y reservá tu lugar.</Text>
        <Text style={styles.enlace} numberOfLines={2}>{enlace}</Text>
      </View>
      <Text style={styles.cierre}>RUTA COMPARTIDA · VIAJÁ A TU MANERA</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  afiche: {
    width: 360,
    aspectRatio: 9 / 16,
    justifyContent: 'space-between',
    paddingHorizontal: 23,
    paddingTop: 24,
    paddingBottom: 20,
    overflow: 'hidden',
    backgroundColor: '#FFF8F0',
  },
  fondoSuperior: {
    position: 'absolute',
    top: -118,
    right: -90,
    width: 290,
    height: 290,
    borderRadius: 145,
    backgroundColor: '#FCE7D1',
  },
  fondoInferior: {
    position: 'absolute',
    bottom: -170,
    left: -110,
    width: 330,
    height: 330,
    borderRadius: 165,
    backgroundColor: '#F9EBDD',
  },
  marcaFila: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  marcaIcono: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryAction },
  marcaIconoTexto: { color: colors.onPrimary, fontSize: 23, fontWeight: '900' },
  marcaTextos: { flex: 1, minWidth: 0, gap: 2 },
  marcaNombre: { color: '#2B241F', fontSize: 11, lineHeight: 14, fontWeight: '900', letterSpacing: 1.15 },
  marcaSubtitulo: { color: '#817369', fontSize: 8, lineHeight: 11, fontWeight: '600' },
  etiquetaHistoria: { paddingHorizontal: 8, paddingVertical: 6, borderRadius: 999, backgroundColor: '#F4D7BB' },
  etiquetaHistoriaTexto: { color: '#89501F', fontSize: 7, lineHeight: 9, fontWeight: '900', letterSpacing: .5 },
  tituloBloque: { gap: 5, marginTop: 17 },
  eyebrow: { color: '#B76522', fontSize: 8, lineHeight: 11, fontWeight: '900', letterSpacing: 1.2 },
  titulo: { color: '#241D18', fontSize: 30, lineHeight: 35, fontWeight: '900', letterSpacing: -0.9 },
  intro: { color: '#76685E', fontSize: 11, lineHeight: 16 },
  rutaCard: { padding: 15, borderRadius: 19, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F0E1D3' },
  rutaEncabezado: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 },
  rutaEyebrow: { color: '#A95D24', fontSize: 8, lineHeight: 11, fontWeight: '900', letterSpacing: 1 },
  fecha: { color: '#786B62', fontSize: 9, lineHeight: 12, fontWeight: '700' },
  rutaFila: { flexDirection: 'row', gap: 11 },
  puntosRuta: { width: 10, alignItems: 'center', paddingTop: 3 },
  puntoOrigen: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primaryAction, borderWidth: 2, borderColor: '#FAD8BA' },
  puntoParada: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D58B4E' },
  puntoDestino: { width: 10, height: 10, borderRadius: 2, backgroundColor: '#3A3028' },
  lineaRuta: { width: 1.5, minHeight: 9, flex: 1, backgroundColor: '#E7CBB4' },
  localidades: { flex: 1, minWidth: 0, gap: 7 },
  origen: { color: '#2B241F', fontSize: 18, lineHeight: 22, fontWeight: '900' },
  parada: { color: '#7C6E64', fontSize: 9, lineHeight: 12, fontWeight: '700' },
  masParadas: { color: '#A65B21', fontSize: 8, lineHeight: 11, fontWeight: '800' },
  destino: { color: '#2B241F', fontSize: 18, lineHeight: 22, fontWeight: '900' },
  detalles: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 13, borderRadius: 17, backgroundColor: '#2B241F' },
  detallePrecio: { flex: 1, gap: 4 },
  detallePlazas: { flex: 1, gap: 4, alignItems: 'flex-end' },
  detalleEtiqueta: { color: '#CCB8A8', fontSize: 7, lineHeight: 10, fontWeight: '900', letterSpacing: .8 },
  precio: { color: '#FFFFFF', fontSize: 19, lineHeight: 24, fontWeight: '900' },
  plazas: { color: '#FFFFFF', fontSize: 21, lineHeight: 24, fontWeight: '900' },
  detalleSeparador: { width: 1, height: 36, marginHorizontal: 13, backgroundColor: '#5B4A3C' },
  conductorFila: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  conductorAvatar: { width: 33, height: 33, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1D9C2' },
  conductorInicial: { color: '#8B4C20', fontSize: 14, fontWeight: '900' },
  conductorTextos: { flex: 1, minWidth: 0, gap: 2 },
  conductorEtiqueta: { color: '#9C7960', fontSize: 7, lineHeight: 9, fontWeight: '900', letterSpacing: .8 },
  conductorNombre: { color: '#2D251E', fontSize: 11, lineHeight: 14, fontWeight: '800' },
  logoCierre: { color: '#A85F29', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  cta: { padding: 14, borderRadius: 17, backgroundColor: '#F3D3B5', gap: 4 },
  ctaTitulo: { color: '#51301B', fontSize: 14, lineHeight: 18, fontWeight: '900' },
  ctaDetalle: { color: '#77563E', fontSize: 9, lineHeight: 13 },
  enlace: { color: '#8B4D20', fontSize: 8, lineHeight: 11, fontWeight: '800' },
  cierre: { color: '#9B8A7C', fontSize: 7, lineHeight: 10, textAlign: 'center', fontWeight: '900', letterSpacing: 1 },
});
