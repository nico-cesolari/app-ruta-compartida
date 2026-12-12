// Archivo: mobile/src/presentation/components/ContenidoAdjuntoChat.tsx
/** Renderiza el contenido de un adjunto recibido en el chat. */
// Burbujas multimedia del chat. Las dimensiones guardadas evitan saltos al cargar imágenes.
import React from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import type { AdjuntoMensajeDto, MensajeDto } from '../../data/datasources/ViajesApi';
import { colors } from '../../core/theme/theme';
import { AudioMensajeChat } from './AudioMensajeChat';
import { Icono } from './Icono';

type MensajeAdjuntoLocal = MensajeDto & {
  adjuntosLocales?: {
    id: string;
    uri: string;
    name: string;
    mimeType: string;
    size: number;
    width?: number;
    height?: number;
    thumbnailUri?: string;
    tipo: 'image' | 'file' | 'audio';
  }[];
};

interface Props {
  mensaje: MensajeAdjuntoLocal;
  propio: boolean;
  hora: string;
  leido: boolean;
  entregado?: boolean;
  onVerFotos: (adjuntos: AdjuntoMensajeDto[], indice: number, pie: string) => void;
  onAbrirArchivo: (adjunto: AdjuntoMensajeDto) => void;
  onCancelar?: () => void;
  onReintentar?: () => void;
  descargando?: boolean;
  progresoDescarga?: number;
  errorDescarga?: boolean;
}

const C = {
  blanco: '#FFFFFF',
  naranja: colors.primaryAction,
  azul: colors.ink,
  gris: colors.textMuted,
  borde: colors.border,
  fondo: colors.primarySoft,
  verde: colors.success,
  error: colors.danger,
};

function formatoTamanio(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return 'Tamaño no disponible';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB`;
}

function formatoTamanioAccesible(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return 'tamaño no disponible';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toLocaleString('es-AR', { maximumFractionDigits: 1 })} megabytes`;
  if (bytes >= 1024) return `${(bytes / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} kilobytes`;
  return `${bytes} bytes`;
}

function iconoArchivo(mime?: string, nombre?: string): React.ComponentProps<typeof Icono>['nombre'] {
  const valor = `${mime ?? ''} ${nombre ?? ''}`.toLowerCase();
  if (valor.includes('pdf')) return 'file-text';
  if (valor.includes('sheet') || valor.includes('excel') || /\.xls\b/.test(valor)) return 'file-text';
  if (valor.includes('word') || valor.includes('document')) return 'file-text';
  if (valor.includes('presentation') || valor.includes('powerpoint')) return 'file';
  if (valor.includes('zip') || valor.includes('compressed')) return 'archive';
  return 'file';
}

function TicksLectura({ leido, entregado }: { leido: boolean; entregado: boolean }) {
  const color = leido ? colors.statusBlue : colors.textMuted;
  return (
    <Svg width={20} height={14} viewBox="0 0 20 14">
      <Path d="M1.2 7.1 4.7 10.4 11.4 2.9" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      {entregado || leido ? <Path d="M8.1 7.1 11.6 10.4 18.3 2.9" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" /> : null}
    </Svg>
  );
}

export function ContenidoAdjuntoChat({
  mensaje,
  propio,
  hora,
  leido,
  entregado = false,
  onVerFotos,
  onAbrirArchivo,
  onCancelar,
  onReintentar,
  descargando = false,
  progresoDescarga = 0,
  errorDescarga = false,
}: Props) {
  const adjuntos = mensaje.adjuntos?.length
    ? mensaje.adjuntos
    : (mensaje.adjuntosLocales ?? []).map(archivo => ({
        url: archivo.uri,
        fileName: archivo.name,
        fileSize: archivo.size,
        mimeType: archivo.mimeType,
        width: archivo.width,
        height: archivo.height,
        thumbnailUrl: archivo.thumbnailUri,
      }));
  const imagenes = mensaje.tipo === 'image';
  const anchoMaximo = Math.min(Dimensions.get('window').width * 0.78, 320);
  const [fallidas, setFallidas] = React.useState<Record<string, boolean>>({});

  if (!adjuntos.length) {
    return (
      <View style={styles.falloContenido}>
        <Icono nombre="alert-circle" tamano={18} color={C.error} />
        <Text style={styles.falloTexto}>No se pudo cargar el adjunto.</Text>
        {onReintentar ? (
          <Pressable
            onPress={onReintentar}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Reintentar carga del adjunto"
          >
            <Text style={styles.reintentarTexto}>Reintentar</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (mensaje.tipo === 'audio') {
    const audio = adjuntos[0];
    return (
      <AudioMensajeChat
        source={audio.url}
        propio={propio}
        estadoEnvio={mensaje.estado_envio}
        progreso={mensaje.progreso}
        onCancelar={onCancelar}
        onReintentar={onReintentar}
      />
    );
  }

  if (imagenes) {
    const visibles = adjuntos.slice(0, 4);
    const unaFoto = visibles.length === 1;
    const anchoCeldaMultiple = (anchoMaximo - 5) / 2;
    const adjuntoPrincipal = visibles[0];
    const relacionPrincipal = adjuntoPrincipal?.width && adjuntoPrincipal.height && adjuntoPrincipal.height > 0
      ? adjuntoPrincipal.width / adjuntoPrincipal.height
      : 1;
    const altoFotoPrincipal = Math.max(110, Math.min(320, anchoMaximo / Math.max(0.35, relacionPrincipal)));
    const anchoFotoPrincipal = Math.min(anchoMaximo, altoFotoPrincipal * Math.max(0.35, relacionPrincipal));
    const anchoCelda = unaFoto ? anchoFotoPrincipal : anchoCeldaMultiple;
    const anchoGrilla = unaFoto ? anchoFotoPrincipal : anchoMaximo;
    return (
      <View style={[styles.contenedorImagenes, { maxWidth: anchoMaximo }]}>
        <View style={[styles.grillaFotos, { width: anchoGrilla }]}>
          {visibles.map((adjunto, indice) => {
            const relacion = adjunto.width && adjunto.height && adjunto.height > 0
              ? Math.max(0.35, Math.min(3, adjunto.width / adjunto.height))
              : 1;
            const alto = unaFoto ? altoFotoPrincipal : 128;
            const ultimaConMas = adjuntos.length > 4 && indice === 3;
            return (
              <Pressable
                key={`${adjunto.url}-${indice}`}
                accessibilityRole="imagebutton"
                accessibilityLabel={`Foto enviada a las ${hora}, foto ${indice + 1} de ${adjuntos.length}`}
                onPress={() => onVerFotos(adjuntos, indice, mensaje.pie_foto || mensaje.contenido)}
                style={[styles.fotoWrap, { width: anchoCelda, height: alto }]}
              >
                {fallidas[adjunto.url] ? (
                  <View style={styles.fotoFallida}>
                    <Icono nombre="image" color={C.gris} tamano={22} />
                    <Pressable accessibilityRole="button" accessibilityLabel="Reintentar cargar foto" onPress={() => setFallidas(actual => ({ ...actual, [adjunto.url]: false }))} hitSlop={8}>
                      <Text style={styles.reintentarTexto}>Reintentar</Text>
                    </Pressable>
                  </View>
                ) : (
                  <ExpoImage
                    source={{ uri: adjunto.url }}
                    placeholder={adjunto.thumbnailUrl ? { uri: adjunto.thumbnailUrl } : undefined}
                    cachePolicy="memory-disk"
                    priority="high"
                    recyclingKey={adjunto.url}
                    contentFit="cover"
                    transition={180}
                    onError={() => setFallidas(actual => ({ ...actual, [adjunto.url]: true }))}
                    style={styles.foto}
                    accessibilityLabel={`Foto ${indice + 1}`}
                  />
                )}
                {ultimaConMas ? (
                  <View style={styles.masFotos}><Text style={styles.masFotosTexto}>+{adjuntos.length - 4}</Text></View>
                ) : null}
              </Pressable>
            );
          })}
          <View style={styles.horaSobreFoto} pointerEvents="none">
            <Text style={styles.horaSobreFotoTexto}>{hora}</Text>
            {propio && mensaje.estado_envio !== 'sending' && mensaje.estado_envio !== 'failed'
              ? <TicksLectura leido={leido} entregado={entregado} />
              : null}
          </View>
        </View>
        {mensaje.pie_foto || (mensaje.contenido && mensaje.contenido !== 'Foto' && !/^\d+ fotos$/.test(mensaje.contenido)) ? (
          <Text style={[styles.pieFoto, propio && styles.pieFotoPropio]}>{mensaje.pie_foto || mensaje.contenido}</Text>
        ) : null}
        {mensaje.estado_envio === 'sending' ? (
          <View style={styles.estadoCarga}>
            <View style={styles.progresoFondo}><View style={[styles.progresoBarra, { transform: [{ scaleX: Math.max(0.02, Math.min(1, mensaje.progreso ?? 0)) }] }]} /></View>
            <Text style={[styles.estadoTexto, propio && styles.estadoTextoPropio]}>Enviando {Math.round((mensaje.progreso ?? 0) * 100)}%</Text>
            {onCancelar ? <Pressable onPress={onCancelar} style={styles.accionEstado} accessibilityRole="button" accessibilityLabel="Cancelar envío"><Icono nombre="x" color={propio ? C.blanco : C.azul} tamano={17} /></Pressable> : null}
          </View>
        ) : mensaje.estado_envio === 'failed' ? (
          <View style={styles.estadoError}>
            <Text style={styles.errorUpload}>No se pudo enviar</Text>
            {onReintentar ? <Pressable
              onPress={onReintentar}
              style={styles.accionEstado}
              accessibilityRole="button"
              accessibilityLabel="Reintentar envío del archivo"
            >
              <Text style={styles.reintentarTexto}>Reintentar</Text>
            </Pressable> : null}
          </View>
        ) : null}
      </View>
    );
  }

  const archivo = adjuntos[0];
  const extension = archivo.fileName?.split('.').pop()?.toUpperCase() || 'ARCHIVO';
  const bytes = archivo.fileSize || mensaje.adjuntosLocales?.[0]?.size;
  return (
    <View style={styles.archivoCompleto}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Archivo: ${archivo.fileName || 'adjunto'}, ${formatoTamanioAccesible(bytes)}`}
        onPress={() => {
          if (mensaje.estado_envio !== 'sending') onAbrirArchivo(archivo);
        }}
        style={styles.contenedorArchivo}
      >
        <View style={styles.iconoArchivo}>
          <Icono nombre={iconoArchivo(archivo.mimeType, archivo.fileName)} color={C.naranja} tamano={25} />
        </View>
        <View style={styles.datosArchivo}>
          <Text style={styles.nombreArchivo} numberOfLines={2} ellipsizeMode="tail">{archivo.fileName || 'Archivo'}</Text>
          <Text style={styles.detalleArchivo}>{extension} · {formatoTamanio(bytes)}</Text>
        </View>
        <Icono nombre={mensaje.estado_envio === 'sending' ? 'upload-cloud' : descargando ? 'loader' : 'download'} color={C.gris} tamano={19} />
      </Pressable>
      {descargando ? (
        <View style={styles.estadoCarga}>
          <View style={styles.progresoFondo}><View style={[styles.progresoBarra, { transform: [{ scaleX: Math.max(0.02, Math.min(1, progresoDescarga)) }] }]} /></View>
          <Text style={styles.estadoTexto}>Descargando {Math.round(progresoDescarga * 100)}%</Text>
        </View>
      ) : errorDescarga ? (
        <View style={styles.estadoError}><Text style={styles.errorUpload}>No se pudo descargar</Text><Text style={styles.reintentarTexto}>Volvé a tocar para reintentar</Text></View>
      ) : null}
      {mensaje.estado_envio === 'sending' ? (
        <View style={styles.estadoCarga}>
          <View style={styles.progresoFondo}><View style={[styles.progresoBarra, { transform: [{ scaleX: Math.max(0.02, Math.min(1, mensaje.progreso ?? 0)) }] }]} /></View>
          <Text style={styles.estadoTexto}>Enviando {Math.round((mensaje.progreso ?? 0) * 100)}%</Text>
          {onCancelar ? <Pressable onPress={onCancelar} style={styles.accionEstado} accessibilityRole="button" accessibilityLabel="Cancelar envío"><Icono nombre="x" color={C.azul} tamano={17} /></Pressable> : null}
        </View>
      ) : mensaje.estado_envio === 'failed' ? (
        <View style={styles.estadoError}>
          <Text style={styles.errorUpload}>No se pudo enviar</Text>
          {onReintentar ? <Pressable onPress={onReintentar} style={styles.accionEstado} accessibilityRole="button" accessibilityLabel="Reintentar envío del archivo"><Text style={styles.reintentarTexto}>Reintentar</Text></Pressable> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedorImagenes: { flexShrink: 1, alignSelf: 'flex-start' },
  grillaFotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, borderRadius: 14, overflow: 'hidden', backgroundColor: C.fondo },
  fotoWrap: { backgroundColor: C.fondo, overflow: 'hidden' },
  foto: { width: '100%', height: '100%', backgroundColor: C.fondo },
  fotoFallida: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fondo },
  masFotos: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(27,35,54,0.6)' },
  masFotosTexto: { color: C.blanco, fontSize: 28, fontWeight: '700' },
  horaSobreFoto: { position: 'absolute', right: 6, bottom: 5, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 3, backgroundColor: 'rgba(27,35,54,0.62)' },
  horaSobreFotoTexto: { color: C.blanco, fontSize: 12 },
  pieFoto: { color: C.azul, fontSize: 13, lineHeight: 18, marginTop: 6, paddingHorizontal: 3 },
  pieFotoPropio: { color: C.azul },
  archivoCompleto: { width: 252, maxWidth: '100%', padding: 6, borderRadius: 13, backgroundColor: colors.surface },
  contenedorArchivo: { width: '100%', minHeight: 64, padding: 4, flexDirection: 'row', alignItems: 'center', gap: 9 },
  iconoArchivo: { width: 45, height: 45, backgroundColor: C.fondo, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  datosArchivo: { flex: 1, minWidth: 0 },
  nombreArchivo: { color: C.azul, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  detalleArchivo: { color: C.gris, fontSize: 12, marginTop: 4 },
  estadoCarga: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4 },
  progresoFondo: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.primarySoftBorder, overflow: 'hidden' },
  progresoBarra: { height: 3, width: '100%', backgroundColor: C.naranja, transformOrigin: 'left center' },
  estadoTexto: { color: C.gris, fontSize: 12 },
  estadoTextoPropio: { color: colors.textMuted },
  accionEstado: { padding: 5, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  estadoError: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  errorUpload: { color: C.error, fontSize: 12, fontWeight: '600' },
  reintentarTexto: { color: C.naranja, fontWeight: '700', fontSize: 12 },
  falloContenido: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 9 },
  falloTexto: { color: C.error, fontSize: 12 },
});
