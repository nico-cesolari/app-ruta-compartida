// Archivo: mobile/src/presentation/screens/PantallaEscanearQr.tsx
/** Lector QR para resolver enlaces y datos compartidos desde un viaje. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { colors, fontSize, radius, shadow, spacing } from '../../core/theme/theme';
import { Encabezado } from '../components/Encabezado';
import { Icono } from '../components/Icono';
import { ScreenContainer } from '../components/ScreenContainer';

interface Props {
  onVolver: () => void;
}

function enlaceAbrible(valor: string): boolean {
  try {
    const protocolo = new URL(valor.trim()).protocol.toLowerCase();
    return ['https:', 'http:', 'mercadopago:', 'meli:', 'rutacompartida:'].includes(protocolo);
  } catch {
    return false;
  }
}

export function PantallaEscanearQr({ onVolver }: Props) {
  const [permiso, solicitarPermiso] = useCameraPermissions();
  const [resultado, setResultado] = useState<string | null>(null);
  const [errorCamara, setErrorCamara] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [linternaActiva, setLinternaActiva] = useState(false);
  const solicitudPermisoIniciada = useRef(false);
  const resultadoProcesado = useRef(false);

  useEffect(() => {
    if (!permiso || permiso.granted || !permiso.canAskAgain || solicitudPermisoIniciada.current) return;
    solicitudPermisoIniciada.current = true;
    void solicitarPermiso().catch(() => {
      setErrorCamara('No pudimos solicitar el permiso de cámara.');
    });
  }, [permiso, solicitarPermiso]);

  const recibirCodigo = useCallback((evento: BarcodeScanningResult) => {
    const contenido = evento.data.trim();
    if (!contenido || resultadoProcesado.current) return;
    resultadoProcesado.current = true;
    setResultado(contenido);
    setErrorAccion(null);
    setLinternaActiva(false);
  }, []);

  const escanearOtro = () => {
    resultadoProcesado.current = false;
    setResultado(null);
    setErrorAccion(null);
    setErrorCamara(null);
  };

  const abrirEnlace = async () => {
    if (!resultado || !enlaceAbrible(resultado)) return;
    try {
      await Linking.openURL(resultado);
    } catch {
      setErrorAccion('No pudimos abrir el enlace. Podés compartir el contenido escaneado.');
    }
  };

  const compartirResultado = async () => {
    if (!resultado) return;
    try {
      await Share.share({ message: resultado });
    } catch {
      setErrorAccion('No pudimos compartir el contenido escaneado.');
    }
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.contenido}>
        <Encabezado titulo="Escanear QR" onVolver={onVolver} />
        {resultado ? (
          <View style={styles.resultado}>
            <View style={styles.resultadoIcono}>
              <Icono nombre="check-circle" tamano={24} color={colors.success} />
            </View>
            <Text style={styles.resultadoTitulo}>Código leído</Text>
            <Text selectable style={styles.resultadoTexto}>{resultado}</Text>
            {enlaceAbrible(resultado) ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Abrir enlace escaneado"
                onPress={() => { void abrirEnlace(); }}
                style={({ pressed }) => [styles.accionPrincipal, pressed && styles.accionPresionada]}
              >
                <Icono nombre="external-link" tamano={18} color={colors.onPrimary} />
                <Text style={styles.accionPrincipalTexto}>Abrir enlace</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Compartir contenido escaneado"
              onPress={() => { void compartirResultado(); }}
              style={({ pressed }) => [styles.accionSecundaria, pressed && styles.accionPresionada]}
            >
              <Icono nombre="share-2" tamano={18} color={colors.primaryDark} />
              <Text style={styles.accionSecundariaTexto}>Compartir contenido</Text>
            </Pressable>
            {errorAccion ? <Text accessibilityRole="alert" style={styles.error}>{errorAccion}</Text> : null}
            <Pressable accessibilityRole="button" onPress={escanearOtro} style={styles.escanearOtro}>
              <Text style={styles.escanearOtroTexto}>Escanear otro código</Text>
            </Pressable>
          </View>
        ) : !permiso?.granted ? (
          <View style={styles.permiso}>
            <View style={styles.permisoIcono}>
              <Icono nombre="camera" tamano={27} color={colors.primaryDark} />
            </View>
            <Text style={styles.permisoTitulo}>Acceso a la cámara</Text>
            <Text style={styles.permisoDetalle}>
              {permiso?.canAskAgain === false
                ? 'El acceso está desactivado. Habilitalo en los ajustes del dispositivo para escanear códigos.'
                : 'Necesitamos la cámara para leer el código QR.'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (permiso?.canAskAgain === false) {
                  void Linking.openSettings();
                } else {
                  solicitudPermisoIniciada.current = true;
                  void solicitarPermiso().catch(() => setErrorCamara('No pudimos solicitar el permiso de cámara.'));
                }
              }}
              style={styles.accionPrincipal}
            >
              <Text style={styles.accionPrincipalTexto}>
                {permiso?.canAskAgain === false ? 'Abrir ajustes' : 'Permitir cámara'}
              </Text>
            </Pressable>
            {errorCamara ? <Text accessibilityRole="alert" style={styles.error}>{errorCamara}</Text> : null}
          </View>
        ) : (
          <>
            <View style={styles.ayudaEscaneo}>
              <View style={styles.ayudaEscaneoIcono}>
                <Icono nombre="qr-code" tamano={20} color={colors.primaryDark} />
              </View>
              <View style={styles.ayudaEscaneoTextos}>
                <Text style={styles.ayudaEscaneoTitulo}>Enfocá el código QR</Text>
                <Text style={styles.ayudaEscaneoDetalle}>Mantenelo dentro de las esquinas para leerlo automáticamente.</Text>
              </View>
            </View>
            <View style={styles.camaraGrupo}>
              <View style={styles.camaraMarco}>
                <CameraView
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  active={Boolean(permiso?.granted) && !resultado}
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={recibirCodigo}
                  onMountError={evento => setErrorCamara(evento.message || 'No pudimos iniciar la cámara.')}
                  enableTorch={linternaActiva}
                />
                <View pointerEvents="none" style={styles.guiaCamara}>
                  <View style={styles.marcoEscaneo}>
                    <View style={[styles.esquina, styles.esquinaSuperiorIzquierda]} />
                    <View style={[styles.esquina, styles.esquinaSuperiorDerecha]} />
                    <View style={[styles.esquina, styles.esquinaInferiorIzquierda]} />
                    <View style={[styles.esquina, styles.esquinaInferiorDerecha]} />
                    <View style={styles.lineaEscaneo} />
                  </View>
                </View>
                <Text style={styles.textoGuia}>Alineá el QR dentro de las esquinas</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={linternaActiva ? 'Apagar linterna' : 'Encender linterna'}
                  onPress={() => setLinternaActiva(valor => !valor)}
                  style={({ pressed }) => [styles.botonLinterna, pressed && styles.accionPresionada]}
                >
                  <Icono nombre={linternaActiva ? 'sun' : 'zap'} tamano={19} color={colors.onPrimary} />
                </Pressable>
              </View>
              {errorCamara ? <Text accessibilityRole="alert" style={styles.error}>{errorCamara}</Text> : null}
            </View>
          </>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: { flex: 1, paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.md },
  ayudaEscaneo: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  ayudaEscaneoIcono: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  ayudaEscaneoTextos: { flex: 1, minWidth: 0, gap: 2 },
  ayudaEscaneoTitulo: { color: colors.ink, fontSize: fontSize.sm, fontWeight: '800' },
  ayudaEscaneoDetalle: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  camaraGrupo: { flex: 1, minHeight: 0, gap: spacing.xs },
  camaraMarco: {
    minHeight: 300,
    flex: 1,
    maxHeight: 520,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 28,
    backgroundColor: '#101A2F',
    ...shadow.card,
  },
  guiaCamara: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingTop: spacing.xl },
  marcoEscaneo: { width: '78%', maxWidth: 248, aspectRatio: 1, position: 'relative', transform: [{ translateY: 76 }] },
  esquina: { position: 'absolute', width: 34, height: 34, borderColor: '#FFFFFF', borderWidth: 0 },
  esquinaSuperiorIzquierda: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 },
  esquinaSuperiorDerecha: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 },
  esquinaInferiorIzquierda: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 },
  esquinaInferiorDerecha: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 },
  lineaEscaneo: {
    position: 'absolute',
    left: 26,
    right: 26,
    top: '50%',
    height: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    opacity: 0.9,
  },
  textoGuia: {
    position: 'absolute',
    bottom: spacing.xl,
    alignSelf: 'center',
    maxWidth: '90%',
    color: '#FFFFFF',
    fontSize: fontSize.sm,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: 'rgba(12, 22, 39, 0.68)',
  },
  botonLinterna: {
    position: 'absolute',
    right: spacing.md,
    top: spacing.md,
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 27, 61, 0.82)',
  },
  permiso: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, ...shadow.card },
  permisoIcono: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft, marginBottom: spacing.md },
  permisoTitulo: { color: colors.ink, fontSize: fontSize.lg, fontWeight: '800', marginBottom: spacing.xs },
  permisoDetalle: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'center', maxWidth: 300, marginBottom: spacing.lg },
  resultado: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, gap: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, ...shadow.card },
  resultadoIcono: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.successBg },
  resultadoTitulo: { color: colors.ink, fontSize: fontSize.lg, fontWeight: '800' },
  resultadoTexto: { width: '100%', maxHeight: 132, color: colors.text, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'center' },
  accionPrincipal: { minHeight: 50, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.primaryAction },
  accionPrincipalTexto: { color: colors.onPrimary, fontSize: fontSize.sm, fontWeight: '800' },
  accionSecundaria: { minHeight: 48, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface },
  accionSecundariaTexto: { color: colors.primaryDark, fontSize: fontSize.sm, fontWeight: '700' },
  accionPresionada: { opacity: 0.78 },
  escanearOtro: { minHeight: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm },
  escanearOtroTexto: { color: colors.primaryDark, fontSize: fontSize.sm, fontWeight: '800' },
  error: { color: colors.danger, fontSize: fontSize.sm, lineHeight: 19 },
});
