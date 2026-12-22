// Archivo: mobile/src/presentation/screens/PantallaAtajos.tsx
/** Reúne los accesos frecuentes en grupos claros y fáciles de encontrar. */
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { Icono, type NombreIcono } from '../components/Icono';
import {
  colors,
  fontSize,
  radius,
  shadow,
  spacing,
} from '../../core/theme/design-system';

interface Props {
  tieneRolPasajero: boolean;
  onBuscarViajes: () => void;
  onMisViajes: () => void;
  onPublicarViaje: () => void;
  onSolicitudes: () => void;
  onVehiculos: () => void;
  onConductor: () => void;
  onCobros: () => void;
  onPagos: () => void;
  onReservas: () => void;
  onPaquetes: () => void;
  onPerfil: () => void;
  onAmigos: () => void;
  onActividades: () => void;
  onNotificaciones: () => void;
  onConfiguracion: () => void;
  onAyuda: () => void;
}

interface AtajoFilaProps {
  icono: NombreIcono;
  titulo: string;
  detalle: string;
  onPress: () => void;
  destacado?: boolean;
  ultima?: boolean;
}

interface GrupoAtajos {
  id: string;
  titulo: string;
  items: AtajoFilaProps[];
}

function normalizarBusqueda(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR')
    .trim();
}

function AtajoFila({
  icono,
  titulo,
  detalle,
  onPress,
  destacado = false,
  ultima = false,
}: AtajoFilaProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titulo}. ${detalle}`}
      accessibilityHint={`Abre ${titulo.toLocaleLowerCase('es-AR')}.`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.fila,
        !ultima && styles.filaSeparada,
        pressed && styles.filaPresionada,
      ]}
    >
      <View style={[styles.iconoContenedor, destacado && styles.iconoDestacado]}>
        <Icono
          nombre={icono}
          tamano={17}
          color={destacado ? colors.onPrimary : colors.primaryDark}
        />
      </View>
      <View style={styles.textosFila}>
        <Text style={styles.tituloFila}>{titulo}</Text>
        <Text style={styles.detalleFila} numberOfLines={2}>{detalle}</Text>
      </View>
      <Icono nombre="chevron-right" tamano={16} color={colors.textMuted} />
    </Pressable>
  );
}

/** Pantalla centralizada de acciones, organizada por tarea y no por módulo técnico. */
export function AtajosScreen({
  tieneRolPasajero,
  onBuscarViajes,
  onMisViajes,
  onPublicarViaje,
  onSolicitudes,
  onVehiculos,
  onConductor,
  onCobros,
  onPagos,
  onReservas,
  onPaquetes,
  onPerfil,
  onAmigos,
  onActividades,
  onNotificaciones,
  onConfiguracion,
  onAyuda,
}: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [busquedaEnfocada, setBusquedaEnfocada] = useState(false);

  const grupos = useMemo<GrupoAtajos[]>(() => [
    {
      id: 'viajes',
      titulo: 'Viajes',
      items: [
        {
          icono: 'navigation',
          titulo: 'Mis viajes',
          detalle: 'Administrá tus publicaciones y viajes activos',
          onPress: onMisViajes,
        },
        {
          icono: 'plus-circle',
          titulo: 'Publicar viaje',
          detalle: 'Creá una publicación y ofrecé tus asientos',
          onPress: onPublicarViaje,
          destacado: true,
        },
        {
          icono: 'inbox',
          titulo: 'Solicitudes de pasajeros',
          detalle: 'Revisá reservas y respondé a quienes quieren viajar',
          onPress: onSolicitudes,
        },
        {
          icono: 'search',
          titulo: 'Buscar viajes',
          detalle: 'Encontrá un viaje para tu próximo destino',
          onPress: onBuscarViajes,
        },
        ...(tieneRolPasajero ? [
          {
            icono: 'calendar' as const,
            titulo: 'Mis reservas',
            detalle: 'Consultá tus solicitudes y viajes reservados',
            onPress: onReservas,
          },
          {
            icono: 'package' as const,
            titulo: 'Mis paquetes',
            detalle: 'Gestioná envíos, señas y reintegros',
            onPress: onPaquetes,
          },
        ] : []),
      ],
    },
    {
      id: 'conduccion',
      titulo: 'Vehículos y conducción',
      items: [
        {
          icono: 'car-front',
          titulo: 'Mis vehículos',
          detalle: 'Asociá, editá o administrá tus vehículos',
          onPress: onVehiculos,
        },
        {
          icono: 'shield',
          titulo: 'Conductor y licencia',
          detalle: 'Consultá tu habilitación, licencia y permisos',
          onPress: onConductor,
        },
      ],
    },
    {
      id: 'pagos',
      titulo: 'Pagos',
      items: [
        {
          icono: 'dollar-sign',
          titulo: 'Métodos de cobro',
          detalle: 'Mercado Pago, transferencias y datos para recibir pagos',
          onPress: onCobros,
        },
        ...(tieneRolPasajero ? [{
          icono: 'credit-card' as const,
          titulo: 'Métodos de pago',
          detalle: 'Administrá los medios que usás para reservar',
          onPress: onPagos,
        }] : []),
      ],
    },
    {
      id: 'cuenta',
      titulo: 'Tu cuenta',
      items: [
        {
          icono: 'user',
          titulo: 'Mi perfil',
          detalle: 'Editá tus datos, foto e información personal',
          onPress: onPerfil,
        },
        {
          icono: 'users',
          titulo: 'Amigos e invitaciones',
          detalle: 'Contactos, invitaciones y solicitudes',
          onPress: onAmigos,
        },
        {
          icono: 'activity',
          titulo: 'Mi actividad',
          detalle: 'Consultá tu historial y movimientos',
          onPress: onActividades,
        },
        {
          icono: 'bell',
          titulo: 'Notificaciones',
          detalle: 'Revisá las novedades de tus viajes y tu cuenta',
          onPress: onNotificaciones,
        },
        {
          icono: 'settings',
          titulo: 'Configuración',
          detalle: 'Apariencia y preferencias de la aplicación',
          onPress: onConfiguracion,
        },
      ],
    },
    {
      id: 'ayuda',
      titulo: 'Ayuda',
      items: [
        {
          icono: 'help-circle',
          titulo: 'Ayuda y soporte',
          detalle: 'Preguntas frecuentes, términos y privacidad',
          onPress: onAyuda,
        },
      ],
    },
  ], [
    tieneRolPasajero,
    onBuscarViajes,
    onMisViajes,
    onPublicarViaje,
    onSolicitudes,
    onVehiculos,
    onConductor,
    onCobros,
    onPagos,
    onReservas,
    onPaquetes,
    onPerfil,
    onAmigos,
    onActividades,
    onNotificaciones,
    onConfiguracion,
    onAyuda,
  ]);

  const gruposVisibles = useMemo(() => {
    const consulta = normalizarBusqueda(busqueda);
    if (!consulta) return grupos;

    return grupos
      .map(grupo => ({
        ...grupo,
        items: grupo.items.filter(item =>
          normalizarBusqueda(`${item.titulo} ${item.detalle}`).includes(consulta),
        ),
      }))
      .filter(grupo => grupo.items.length > 0);
  }, [busqueda, grupos]);

  const cantidadAccesos = grupos.reduce((total, grupo) => total + grupo.items.length, 0);
  const cantidadVisible = gruposVisibles.reduce((total, grupo) => total + grupo.items.length, 0);

  return (
    <ScreenContainer>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.contenido}
      >
        <View style={styles.cabecera}>
          <View style={styles.cabeceraTexto}>
            <Text style={styles.eyebrow}>RUTA COMPARTIDA</Text>
            <Text accessibilityRole="header" style={styles.tituloPantalla}>Tus atajos</Text>
            <Text style={styles.subtituloPantalla}>
              Accedé rápido a tus viajes, pagos y datos de cuenta.
            </Text>
          </View>
          <View style={styles.cabeceraIcono}>
            <Icono nombre="grid" tamano={20} color={colors.primaryDark} />
          </View>
        </View>

        <View style={[styles.busqueda, busquedaEnfocada && styles.busquedaEnfocada]}>
          <Icono nombre="search" tamano={18} color={colors.textMuted} />
          <TextInput
            accessibilityLabel="Buscar accesos"
            placeholder="Buscar una sección"
            placeholderTextColor={colors.textMuted}
            value={busqueda}
            onChangeText={setBusqueda}
            onFocus={() => setBusquedaEnfocada(true)}
            onBlur={() => setBusquedaEnfocada(false)}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            maxLength={60}
            style={styles.busquedaInput}
          />
          {busqueda.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Limpiar búsqueda"
              accessibilityHint="Borra el texto y muestra todos los accesos."
              hitSlop={8}
              onPress={() => setBusqueda('')}
              style={({ pressed }) => [styles.limpiarBusqueda, pressed && styles.filaPresionada]}
            >
              <Icono nombre="x-circle" tamano={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {busqueda.trim().length > 0 ? (
          <Text style={styles.resultadosBusqueda} accessibilityLiveRegion="polite">
            {cantidadVisible === 1 ? '1 acceso encontrado' : `${cantidadVisible} accesos encontrados`}
          </Text>
        ) : (
          <Text style={styles.totalAccesos}>{cantidadAccesos} accesos disponibles</Text>
        )}

        {gruposVisibles.length > 0 ? gruposVisibles.map(grupo => (
          <View key={grupo.id} style={styles.grupo}>
            <View style={styles.encabezadoGrupo}>
              <Text accessibilityRole="header" style={styles.tituloGrupo}>{grupo.titulo}</Text>
              <Text style={styles.cantidadGrupo}>{grupo.items.length}</Text>
            </View>
            <View style={styles.listaGrupo}>
              {grupo.items.map((item, indice) => (
                <AtajoFila
                  key={item.titulo}
                  {...item}
                  ultima={indice === grupo.items.length - 1}
                />
              ))}
            </View>
          </View>
        )) : (
          <View style={styles.vacio}>
            <View style={styles.vacioIcono}>
              <Icono nombre="search" tamano={22} color={colors.primaryDark} />
            </View>
            <Text style={styles.vacioTitulo}>No encontramos ese acceso</Text>
            <Text style={styles.vacioDetalle}>
              Probá con otro nombre o buscá por tarea, como viajes, vehículos o pagos.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setBusqueda('')}
              style={({ pressed }) => [styles.limpiarVacio, pressed && styles.filaPresionada]}
            >
              <Text style={styles.limpiarVacioTexto}>Ver todos los accesos</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl + 110,
    gap: spacing.sm,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  cabeceraTexto: { flex: 1, minWidth: 0, gap: 4 },
  eyebrow: {
    color: colors.primaryDark,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 1.05,
  },
  tituloPantalla: {
    color: colors.ink,
    fontSize: fontSize.xl + 1,
    lineHeight: 31,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  subtituloPantalla: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    maxWidth: 300,
  },
  cabeceraIcono: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primarySoftBorder,
  },
  busqueda: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  busquedaInput: {
    flex: 1,
    minWidth: 0,
    color: colors.ink,
    fontSize: 13,
    paddingVertical: spacing.sm,
  },
  busquedaEnfocada: {
    borderColor: colors.primaryAction,
    borderWidth: 1.5,
    backgroundColor: colors.primarySoftSurface,
  },
  limpiarBusqueda: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  resultadosBusqueda: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    paddingHorizontal: spacing.xs,
  },
  totalAccesos: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
    paddingHorizontal: spacing.xs,
  },
  grupo: { gap: spacing.xs },
  encabezadoGrupo: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
  },
  tituloGrupo: {
    color: colors.ink,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  cantidadGrupo: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  listaGrupo: {
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.card,
  },
  fila: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
  },
  filaPresionada: { backgroundColor: colors.background, opacity: 0.82 },
  filaSeparada: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  iconoContenedor: {
    width: 36,
    height: 36,
    borderRadius: 12,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  iconoDestacado: { backgroundColor: colors.primaryAction },
  textosFila: { flex: 1, minWidth: 0, gap: 2 },
  tituloFila: {
    color: colors.ink,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  detalleFila: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
  },
  vacio: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  vacioIcono: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  vacioTitulo: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  vacioDetalle: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  limpiarVacio: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  limpiarVacioTexto: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: '800',
  },
});
