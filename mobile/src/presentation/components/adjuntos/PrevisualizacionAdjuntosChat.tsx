// Archivo: mobile/src/presentation/components/adjuntos/PrevisualizacionAdjuntosChat.tsx
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import type { ArchivoAdjuntoLocal } from '../../../data/datasources/ViajesApi';
import { Icono } from '../Icono';
import { useIdioma } from '../../context/IdiomaContext';
import { HojaInferior } from '../HojaInferior';
import { BotonAccion } from '../BotonAccion';
import { styles, coloresAdjuntosChat as C } from '../../styles/MenuAdjuntosChat.styles';
import {
  extensionArchivoChat,
  formatoLegibleAdjunto,
} from '../../utils/PoliticaAdjuntosChat';

interface Props {
  visible: boolean;
  archivos: ArchivoAdjuntoLocal[];
  pie: string;
  procesando: boolean;
  error: string | null;
  deshabilitado: boolean;
  onCambiarPie: (pie: string) => void;
  onQuitar: (id: string) => void;
  onCerrar: () => void;
  onEnviar: () => void;
  puedeRepetirCamara: boolean;
  onRepetirCamara: () => void;
}

/** Revisa los archivos elegidos y confirma el envío al chat. */
export function PrevisualizacionAdjuntosChat({
  visible,
  archivos,
  pie,
  procesando,
  error,
  deshabilitado,
  onCambiarPie,
  onQuitar,
  onCerrar,
  onEnviar,
  puedeRepetirCamara,
  onRepetirCamara,
}: Props) {
  const { t } = useIdioma();
  const hayImagenes = archivos.some(archivo => archivo.tipo === 'image');
  const resumen = archivos.length === 1
    ? hayImagenes ? t('chat.photoSelectedOne') : t('chat.fileSelectedOne')
    : hayImagenes ? t('chat.photosSelectedMany') : t('chat.filesSelectedMany');

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onCerrar}
    >
      <View style={styles.modalRaiz}>
        <Pressable
          accessibilityRole="button"
          style={styles.fondoModal}
          onPress={onCerrar}
          accessibilityLabel="Cerrar vista previa"
        />
        <HojaInferior
          visible={visible}
          onCerrar={onCerrar}
          style={[styles.panel, styles.panelPreview]}
        >
          <View style={styles.tituloFila}>
            <Text style={styles.tituloPanel}>{t('chat.previewTitle')}</Text>
            <Pressable
              onPress={onCerrar}
              hitSlop={10}
              style={styles.cerrar}
              accessibilityRole="button"
              accessibilityLabel="Cancelar adjuntos"
            >
              <Icono nombre="x" tamano={20} color={C.azul} />
            </Pressable>
          </View>
          <Text style={styles.resumenPreview}>{archivos.length} {resumen}</Text>
          <ScrollView
            style={styles.listaPreview}
            contentContainerStyle={styles.contenidoPreview}
          >
            {archivos.map(archivo => (
              <View key={archivo.id} style={styles.filaArchivoPreview}>
                {archivo.tipo === 'image' ? (
                  <ExpoImage
                    source={{ uri: archivo.uri }}
                    cachePolicy="memory-disk"
                    contentFit="cover"
                    transition={150}
                    style={styles.miniaturaPreview}
                  />
                ) : (
                  <View style={[styles.miniaturaPreview, styles.iconoArchivoPreview]}>
                    <Icono
                      nombre={archivo.tipo === 'audio' ? 'mic' : 'file-text'}
                      tamano={21}
                      color={C.naranja}
                    />
                  </View>
                )}
                <View style={styles.datosArchivoPreview}>
                  <Text
                    style={styles.nombreArchivoPreview}
                    numberOfLines={2}
                    ellipsizeMode="tail"
                  >
                    {archivo.name}
                  </Text>
                  <Text style={styles.tamanoArchivoPreview}>
                    {formatoLegibleAdjunto(archivo.size)}
                    {' · '}
                    {archivo.tipo === 'image'
                      ? 'Imagen'
                      : archivo.tipo === 'audio'
                        ? 'Audio'
                        : extensionArchivoChat(archivo.name).replace('.', '').toUpperCase()}
                  </Text>
                </View>
                <Pressable
                  onPress={() => onQuitar(archivo.id)}
                  hitSlop={8}
                  style={styles.quitarArchivo}
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar ${archivo.name}`}
                >
                  <Icono nombre="x" tamano={17} color={C.gris} />
                </Pressable>
              </View>
            ))}
          </ScrollView>

          {hayImagenes ? (
            <TextInput
              value={pie}
              onChangeText={onCambiarPie}
              placeholder={t('chat.photoCaptionOptional')}
              placeholderTextColor={C.gris}
              maxLength={500}
              style={styles.pieInput}
              accessibilityLabel="Pie de foto opcional"
            />
          ) : null}
          {puedeRepetirCamara && hayImagenes ? (
            <BotonAccion
              label={t('chat.cameraRetake')}
              onPress={onRepetirCamara}
              disabled={procesando || deshabilitado}
              variante="secundario"
              anchoCompleto
              style={styles.botonEnviar}
            />
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <BotonAccion
            label={`${t('chat.sendAttachments')} ${archivos.length ? `(${archivos.length})` : ''}`}
            onPress={onEnviar}
            disabled={!archivos.length || procesando || deshabilitado}
            cargando={procesando}
            variante="principal"
            anchoCompleto
            style={styles.botonEnviar}
          />
        </HojaInferior>
      </View>
    </Modal>
  );
}
