// Archivo: mobile/src/presentation/components/adjuntos/CamaraAdjuntoChat.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { colors, fontSize, spacing } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import { useIdioma } from '../../context/IdiomaContext';

export interface FotoCapturadaChat {
  uri: string;
  width: number;
  height: number;
}

interface Props {
  visible: boolean;
  onCancelar: () => void;
  onConfirmar: (foto: FotoCapturadaChat) => void;
}

/** Captura dentro de la app para que las acciones de cámara respeten el idioma elegido. */
export function CamaraAdjuntoChat({ visible, onCancelar, onConfirmar }: Props) {
  const { t } = useIdioma();
  const [permiso, solicitarPermiso] = useCameraPermissions();
  const [foto, setFoto] = useState<FotoCapturadaChat | null>(null);
  const [capturando, setCapturando] = useState(false);
  const [camaraLista, setCamaraLista] = useState(false);
  const [linterna, setLinterna] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const camaraRef = useRef<CameraView | null>(null);

  useEffect(() => {
    if (visible) return;
    setFoto(null);
    setError(null);
    setCamaraLista(false);
    setLinterna(false);
    setCapturando(false);
  }, [visible]);

  const cancelar = () => {
    setFoto(null);
    setError(null);
    setCamaraLista(false);
    setLinterna(false);
    setCapturando(false);
    onCancelar();
  };

  const tomarFoto = async () => {
    if (!camaraRef.current || !camaraLista || capturando) return;
    setCapturando(true);
    setError(null);
    try {
      const imagen = await camaraRef.current.takePictureAsync({
        quality: 0.7,
        exif: false,
      });
      if (!imagen?.uri) throw new Error(t('chat.cameraCaptureError'));
      setFoto({
        uri: imagen.uri,
        width: imagen.width,
        height: imagen.height,
      });
    } catch {
      setError(t('chat.cameraCaptureError'));
    } finally {
      setCapturando(false);
    }
  };

  const permitirCamara = async () => {
    setError(null);
    try {
      if (permiso?.canAskAgain === false) {
        await Linking.openSettings();
        return;
      }
      await solicitarPermiso();
    } catch {
      setError(t('chat.cameraUnavailable'));
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={cancelar}
    >
      <SafeAreaView style={styles.segura} edges={['top', 'bottom']}>
        <View style={styles.cabecera}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('chat.cameraClose')}
            onPress={cancelar}
            hitSlop={10}
            style={styles.cerrar}
          >
            <Icono nombre="x" tamano={22} color={colors.onPrimary} />
          </Pressable>
          <Text style={styles.titulo}>{t('chat.cameraTitle')}</Text>
          {!foto && permiso?.granted ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(linterna ? 'chat.cameraTorchOff' : 'chat.cameraTorchOn')}
              onPress={() => setLinterna(valor => !valor)}
              style={styles.cerrar}
            >
              <Icono nombre={linterna ? 'sun' : 'zap'} tamano={20} color={colors.onPrimary} />
            </Pressable>
          ) : <View style={styles.espaciador} />}
        </View>

        {foto ? (
          <View style={styles.preview}>
            <Image source={{ uri: foto.uri }} resizeMode="contain" style={styles.imagenPreview} />
          </View>
        ) : permiso?.granted ? (
          <View style={styles.vistaCamara}>
            <CameraView
              ref={camaraRef}
              style={StyleSheet.absoluteFill}
              facing="back"
              active={visible && Boolean(permiso.granted)}
              enableTorch={linterna}
              onCameraReady={() => setCamaraLista(true)}
              onMountError={() => setError(t('chat.cameraUnavailable'))}
            />
            <View pointerEvents="none" style={styles.guiaCamara}>
              <View style={styles.esquinas}>
                <View style={[styles.esquina, styles.superiorIzquierda]} />
                <View style={[styles.esquina, styles.superiorDerecha]} />
                <View style={[styles.esquina, styles.inferiorIzquierda]} />
                <View style={[styles.esquina, styles.inferiorDerecha]} />
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.permiso}>
            <View style={styles.iconoPermiso}>
              <Icono nombre="camera" tamano={30} color={colors.primaryAction} />
            </View>
            <Text style={styles.permisoTitulo}>{t('chat.cameraPermissionTitle')}</Text>
            <Text style={styles.permisoDetalle}>{t('chat.cameraPermissionDescription')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => { void permitirCamara(); }}
              style={({ pressed }) => [styles.botonPermiso, pressed && styles.presionado]}
            >
              <Text style={styles.botonPermisoTexto}>
                {permiso?.canAskAgain === false
                  ? t('chat.cameraPermissionSettings')
                  : t('chat.cameraPermissionAllow')}
              </Text>
            </Pressable>
          </View>
        )}

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        {foto ? (
          <View style={styles.acciones}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setFoto(null);
                setCamaraLista(false);
                setError(null);
              }}
              style={({ pressed }) => [styles.botonSecundario, pressed && styles.presionado]}
            >
              <Icono nombre="refresh-cw" tamano={17} color={colors.onPrimary} />
              <Text style={styles.textoBoton}>{t('chat.cameraRetake')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => onConfirmar(foto)}
              style={({ pressed }) => [styles.botonPrincipal, pressed && styles.presionado]}
            >
              <Icono nombre="check" tamano={18} color={colors.onPrimary} />
              <Text style={styles.textoBoton}>{t('chat.cameraUsePhoto')}</Text>
            </Pressable>
          </View>
        ) : permiso?.granted ? (
          <View style={styles.accionesCaptura}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chat.cameraTakePhoto')}
              accessibilityState={{ disabled: !camaraLista || capturando }}
              disabled={!camaraLista || capturando}
              onPress={() => { void tomarFoto(); }}
              style={({ pressed }) => [
                styles.botonCaptura,
                (!camaraLista || capturando) && styles.botonDeshabilitado,
                pressed && camaraLista && styles.presionado,
              ]}
            >
              {capturando
                ? <ActivityIndicator color={colors.primaryDark} />
                : <View style={styles.centroCaptura} />}
            </Pressable>
            <Text style={styles.ayudaCaptura}>{t('chat.cameraTakePhoto')}</Text>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  segura: { flex: 1, backgroundColor: '#0C1729' },
  cabecera: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  cerrar: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  espaciador: { width: 42, height: 42 },
  titulo: { flex: 1, color: colors.onPrimary, fontSize: fontSize.md, fontWeight: '800', textAlign: 'center' },
  vistaCamara: { flex: 1, overflow: 'hidden', backgroundColor: '#070D18' },
  preview: { flex: 1, backgroundColor: '#070D18', justifyContent: 'center', alignItems: 'center' },
  imagenPreview: { width: '100%', height: '100%' },
  guiaCamara: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  esquinas: { width: '78%', maxWidth: 290, aspectRatio: 0.8, position: 'relative' },
  esquina: { position: 'absolute', width: 34, height: 34, borderColor: '#FFFFFF', borderWidth: 0 },
  superiorIzquierda: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 13 },
  superiorDerecha: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 13 },
  inferiorIzquierda: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 13 },
  inferiorDerecha: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 13 },
  permiso: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
  iconoPermiso: { width: 68, height: 68, borderRadius: 23, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  permisoTitulo: { color: colors.onPrimary, fontSize: fontSize.lg, fontWeight: '800', textAlign: 'center' },
  permisoDetalle: { maxWidth: 320, color: 'rgba(255,255,255,0.76)', fontSize: fontSize.sm, lineHeight: 21, textAlign: 'center' },
  botonPermiso: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, borderRadius: 24, backgroundColor: colors.primaryAction },
  botonPermisoTexto: { color: colors.onPrimary, fontSize: fontSize.sm, fontWeight: '800' },
  acciones: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  botonSecundario: { flex: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.14)' },
  botonPrincipal: { flex: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: 25, backgroundColor: colors.primaryAction },
  textoBoton: { color: colors.onPrimary, fontSize: fontSize.sm, fontWeight: '800' },
  accionesCaptura: { minHeight: 130, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingBottom: spacing.md },
  botonCaptura: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.onPrimary, borderWidth: 5, borderColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center' },
  centroCaptura: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.primaryAction, borderWidth: 2, borderColor: colors.onPrimary },
  botonDeshabilitado: { opacity: 0.45 },
  ayudaCaptura: { color: 'rgba(255,255,255,0.8)', fontSize: fontSize.xs, fontWeight: '600' },
  error: { color: '#FFC3B8', fontSize: fontSize.sm, textAlign: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  presionado: { opacity: 0.82, transform: [{ scale: 0.98 }] },
});
