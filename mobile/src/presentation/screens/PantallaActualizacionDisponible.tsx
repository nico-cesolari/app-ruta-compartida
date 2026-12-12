// Archivo: mobile/src/presentation/screens/PantallaActualizacionDisponible.tsx
/** Informa sobre una versión nueva y guía la actualización de la aplicación. */
// Pantalla de actualización obligatoria: hoja inferior sobre Inicio.
import React from 'react';
import { colors } from '../../core/theme/theme';
import { useAuth } from '../context/AuthContext';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Bell,
  CalendarDays,
  Check,
  Circle,
  Download,
  ShieldCheck,
} from 'lucide-react-native';

interface Props {
  versionActual: string;
  versionDisponible: string;
  urlActualizacion: string;
}

export function PantallaActualizacionDisponible({
  versionActual,
  versionDisponible,
  urlActualizacion,
}: Props) {
  const { alertar, renderDialogo, renderToast } = useDialogosAplicacion();
  const { usuario } = useAuth();
  const nombreVisible = usuario?.nombre?.trim().split(/\s+/)[0] || 'viajero';

  const actualizar = async () => {
    try {
      if (!/^https:\/\//i.test(urlActualizacion.trim())) {
        throw new Error('El enlace oficial de actualización no está configurado.');
      }
      const soportada = await Linking.canOpenURL(urlActualizacion);
      if (!soportada) {
        throw new Error('El enlace de actualización no está disponible en este dispositivo.');
      }
      await Linking.openURL(urlActualizacion);
    } catch (error) {
      alertar(
        'No pudimos abrir la actualización',
        error instanceof Error ? error.message : 'Probá de nuevo en unos instantes.',
      );
    }
  };

  return (
    <View style={styles.raiz}>
      <View style={styles.inicio}>
        <View style={styles.cabeceraInicio}>
          <View style={styles.saludoTextos}>
            <Text style={styles.saludo}>Hola, {nombreVisible}</Text>
            <Text style={styles.tituloInicio}>Encontrá tu próximo viaje</Text>
          </View>
          <View style={styles.campana} accessibilityLabel="Notificaciones">
            <Bell size={23} color={colors.ink} strokeWidth={2} />
          </View>
        </View>

        <View style={styles.tarjetaBusqueda}>
          <View style={styles.filasRuta}>
            <View pointerEvents="none" style={styles.conectoresRuta}>
              <View style={styles.circuloOrigen}>
                <Circle size={14} color={colors.primaryDark} strokeWidth={2} />
              </View>
              <View style={styles.lineaRuta} />
              <View style={styles.circuloDestino} />
            </View>
            <View style={styles.camposRuta}>
              <View style={styles.campoRuta}>
                <Text style={styles.etiquetaCampo}>Desde</Text>
                <Text style={styles.valorCampo}>Elegí origen</Text>
              </View>
              <View style={styles.divisorCampo} />
              <View style={styles.campoRuta}>
                <Text style={styles.etiquetaCampo}>Hasta</Text>
                <Text style={styles.valorCampo}>Elegí destino</Text>
              </View>
            </View>
          </View>
          <View style={styles.selectorFecha}>
            <View style={styles.iconoFecha}>
              <CalendarDays size={20} color={colors.primaryDark} strokeWidth={2} />
            </View>
            <Text style={styles.textoFecha}>Seleccionar fecha</Text>
          </View>
        </View>

        <View style={styles.separadorInicio} />
        <View style={styles.botonBuscarFondo}>
          <Text style={styles.botonBuscarTexto}>Buscar viajes</Text>
        </View>
      </View>

      <View pointerEvents="none" style={styles.oscurecimiento} />

      <View
        style={styles.hoja}
        accessibilityViewIsModal
        accessibilityLabel="Actualización obligatoria"
      >
        <View style={styles.manija} />

        <View style={styles.iconoDescarga}>
          <Download size={32} color={colors.primaryAction} strokeWidth={2} />
        </View>

        <Text style={styles.tituloHoja}>Nueva actualización disponible</Text>
        <Text style={styles.descripcion}>
          Preparamos mejoras y correcciones para que tu experiencia sea más simple, rápida y confiable.
        </Text>

        <View style={styles.beneficios}>
          <View style={styles.filaBeneficio}>
            <View style={styles.iconoBeneficio}>
              <Check size={16} color={colors.success} strokeWidth={2} />
            </View>
            <Text style={styles.textoBeneficio}>
              Mejoras de estabilidad y rendimiento
            </Text>
          </View>
          <View style={styles.filaBeneficio}>
            <View style={styles.iconoBeneficio}>
              <ShieldCheck size={16} color={colors.success} strokeWidth={2} />
            </View>
            <Text style={styles.textoBeneficio}>
              Una experiencia más segura y cuidada
            </Text>
          </View>
        </View>

        <View style={styles.tarjetaVersiones}>
          <View style={styles.columnaVersion}>
            <Text style={styles.etiquetaVersion}>Versión instalada</Text>
            <Text style={styles.valorVersion}>{versionActual}</Text>
          </View>
          <View style={styles.columnaVersion}>
            <Text style={styles.etiquetaVersion}>Nueva versión</Text>
            <Text style={styles.valorVersionNueva}>{versionDisponible}</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Actualizar ahora"
          onPress={() => { void actualizar(); }}
          style={({ pressed }) => [
            styles.botonActualizar,
            pressed && styles.botonActualizarPresionado,
          ]}
        >
          <Text style={styles.textoBotonActualizar}>Actualizar ahora</Text>
        </Pressable>

        <Text style={styles.notaObligatoria}>
          Esta actualización es obligatoria para seguir usando la app.
        </Text>
      </View>
      {renderDialogo}
      {renderToast}
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: {
    flex: 1,
    backgroundColor: colors.background,
  },
  inicio: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 56,
  },
  cabeceraInicio: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  saludoTextos: {
    flex: 1,
    paddingRight: 12,
  },
  saludo: {
    color: colors.primaryDark,
    fontSize: 16,
    fontWeight: '600',
  },
  tituloInicio: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: '700',
    marginTop: 4,
  },
  campana: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tarjetaBusqueda: {
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingTop: 7,
    paddingBottom: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
  },
  filasRuta: {
    flexDirection: 'row',
  },
  conectoresRuta: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
  },
  circuloOrigen: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    backgroundColor: colors.surface,
  },
  lineaRuta: {
    position: 'absolute',
    top: 20,
    bottom: 20,
    width: 1,
    backgroundColor: colors.primaryDark,
  },
  circuloDestino: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primaryDark,
    zIndex: 1,
  },
  camposRuta: {
    flex: 1,
  },
  campoRuta: {
    minHeight: 52,
    justifyContent: 'center',
    gap: 3,
  },
  etiquetaCampo: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  valorCampo: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '400',
  },
  divisorCampo: {
    height: 1,
    backgroundColor: colors.border,
  },
  selectorFecha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    minHeight: 42,
  },
  iconoFecha: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  textoFecha: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  separadorInicio: {
    height: 1,
    backgroundColor: colors.border,
    marginTop: 18,
    marginHorizontal: 16,
  },
  botonBuscarFondo: {
    height: 54,
    borderRadius: 22,
    marginHorizontal: 16,
    marginTop: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  botonBuscarTexto: {
    color: colors.primaryDark,
    fontSize: 15,
    fontWeight: '700',
  },
  oscurecimiento: {
    ...StyleSheet.absoluteFill,
    zIndex: 1,
    backgroundColor: 'rgba(23,32,51,0.55)',
  },
  hoja: {
    position: 'absolute',
    zIndex: 2,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    gap: 14,
    paddingTop: 12,
    paddingHorizontal: 24,
    paddingBottom: 44,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  manija: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  iconoDescarga: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tituloHoja: {
    color: colors.ink,
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '700',
    letterSpacing: -0.45,
    textAlign: 'center',
  },
  descripcion: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
    textAlign: 'center',
  },
  beneficios: {
    width: '100%',
    gap: 10,
  },
  filaBeneficio: {
    width: '100%',
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconoBeneficio: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.successBg,
  },
  textoBeneficio: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '500',
  },
  tarjetaVersiones: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
  },
  columnaVersion: {
    flex: 1,
    gap: 5,
  },
  etiquetaVersion: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '400',
  },
  valorVersion: {
    color: colors.ink,
    fontSize: 17,
    lineHeight: 21,
    fontWeight: '700',
  },
  valorVersionNueva: {
    color: colors.primaryDark,
    fontSize: 17,
    lineHeight: 21,
    fontWeight: '700',
  },
  botonActualizar: {
    width: '100%',
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.primaryDark,
  },
  botonActualizarPresionado: {
    opacity: 0.86,
  },
  textoBotonActualizar: {
    color: colors.surface,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700',
  },
  notaObligatoria: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
});
