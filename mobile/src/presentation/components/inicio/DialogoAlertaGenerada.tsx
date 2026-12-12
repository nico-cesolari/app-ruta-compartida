// Archivo: mobile/src/presentation/components/inicio/DialogoAlertaGenerada.tsx
import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow, spacing, typography } from '../../../core/theme/theme';
import { Icono } from '../Icono';

interface Props {
  visible: boolean;
  origen: string;
  destino: string;
  fecha: string;
  conductoresNotificados?: number;
  compartiendoWhatsapp?: boolean;
  onCompartirWhatsapp: () => void;
  onCerrar: () => void;
}

/** Confirma la publicación de la alerta y explica a quién se notificará. */
export function DialogoAlertaGenerada({
  visible,
  origen,
  destino,
  fecha,
  conductoresNotificados = 0,
  compartiendoWhatsapp = false,
  onCompartirWhatsapp,
  onCerrar,
}: Props) {
  const progreso = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      progreso.setValue(0);
      return;
    }
    const animacion = Animated.sequence([
      Animated.delay(90),
      Animated.spring(progreso, { toValue: 1, useNativeDriver: true, damping: 9, stiffness: 170 }),
    ]);
    animacion.start();
    return () => animacion.stop();
  }, [visible, progreso]);

  const escala = progreso.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });
  const opacidad = progreso;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCerrar}>
      <View style={styles.fondo}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.contenidoScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
        <View accessibilityViewIsModal style={styles.tarjeta}>
          <Animated.View style={[styles.check, { opacity: opacidad, transform: [{ scale: escala }] }]}>
            <Icono nombre="check" tamano={34} color="#FFFFFF" />
          </Animated.View>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.titulo}>¡Alerta generada!</Text>
          <Text accessibilityLiveRegion="polite" style={styles.descripcion}>
            Tu pedido ya está publicado. {conductoresNotificados > 0
              ? `La alerta llegó a la bandeja de ${conductoresNotificados} ${conductoresNotificados === 1 ? 'conductor' : 'conductores'} de la zona o del evento.`
              : 'Quedó guardada y aparecerá a los conductores que tengan registrada una localidad coincidente con el recorrido o el evento.'}
          </Text>
          <View
            accessible
            accessibilityRole="summary"
            accessibilityLabel={`Alerta publicada. Origen: ${origen}. Destino: ${destino}. Fecha y hora: ${fecha}. Conductores notificados: ${conductoresNotificados}.`}
            style={styles.detalle}
          >
            <View style={styles.fila}>
              <Icono nombre="map-pin" tamano={17} color={colors.primaryAction} />
              <View style={styles.ruta}>
                <Text style={styles.etiqueta}>ORIGEN</Text>
                <Text style={styles.valor}>{origen}</Text>
              </View>
            </View>
            <View style={styles.separador} />
            <View style={styles.fila}>
              <Icono nombre="map-pin" tamano={17} color={colors.primaryAction} />
              <View style={styles.ruta}>
                <Text style={styles.etiqueta}>DESTINO</Text>
                <Text style={styles.valor}>{destino}</Text>
              </View>
            </View>
            <View style={styles.separador} />
            <View style={styles.fila}>
              <Icono nombre="calendar" tamano={17} color={colors.primaryAction} />
              <View style={styles.ruta}>
                <Text style={styles.etiqueta}>FECHA Y HORA</Text>
                <Text style={styles.valor}>{fecha}</Text>
              </View>
            </View>
          </View>
          <View style={styles.aviso}>
            <Icono nombre="bell" tamano={18} color={colors.primaryDark} />
            <Text style={styles.avisoTexto}>
              {conductoresNotificados > 0
                ? 'Los conductores notificados pueden revisar tu pedido en “Alertas de pasajeros”.'
                : 'La alerta se mantiene disponible para los conductores que coincidan por localidad o sede del evento.'} Podés publicar hasta 3 alertas por día.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={compartiendoWhatsapp ? 'Preparando mensaje para compartir' : 'Compartir búsqueda por WhatsApp'}
            accessibilityState={{ disabled: compartiendoWhatsapp }}
            disabled={compartiendoWhatsapp}
            onPress={onCompartirWhatsapp}
            style={({ pressed }) => [
              styles.botonCompartir,
              pressed && !compartiendoWhatsapp && styles.presionado,
              compartiendoWhatsapp && styles.botonDeshabilitado,
            ]}
          >
            <Icono nombre="share-2" tamano={17} color={colors.primaryDark} />
            <Text style={styles.botonCompartirTexto}>
              {compartiendoWhatsapp ? 'Preparando WhatsApp…' : 'Compartir búsqueda por WhatsApp'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Entendido, cerrar confirmación"
            accessibilityHint="Cierra el aviso de alerta publicada."
            onPress={onCerrar}
            style={({ pressed }) => [styles.boton, pressed && styles.presionado]}
          >
            <Text style={styles.botonTexto}>Entendido</Text>
          </Pressable>
        </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(20, 25, 35, 0.52)' },
  scroll: { flex: 1 },
  contenidoScroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  tarjeta: { width: '100%', maxWidth: 410, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'center', ...shadow.raised },
  check: { width: 72, height: 72, borderRadius: 24, backgroundColor: '#239B68', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md, ...shadow.raised },
  titulo: { ...typography.title, color: colors.ink, textAlign: 'center', fontSize: 23, lineHeight: 29 },
  descripcion: { ...typography.body, color: colors.textMuted, textAlign: 'center', marginTop: spacing.sm, lineHeight: 22, maxWidth: 310 },
  detalle: { alignSelf: 'stretch', marginTop: spacing.lg, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, gap: spacing.md },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 38 },
  ruta: { flex: 1, minWidth: 0, gap: 2 },
  etiqueta: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7, color: colors.textMuted },
  valor: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: colors.ink },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 27 },
  aviso: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  avisoTexto: { flex: 1, color: colors.primarySoftText, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  botonCompartir: { alignSelf: 'stretch', minHeight: 48, marginTop: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
  botonCompartirTexto: { color: colors.primaryDark, fontSize: 14, fontWeight: '800' },
  botonDeshabilitado: { opacity: 0.6 },
  boton: { alignSelf: 'stretch', minHeight: 50, marginTop: spacing.sm, borderRadius: radius.md, backgroundColor: colors.primaryAction, alignItems: 'center', justifyContent: 'center' },
  botonTexto: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  presionado: { opacity: 0.82, transform: [{ scale: 0.99 }] },
});
