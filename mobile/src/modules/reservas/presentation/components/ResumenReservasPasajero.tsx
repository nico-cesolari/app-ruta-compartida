// Archivo: mobile/src/modules/reservas/presentation/components/ResumenReservasPasajero.tsx
/** Resumen compacto de la actividad del pasajero antes de entrar a cada categoría. */
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../../core/theme/design-system';
import { Icono } from '../../../../presentation/components/Icono';
import { IconoPaquete } from './SelectorActividadReservas';
import type { ItemCronologiaPasajero } from './CronologiaPasajero';

type TipoResumen = 'viajes' | 'paquetes';

interface Props {
  viaje: ItemCronologiaPasajero | null;
  paquete: ItemCronologiaPasajero | null;
  mostrarEstadoVacio: boolean;
  onAbrirViajes: () => void;
  onAbrirPaquetes: () => void;
  onBuscarViajes?: () => void;
}

function obtenerDatos(item: ItemCronologiaPasajero) {
  if (item.actividad.tipo === 'reserva') {
    const solicitud = item.actividad.solicitud;
    const origen = solicitud.origen?.trim();
    const destino = solicitud.destino?.trim();
    return {
      titulo: origen && destino ? `${origen} → ${destino}` : 'Reserva de viaje',
      detalle: solicitud.conductor_nombre?.trim() || 'Tu reserva de viaje',
    };
  }

  const paquete = item.actividad.paquete;
  return {
    titulo: paquete.descripcion?.trim() || 'Envío de paquete',
    detalle: paquete.destinatario?.trim() ? `Para ${paquete.destinatario.trim()}` : 'Solicitud de envío',
  };
}

function obtenerEstado(item: ItemCronologiaPasajero): string {
  if (item.etiquetaEstadoTemporal) return item.etiquetaEstadoTemporal;
  if (item.grupo === 'en-curso') return item.actividad.tipo === 'envio' ? 'En curso' : 'En viaje';
  if (item.filtroActividad === 'canceladas') return 'Cancelado';
  if (item.filtroActividad === 'pasadas') return 'Finalizado';
  if (item.grupo === 'sin-fecha') return 'Fecha a confirmar';
  return 'Próximo';
}

function obtenerFecha(item: ItemCronologiaPasajero): string {
  const valor = item.fechaSalida ?? item.actividad.fecha;
  if (!Number.isFinite(valor)) return 'Fecha a confirmar';
  return new Date(valor).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
}

interface SeccionProps {
  tipo: TipoResumen;
  item: ItemCronologiaPasajero;
  onAbrir: () => void;
}

function SeccionVistaPrevia({ tipo, item, onAbrir }: SeccionProps) {
  const datos = obtenerDatos(item);
  const estado = obtenerEstado(item);
  const fecha = obtenerFecha(item);

  return (
    <View style={styles.seccion}>
      <View style={styles.cabeceraSeccion}>
        <Text style={styles.tituloSeccion}>{tipo === 'viajes' ? 'Mis viajes' : 'Mis paquetes'}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver todos ${tipo === 'viajes' ? 'mis viajes' : 'mis paquetes'}`}
          onPress={onAbrir}
          hitSlop={6}
          style={({ pressed }) => [styles.verTodos, pressed && styles.presionado]}
        >
          <Text style={styles.verTodosTexto}>Ver todos</Text>
          <Icono nombre="chevron-right" tamano={14} color={colors.primaryDark} />
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${datos.titulo}. ${estado}. ${fecha}. Abrir ${tipo === 'viajes' ? 'mis viajes' : 'mis paquetes'}.`}
        onPress={onAbrir}
        style={({ pressed }) => [styles.tarjetaVistaPrevia, pressed && styles.presionado]}
      >
        <View style={styles.iconoVistaPrevia}>
          {tipo === 'viajes' ? (
            <Image
              source={require('../../../../assets/auto-icono.png')}
              resizeMode="contain"
              style={styles.autoIcono}
            />
          ) : (
            <IconoPaquete color={colors.ink} />
          )}
        </View>
        <View style={styles.datosVistaPrevia}>
          <Text style={styles.rutaVistaPrevia} numberOfLines={1}>{datos.titulo}</Text>
          <Text style={styles.detalleVistaPrevia} numberOfLines={1}>{datos.detalle}</Text>
          <View style={styles.metaVistaPrevia}>
            <Text style={styles.fechaVistaPrevia}>{fecha}</Text>
            <View style={styles.separadorMeta} />
            <Text style={styles.estadoVistaPrevia} numberOfLines={1}>{estado}</Text>
          </View>
        </View>
        <Icono nombre="chevron-right" tamano={18} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

export function ResumenReservasPasajero({
  viaje,
  paquete,
  mostrarEstadoVacio,
  onAbrirViajes,
  onAbrirPaquetes,
  onBuscarViajes,
}: Props) {
  if (mostrarEstadoVacio) {
    return (
      <View style={styles.estadoVacio}>
        <View style={styles.iconoVacio}>
          <Icono nombre="calendar" tamano={22} color={colors.primaryDark} />
        </View>
        <Text style={styles.tituloVacio}>Todavía no tenés actividad</Text>
        <Text style={styles.detalleVacio}>
          Tu actividad reciente de viajes y envíos aparecerán acá.
        </Text>
        {onBuscarViajes ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Buscar viajes"
            onPress={onBuscarViajes}
            style={({ pressed }) => [styles.accionVacio, pressed && styles.presionado]}
          >
            <Icono nombre="search" tamano={17} color={colors.onPrimary} />
            <Text style={styles.textoAccionVacio}>Buscar viajes</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.contenido}>
      {viaje ? <SeccionVistaPrevia tipo="viajes" item={viaje} onAbrir={onAbrirViajes} /> : null}
      {paquete ? <SeccionVistaPrevia tipo="paquetes" item={paquete} onAbrir={onAbrirPaquetes} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenido: {
    paddingTop: 0,
    paddingBottom: spacing.md,
  },
  seccion: {
    marginBottom: spacing.md,
  },
  cabeceraSeccion: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  tituloSeccion: {
    color: colors.ink,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '800',
  },
  verTodos: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: spacing.xs,
  },
  verTodosTexto: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: '800',
  },
  tarjetaVistaPrevia: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  iconoVistaPrevia: {
    width: 42,
    height: 42,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: colors.neutralSoftBg,
  },
  autoIcono: {
    width: 30,
    height: 30,
    tintColor: colors.ink,
  },
  datosVistaPrevia: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  rutaVistaPrevia: {
    color: colors.ink,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  detalleVistaPrevia: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
  },
  metaVistaPrevia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 2,
  },
  fechaVistaPrevia: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
  },
  separadorMeta: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.textMuted,
  },
  estadoVistaPrevia: {
    flexShrink: 1,
    color: colors.primaryDark,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
  },
  estadoVacio: {
    alignItems: 'center',
    marginTop: spacing.lg,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.055,
    shadowRadius: 11,
    elevation: 2,
  },
  iconoVacio: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: colors.neutralSoftBg,
  },
  tituloVacio: {
    marginTop: spacing.md,
    color: colors.ink,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '800',
    textAlign: 'center',
  },
  detalleVacio: {
    width: '100%',
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  accionVacio: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 13,
    backgroundColor: colors.primaryAction,
  },
  textoAccionVacio: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  presionado: {
    opacity: 0.76,
  },
});
