// Archivo: mobile/src/presentation/components/publicacion/TarjetaViajePublicado.tsx
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import ViewShot, { type ViewShotRef } from 'react-native-view-shot';
import type { ViajeDto } from '../../../data/datasources/ViajesApi';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { formatearPrecio } from '../../../core/utils/formato';
import { BotonAccion } from '../BotonAccion';
import { HojaInferior } from '../HojaInferior';
import { Icono } from '../Icono';
import { IconoVehiculo } from '../IconoVehiculo';

interface Props {
  viaje: ViajeDto | null;
  cantidadViajes?: number;
  posterRef: React.RefObject<ViewShotRef | null>;
  compartiendo: boolean;
  enlace?: string | null;
  onCompartir: () => void;
  onCompartirEnlace: () => void;
  onCerrar: () => void;
}

/** Tarjeta visual y exportable del viaje recién publicado. */
export function TarjetaViajePublicado({
  viaje,
  cantidadViajes = 1,
  posterRef,
  compartiendo,
  enlace,
  onCompartir,
  onCompartirEnlace,
  onCerrar,
}: Props) {
  const { width: anchoVentana } = useWindowDimensions();
  const anchoPoster = Math.min(360, Math.max(240, anchoVentana - 64));
  const altoPoster = anchoPoster * 16 / 9;
  const fecha = viaje ? new Date(viaje.fecha_salida) : null;
  const asientos = viaje?.asientos_disponibles ?? viaje?.asientos_totales;
  const datosVehiculo = [
    viaje?.vehiculo_marca_modelo?.trim(),
    viaje?.vehiculo_version?.trim(),
    viaje?.vehiculo_color?.trim(),
    viaje?.vehiculo_anio ? String(viaje.vehiculo_anio) : '',
  ].filter(Boolean).join(' · ');

  return (
    <Modal
      visible={viaje !== null}
      transparent
      animationType="none"
      onRequestClose={onCerrar}
    >
      <View style={styles.fondo}>
        <HojaInferior
          visible={viaje !== null}
          onCerrar={onCerrar}
          style={styles.hoja}
        >
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContenido}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
          <ViewShot
            ref={posterRef}
            options={{ format: 'png', quality: 1, result: 'tmpfile' }}
            style={[styles.poster, { width: anchoPoster, height: altoPoster }]}
          >
            <View style={styles.contenido}>
              <View style={styles.marca}>
                <View style={styles.marcaIcono}>
                  <Icono nombre="navigation" tamano={19} color={colors.onPrimary} />
                </View>
                <View style={styles.marcaTextos}>
                  <Text style={styles.marcaTitulo}>RUTA COMPARTIDA</Text>
                  <Text style={styles.marcaSubtitulo}>VIAJE DISPONIBLE</Text>
                </View>
              </View>

              <View style={styles.ruta}>
                <View style={styles.lineaRuta}>
                  <View style={styles.puntoOrigen} />
                  <View style={styles.trazo} />
                  <View style={styles.puntoDestino} />
                </View>
                <View style={styles.nombresRuta}>
                  <Text style={styles.origen}>{viaje?.origen}</Text>
                  <Text style={styles.destino}>{viaje?.destino}</Text>
                </View>
              </View>

              <View style={styles.detalles}>
                <Detalle icono="calendar">
                  {fecha?.toLocaleDateString('es-AR', {
                    weekday: 'long',
                    day: '2-digit',
                    month: 'long',
                  })}
                </Detalle>
                <Detalle icono="clock">
                  {fecha?.toLocaleTimeString('es-AR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  })} hs
                </Detalle>
                <Detalle icono="users">{asientos} lugares disponibles</Detalle>
                <Detalle icono="dollar-sign" destacado>
                  {Number(viaje?.precio_por_asiento ?? 0) === 0 ? 'GRATIS' : formatearPrecio(Number(viaje?.precio_por_asiento ?? 0), viaje?.moneda_codigo, viaje?.moneda_decimales)} por lugar
                </Detalle>
                {datosVehiculo ? (
                  <View style={styles.detalleFila}>
                    <IconoVehiculo tipo={viaje?.tipo_vehiculo} tamano={17} color={colors.primary} />
                    <Text style={styles.detalleTexto}>{datosVehiculo}</Text>
                  </View>
                ) : null}
              </View>

              {viaje?.descripcion ? (
                <Text style={styles.descripcion} numberOfLines={2}>{viaje.descripcion}</Text>
              ) : null}
              {viaje?.acepta_paquetes ? (
                <Text style={styles.condicion}>También acepta paquetes</Text>
              ) : null}
              {viaje?.acepta_mascotas ? (
                <Text style={styles.condicion}>Acepta mascotas</Text>
              ) : null}
              {viaje?.acepta_bebes ? (
                <Text style={styles.condicion}>Acepta bebés (0 a 2 años)</Text>
              ) : null}
              <Text style={styles.pie}>¿Te sumás? Coordiná tu reserva con el conductor.</Text>
              {enlace ? (
                <Text selectable style={styles.enlaceFlyer} numberOfLines={3}>{enlace}</Text>
              ) : (
                <Text style={styles.enlaceNoDisponible}>Enlace directo no configurado</Text>
              )}
            </View>
          </ViewShot>

          {cantidadViajes > 1 ? (
            <Text style={styles.resumenPublicacionLote}>
              Se publicaron {cantidadViajes} viajes independientes, uno por cada fecha seleccionada. El flyer muestra la primera salida.
            </Text>
          ) : null}

          <View style={styles.cerrarFila}>
            <Pressable
              onPress={onCerrar}
              style={styles.cerrar}
              accessibilityRole="button"
              accessibilityLabel="Cerrar tarjeta"
            >
              <Icono nombre="x" tamano={18} color={colors.textMuted} />
            </Pressable>
          </View>

          <BotonAccion
            label={compartiendo ? 'Preparando…' : 'Compartir flyer como imagen'}
            accessibilityLabel="Compartir flyer del viaje como imagen en Instagram, WhatsApp u otras aplicaciones"
            onPress={onCompartir}
            variante="principal"
            cargando={compartiendo}
            leadingIcon={<Icono nombre="share-2" color={colors.onPrimary} tamano={18} />}
            style={styles.botonCompartir}
            labelStyle={styles.botonCompartirTexto}
          />
          <BotonAccion
            label={compartiendo ? 'Preparando enlace…' : 'Compartir enlace directo'}
            accessibilityLabel="Compartir enlace directo a este viaje"
            onPress={onCompartirEnlace}
            variante="secundario"
            disabled={compartiendo || !enlace}
            leadingIcon={<Icono nombre="link-2" color={colors.primaryDark} tamano={17} />}
            style={styles.botonListo}
          />
          <Text style={styles.avisoEnlace}>
            En redes, el texto dentro de la imagen no es un enlace pulsable. Compartí también el enlace para abrir el viaje con un toque.
          </Text>
          <BotonAccion
            label="Listo"
            onPress={onCerrar}
            variante="secundario"
            style={styles.botonListo}
            labelStyle={styles.botonListoTexto}
          />
          </ScrollView>
        </HojaInferior>
      </View>
    </Modal>
  );
}

function Detalle({
  icono,
  destacado = false,
  children,
}: {
  icono: 'calendar' | 'clock' | 'users' | 'dollar-sign';
  destacado?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.detalleFila}>
      <Icono nombre={icono} color={colors.primary} tamano={17} />
      <Text style={destacado ? styles.detallePrecio : styles.detalleTexto}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlayModal },
  hoja: { maxHeight: '92%', backgroundColor: colors.sheetBackground, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.md, paddingBottom: spacing.xl },
  scroll: { width: '100%' },
  scrollContenido: { alignItems: 'center', gap: spacing.md, paddingBottom: spacing.md },
  poster: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  contenido: { flex: 1, justifyContent: 'space-between', width: '100%', backgroundColor: '#FFFFFF', padding: spacing.lg, borderRadius: radius.lg },
  marca: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
  marcaIcono: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primaryAction, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm },
  marcaTextos: { flex: 1 },
  marcaTitulo: { color: colors.ink, fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  marcaSubtitulo: { color: colors.primary, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginTop: 3 },
  ruta: { flexDirection: 'row', marginBottom: spacing.lg },
  lineaRuta: { width: 18, alignItems: 'center', paddingVertical: 5, marginRight: spacing.sm },
  puntoOrigen: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  trazo: { height: 36, width: 2, backgroundColor: colors.border, marginVertical: 4 },
  puntoDestino: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.ink },
  nombresRuta: { flex: 1, justifyContent: 'space-between', gap: spacing.md },
  origen: { color: colors.textMuted, fontSize: 15, fontWeight: '700' },
  destino: { color: colors.ink, fontSize: 19, fontWeight: '700' },
  detalles: { borderRadius: radius.md, backgroundColor: colors.background, padding: spacing.md, gap: spacing.sm },
  detalleFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  detalleTexto: { color: colors.text, fontSize: 13, fontWeight: '600' },
  detallePrecio: { color: colors.primaryDark, fontSize: 14, fontWeight: '700' },
  descripcion: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: spacing.md },
  condicion: { color: colors.primaryDark, fontSize: 12, fontWeight: '700', marginTop: spacing.sm },
  pie: { textAlign: 'center', color: colors.textMuted, fontSize: 12, lineHeight: 18, marginVertical: spacing.md },
  enlaceFlyer: { color: colors.primaryDark, fontSize: 11, lineHeight: 15, fontWeight: '800', textAlign: 'center', marginTop: spacing.xs },
  resumenPublicacionLote: { width: "100%", color: colors.textMuted, fontSize: 12, lineHeight: 17, textAlign: "center", paddingHorizontal: spacing.sm },
  enlaceNoDisponible: { color: colors.danger, fontSize: 11, lineHeight: 14, textAlign: 'center', marginTop: spacing.xs },
  avisoEnlace: { color: colors.textMuted, fontSize: 11, lineHeight: 16, textAlign: 'center', marginHorizontal: spacing.xs, marginBottom: spacing.xs },
  cerrarFila: { alignItems: 'flex-end', marginTop: spacing.xs },
  cerrar: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 17, backgroundColor: colors.background },
  botonCompartir: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.primaryAction, borderRadius: radius.md, padding: spacing.md },
  botonCompartirTexto: { color: colors.onPrimary, fontSize: 15, fontWeight: '700' },
  botonListo: { alignItems: 'center', justifyContent: 'center', padding: spacing.md, marginVertical: spacing.xs },
  botonListoTexto: { color: colors.ink, fontWeight: '700' },
});
