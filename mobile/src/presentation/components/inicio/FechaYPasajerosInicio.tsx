// Archivo: mobile/src/presentation/components/inicio/FechaYPasajerosInicio.tsx
/**
 * Responsabilidad: configura la fecha de salida y la cantidad mínima de pasajeros.
 * No conoce la navegación ni la consulta de viajes.
 */
import type { Dispatch, SetStateAction } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, shadow } from '../../../core/theme/design-system';
import { CalendarPicker } from '../CalendarPicker';
import type { SeleccionFechas } from '../CalendarPicker';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaInicio.styles';
import { useIdioma } from '../../context/IdiomaContext';

interface Props {
  fecha: string;
  fechaManual: boolean;
  desde: string;
  hasta: string;
  calendarResetKey: number;
  solicitudAbrirCalendario: number;
  onChangeFecha: (seleccion: SeleccionFechas) => void;
  permitirRango?: boolean;
  pasajeros: string;
  onChangePasajeros: Dispatch<SetStateAction<string>>;
  variante?: 'busqueda' | 'alerta' | 'publicacion';
}

const MAXIMO_PASAJEROS = 4;

/** Devuelve una fecha local en formato AAAA-MM-DD sin convertirla a UTC. */
function fechaLocal(): string {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

const estilosBusqueda = StyleSheet.create({
  fila: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
    marginTop: 8,
    marginBottom: 0,
  },
  bloqueFecha: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  tarjetaPasajeros: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    height: 63,
    minHeight: 63,
    paddingTop: 9,
    borderRadius: 15,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  cabeceraPasajeros: {
    height: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 18,
  },
  etiquetaPasajeros: {
    color: colors.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
  },
  controlesPasajeros: {
    width: '100%',
    height: 28,
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 34,
    paddingRight: 24,
  },
  botonSimbolo: {
    width: 32,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonSimboloDeshabilitado: {
    opacity: 0.8,
  },
  numeroPasajeros: {
    minWidth: 24,
    textAlign: 'center',
    color: colors.ink,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});

const estilosAlerta = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'stretch',
    columnGap: spacing.sm,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  bloque: { flex: 1, minWidth: 0, gap: spacing.xs },
  etiqueta: {
    minHeight: 18,
    color: colors.ink,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  controlFecha: {
    minHeight: 60,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  calendarioInterior: { flex: 1, minWidth: 0, justifyContent: 'center' },
  bloquePasajeros: { flex: 1, minWidth: 0, gap: spacing.xs },
  controlPasajeros: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  botonMenos: {
    width: 36,
    height: 36,
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 0,
    backgroundColor: colors.background,
  },
  botonMas: {
    width: 36,
    height: 36,
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 0,
    backgroundColor: colors.primarySoft,
  },
  botonDeshabilitado: { opacity: 0.55, backgroundColor: colors.background },
  valor: {
    minWidth: 22,
    textAlign: 'center',
    color: colors.ink,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});

/** Configura salida y pasajeros; la variante alerta no modifica Buscar viajes. */
export function FechaYPasajerosInicio({
  fecha,
  fechaManual,
  desde,
  hasta,
  calendarResetKey,
  solicitudAbrirCalendario,
  onChangeFecha,
  permitirRango = true,
  pasajeros,
  onChangePasajeros,
  variante,
}: Props) {
  const hoy = fechaLocal();
  const fechaSeleccionada = fechaManual ? fecha : '';
  const { t } = useIdioma();

  const esAlerta = variante === 'alerta';
  const esBusqueda = variante === 'busqueda';
  const esPublicacion = variante === 'publicacion';

  const cantidadIngresada = Number(pasajeros);
  const cantidad = Math.max(
    1,
    Math.min(
      MAXIMO_PASAJEROS,
      Number.isSafeInteger(cantidadIngresada) ? cantidadIngresada : 1,
    ),
  );

  const cambiarPasajeros = (delta: number) => {
    const siguiente = Math.max(
      1,
      Math.min(MAXIMO_PASAJEROS, cantidad + delta),
    );

    if (siguiente === cantidad) return;

    void Haptics.selectionAsync().catch(() => undefined);
    onChangePasajeros(String(siguiente));
  };

  // Publicar viaje usa el mismo calendario compacto de Buscar/Alertas, pero con fecha única y sin selector de pasajeros.
  if (esPublicacion) {
    return (
      <View style={estilosBusqueda.fila}>
        <View style={estilosBusqueda.bloqueFecha}>
          <CalendarPicker
            key={calendarResetKey}
            fecha={fechaSeleccionada}
            desde=""
            hasta=""
            placeholder={t('home.chooseDate')}
            label={t('home.departureDate')}
            compacto
            tarjetaCompacta
            completada={Boolean(fechaSeleccionada)}
            permitirRango={false}
            abrirEnSolicitud={solicitudAbrirCalendario}
            minDate={hoy}
            onChange={onChangeFecha}
          />
        </View>
      </View>
    );
  }

  if (esBusqueda) {
    return (
      <View style={estilosBusqueda.fila}>
        <View style={estilosBusqueda.bloqueFecha}>
          <CalendarPicker
            key={calendarResetKey}
            fecha={fechaSeleccionada}
            desde={desde}
            hasta={hasta}
            placeholder={t('home.chooseDate')}
            label={t('home.departureDate')}
            compacto
            tarjetaCompacta
            completada={Boolean(fechaSeleccionada || (desde && hasta))}
            permitirRango={permitirRango}
            abrirEnSolicitud={solicitudAbrirCalendario}
            minDate={hoy}
            onChange={onChangeFecha}
          />
        </View>

        <View style={estilosBusqueda.tarjetaPasajeros}>
          <View style={estilosBusqueda.cabeceraPasajeros}>
            <Icono
              nombre="users"
              tamano={15}
              color={colors.textMuted}
            />
            <Text style={estilosBusqueda.etiquetaPasajeros}>
              {t('home.passengers')}
            </Text>
          </View>

          <View style={estilosBusqueda.controlesPasajeros}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('home.oneLessPassenger')}
              accessibilityHint="El mínimo es de un pasajero."
              accessibilityState={{ disabled: cantidad <= 1 }}
              disabled={cantidad <= 1}
              hitSlop={6}
              onPress={() => cambiarPasajeros(-1)}
              style={({ pressed }) => [
                estilosBusqueda.botonSimbolo,
                cantidad <= 1 && estilosBusqueda.botonSimboloDeshabilitado,
                pressed && cantidad > 1 && styles.botonStepperPresionado,
              ]}
            >
              <Icono nombre="minus" tamano={20} color={colors.textMuted} />
            </Pressable>

            <Text
              accessibilityLabel={t('home.passengerCount').replace(
                '{count}',
                String(cantidad),
              )}
              accessibilityLiveRegion="polite"
              style={estilosBusqueda.numeroPasajeros}
            >
              {cantidad}
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('home.oneMorePassenger')}
              accessibilityHint="El máximo es de cuatro pasajeros."
              accessibilityState={{
                disabled: cantidad >= MAXIMO_PASAJEROS,
              }}
              disabled={cantidad >= MAXIMO_PASAJEROS}
              hitSlop={6}
              onPress={() => cambiarPasajeros(1)}
              style={({ pressed }) => [
                estilosBusqueda.botonSimbolo,
                cantidad >= MAXIMO_PASAJEROS &&
                  estilosBusqueda.botonSimboloDeshabilitado,
                pressed &&
                  cantidad < MAXIMO_PASAJEROS &&
                  styles.botonStepperPresionado,
              ]}
            >
              <Icono nombre="plus" tamano={20} color={colors.primaryDark} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={esAlerta ? estilosAlerta.fila : styles.filaFechaPasajeros}>
      <View style={esAlerta ? estilosAlerta.bloque : styles.bloqueFecha}>
        {!esAlerta && (
          <Text style={styles.etiquetaFechaTexto}>
            {t('home.departureDate')}
          </Text>
        )}

        <View
          style={
            esAlerta
              ? estilosAlerta.controlFecha
              : styles.calendarioEnFila
          }
        >
          <View
            style={
              esAlerta
                ? estilosAlerta.calendarioInterior
                : undefined
            }
          >
            <CalendarPicker
              key={calendarResetKey}
              fecha={fechaSeleccionada}
              desde={desde}
              hasta={hasta}
              placeholder={t('home.chooseDate')}
              compacto={!esAlerta}
              completada={Boolean(fechaSeleccionada || (desde && hasta))}
              permitirRango={permitirRango}
              abrirEnSolicitud={solicitudAbrirCalendario}
              minDate={hoy}
              onChange={onChangeFecha}
            />
          </View>
        </View>
      </View>

      <View
        style={
          esAlerta
            ? estilosAlerta.bloquePasajeros
            : styles.chipPasajeros
        }
      >
        {esAlerta ? (
          <Text style={estilosAlerta.etiqueta}>
            {t('home.passengers')}
          </Text>
        ) : (
          <View style={styles.etiquetaControl}>
            <Icono
              nombre="users"
              tamano={16}
              color={colors.textMuted}
            />
            <Text style={styles.chipPasajerosTitulo}>
              {t('home.passengers')}
            </Text>
          </View>
        )}

        <View
          style={
            esAlerta
              ? estilosAlerta.controlPasajeros
              : styles.stepperPasajerosCompacto
          }
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.oneLessPassenger')}
            accessibilityHint="El mínimo es de un pasajero."
            accessibilityState={{ disabled: cantidad <= 1 }}
            disabled={cantidad <= 1}
            hitSlop={6}
            onPress={() => cambiarPasajeros(-1)}
            style={({ pressed }) => [
              esAlerta
                ? estilosAlerta.botonMenos
                : styles.botonStepperCompacto,
              esAlerta &&
                cantidad <= 1 &&
                estilosAlerta.botonDeshabilitado,
              !esAlerta &&
                cantidad <= 1 &&
                styles.botonStepperDeshabilitado,
              pressed && cantidad > 1 && styles.botonStepperPresionado,
            ]}
          >
            <Icono
              nombre="minus"
              tamano={18}
              color={
                cantidad <= 1
                  ? colors.textMuted
                  : colors.primaryDark
              }
            />
          </Pressable>

          <Text
            accessibilityLabel={t('home.passengerCount').replace(
              '{count}',
              String(cantidad),
            )}
            accessibilityLiveRegion="polite"
            style={
              esAlerta
                ? estilosAlerta.valor
                : styles.valorStepperCompacto
            }
          >
            {cantidad}
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.oneMorePassenger')}
            accessibilityHint="El máximo es de cuatro pasajeros."
            accessibilityState={{
              disabled: cantidad >= MAXIMO_PASAJEROS,
            }}
            disabled={cantidad >= MAXIMO_PASAJEROS}
            hitSlop={6}
            onPress={() => cambiarPasajeros(1)}
            style={({ pressed }) => [
              esAlerta
                ? estilosAlerta.botonMas
                : styles.botonStepperCompacto,
              esAlerta &&
                cantidad >= MAXIMO_PASAJEROS &&
                estilosAlerta.botonDeshabilitado,
              !esAlerta &&
                cantidad >= MAXIMO_PASAJEROS &&
                styles.botonStepperDeshabilitado,
              pressed &&
                cantidad < MAXIMO_PASAJEROS &&
                styles.botonStepperPresionado,
            ]}
          >
            <Icono
              nombre="plus"
              tamano={20}
              color={
                cantidad >= MAXIMO_PASAJEROS
                  ? colors.textMuted
                  : colors.primaryDark
              }
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}