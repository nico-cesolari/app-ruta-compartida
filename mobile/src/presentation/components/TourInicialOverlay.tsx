// Archivo: mobile/src/presentation/components/TourInicialOverlay.tsx
/** Recorrido inicial con foco visual sobre la sección activa de la navegación. */
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { colors, radius, spacing } from '../../core/theme/theme';
import type { PasoTourInicial, RectanguloTourInicial } from '../utils/tourInicial';

interface Props {
  paso: PasoTourInicial;
  indice: number;
  total: number;
  rectangulo: RectanguloTourInicial | null;
  onOmitir: () => void;
  onVolver: () => void;
  onSiguiente: () => void;
}

const ESPACIO_FOCO = 8;

/** Oscurece el resto de la app y deja resaltada únicamente la pestaña explicada. */
export function TourInicialOverlay({
  paso,
  indice,
  total,
  rectangulo,
  onOmitir,
  onVolver,
  onSiguiente,
}: Props) {
  const { width, height } = useWindowDimensions();
  const focoX = rectangulo ? Math.max(6, rectangulo.x - ESPACIO_FOCO) : 0;
  const focoY = rectangulo ? Math.max(6, rectangulo.y - ESPACIO_FOCO) : 0;
  const foco = rectangulo
    ? {
        x: focoX,
        y: focoY,
        width: Math.max(0, Math.min(width - focoX - 6, rectangulo.width + ESPACIO_FOCO * 2)),
        height: Math.max(0, Math.min(height - focoY - 6, rectangulo.height + ESPACIO_FOCO * 2)),
      }
    : null;
  // El texto queda por encima del foco inferior sin tapar la pestaña resaltada.
  const tarjetaTop = foco
    ? Math.max(48, Math.min(height - 332, foco.y - 324))
    : Math.max(76, Math.round(height * 0.34));
  const esUltimo = indice === total - 1;

  return (
    <View
      pointerEvents="box-none"
      style={styles.raiz}
      accessibilityViewIsModal
      accessibilityLabel="Recorrido guiado de Ruta Compartida"
    >
      {foco ? (
        <>
          <Pressable
            accessibilityRole="none"
            onPress={() => undefined}
            style={[styles.oscurecer, { top: 0, left: 0, right: 0, height: foco.y }]}
          />
          <Pressable
            accessibilityRole="none"
            onPress={() => undefined}
            style={[styles.oscurecer, { top: foco.y + foco.height, left: 0, right: 0, bottom: 0 }]}
          />
          <Pressable
            accessibilityRole="none"
            onPress={() => undefined}
            style={[styles.oscurecer, { top: foco.y, left: 0, width: foco.x, height: foco.height }]}
          />
          <Pressable
            accessibilityRole="none"
            onPress={() => undefined}
            style={[styles.oscurecer, { top: foco.y, left: foco.x + foco.width, right: 0, height: foco.height }]}
          />
          <Pressable
            accessibilityRole="none"
            onPress={() => undefined}
            style={[
              styles.marcoFoco,
              {
                left: foco.x,
                top: foco.y,
                width: foco.width,
                height: foco.height,
                borderRadius: radius.lg,
              },
            ]}
          />
        </>
      ) : (
        <Pressable
          accessibilityRole="none"
          onPress={() => undefined}
          style={styles.oscurecerCompleto}
        />
      )}

      <View
        style={[
          styles.tarjeta,
          {
            top: tarjetaTop,
            width: Math.min(width - 32, 430),
          },
        ]}
        accessibilityLiveRegion="polite"
      >
        <View style={styles.cabeceraTarjeta}>
          <View style={styles.etiquetaPaso}>
            <Text style={styles.etiquetaPasoTexto}>RECORRIDO INICIAL</Text>
          </View>
          <Text style={styles.contador}>{indice + 1} / {total}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Omitir recorrido"
            onPress={onOmitir}
            hitSlop={8}
            style={styles.botonOmitir}
          >
            <Text style={styles.textoOmitir}>Omitir</Text>
          </Pressable>
        </View>

        <View style={styles.progreso} accessibilityLabel={`Paso ${indice + 1} de ${total}`}>
          {Array.from({ length: total }, (_, posicion) => (
            <View
              key={posicion}
              style={[styles.progresoTramo, posicion <= indice && styles.progresoTramoActivo]}
            />
          ))}
        </View>

        <Text accessibilityRole="header" style={styles.titulo}>{paso.titulo}</Text>
        <Text style={styles.descripcion}>{paso.descripcion}</Text>

        <View style={styles.acciones}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver al paso anterior"
            onPress={onVolver}
            disabled={indice === 0}
            style={[styles.botonVolver, indice === 0 && styles.botonDeshabilitado]}
          >
            <Text style={[styles.textoVolver, indice === 0 && styles.textoDeshabilitado]}>Atrás</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={esUltimo ? 'Finalizar recorrido' : 'Siguiente paso'}
            onPress={onSiguiente}
            style={styles.botonSiguiente}
          >
            <Text style={styles.textoSiguiente}>{esUltimo ? 'Finalizar' : 'Siguiente'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 140,
    elevation: 140,
  },
  oscurecer: {
    position: 'absolute',
    backgroundColor: 'rgba(8, 15, 30, 0.78)',
  },
  oscurecerCompleto: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(8, 15, 30, 0.78)',
  },
  marcoFoco: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.34,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  tarjeta: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: 430,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    shadowColor: colors.shadowColor,
    shadowOpacity: 0.24,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 18,
  },
  cabeceraTarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  etiquetaPaso: {
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  etiquetaPasoTexto: {
    color: colors.primaryDark,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  contador: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  botonOmitir: {
    marginLeft: 'auto',
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  textoOmitir: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  progreso: {
    flexDirection: 'row',
    gap: 5,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  progresoTramo: {
    flex: 1,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
  },
  progresoTramoActivo: {
    backgroundColor: colors.primaryAction,
  },
  titulo: {
    color: colors.ink,
    fontSize: 21,
    lineHeight: 27,
    fontWeight: '800',
    letterSpacing: -0.35,
  },
  descripcion: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.sm,
  },
  acciones: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  botonVolver: {
    minHeight: 46,
    minWidth: 84,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  botonDeshabilitado: {
    opacity: 0.45,
  },
  textoVolver: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  textoDeshabilitado: {
    color: colors.textMuted,
  },
  botonSiguiente: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primaryAction,
  },
  textoSiguiente: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
});
