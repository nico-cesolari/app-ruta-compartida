// Archivo: mobile/src/presentation/components/documentos/TarjetaDocumento.tsx
/** Componentes visuales reutilizables para la sección Mis documentos. */
import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Icono, type NombreIcono } from '../Icono';
import { tokensDocumentos as tokens } from '../../../core/theme/tokensDocumentos';

export type TonoDocumento = 'success' | 'warning' | 'danger' | 'neutral';

interface TarjetaDocumentoProps {
  titulo: string;
  subtitulo: string;
  estado: string;
  tono: TonoDocumento;
  icono: NombreIcono;
  abierto: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

/** Acordeón que mantiene siempre visible el resumen del documento. */
export function TarjetaDocumento({
  titulo,
  subtitulo,
  estado,
  tono,
  icono,
  abierto,
  onToggle,
  children,
}: TarjetaDocumentoProps) {
  const colores = obtenerColoresEstado(tono);

  return (
    <View style={styles.tarjeta}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${titulo}. ${subtitulo}. Estado: ${estado}.`}
        accessibilityHint={abierto ? 'Contraer documento.' : 'Expandir documento.'}
        accessibilityState={{ expanded: abierto }}
        onPress={onToggle}
        style={({ pressed }) => [
          styles.resumen,
          pressed && styles.presionado,
        ]}
      >
        <View style={[
          styles.iconoDocumento,
          { backgroundColor: tono === 'neutral' ? tokens.color.neutroFondo : tokens.color.acentoSuave },
        ]}>
          <Icono
            nombre={icono}
            tamano={22}
            color={tono === 'neutral' ? tokens.color.neutro : tokens.color.acento}
          />
        </View>

        <View style={styles.resumenTextos}>
          <Text style={styles.tituloDocumento} numberOfLines={2}>
            {titulo}
          </Text>
          <Text style={styles.subtituloDocumento} numberOfLines={2}>
            {subtitulo}
          </Text>
        </View>

        <View style={[
          styles.chip,
          { backgroundColor: colores.fondo },
        ]}>
          <Text style={[
            styles.chipTexto,
            { color: colores.texto },
          ]}>
            {estado}
          </Text>
        </View>

        <View style={[
          styles.flecha,
          abierto && styles.flechaAbierta,
        ]}>
          <Icono
            nombre="chevron-down"
            tamano={20}
            color={tokens.color.secundario}
          />
        </View>
      </Pressable>

      {abierto ? (
        <View style={styles.contenido}>
          {children}
        </View>
      ) : null}
    </View>
  );
}

interface FilaEstadoDocumentoProps {
  titulo: string;
  subtitulo: string;
  icono: NombreIcono;
  tono: TonoDocumento;
  ultima?: boolean;
}

export function FilaEstadoDocumento({
  titulo,
  subtitulo,
  icono,
  tono,
  ultima = false,
}: FilaEstadoDocumentoProps) {
  const colores = obtenerColoresEstado(tono);

  return (
    <View style={[
      styles.filaEstado,
      !ultima && styles.filaEstadoSeparada,
    ]}>
      <Icono
        nombre={icono}
        tamano={19}
        color={colores.texto}
      />

      <View style={styles.filaEstadoTextos}>
        <Text style={styles.filaEstadoTitulo}>
          {titulo}
        </Text>
        <Text style={styles.filaEstadoSubtitulo}>
          {subtitulo}
        </Text>
      </View>
    </View>
  );
}

interface CeldaDatoDocumentoProps {
  etiqueta: string;
  valor: string;
  anchoCompleto?: boolean;
}

export function CeldaDatoDocumento({
  etiqueta,
  valor,
  anchoCompleto = false,
}: CeldaDatoDocumentoProps) {
  return (
    <View style={[
      styles.celdaDato,
      anchoCompleto && styles.celdaDatoCompleta,
    ]}>
      <Text style={styles.celdaEtiqueta}>
        {etiqueta}
      </Text>
      <Text style={styles.celdaValor}>
        {valor}
      </Text>
    </View>
  );
}

interface ZonaCargaDocumentoProps {
  etiqueta: string;
  imagen?: string | null;
  onPress?: () => void;
  deshabilitada?: boolean;
  ayuda?: string;
}

export function ZonaCargaDocumento({
  etiqueta,
  imagen,
  onPress,
  deshabilitada = false,
  ayuda,
}: ZonaCargaDocumentoProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${etiqueta}${imagen ? ', imagen seleccionada' : ', seleccionar imagen'}`}
      accessibilityHint={ayuda}
      accessibilityState={{ disabled: deshabilitada }}
      disabled={deshabilitada || !onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.zonaCarga,
        deshabilitada && styles.zonaCargaDeshabilitada,
        pressed && !deshabilitada && styles.presionado,
      ]}
    >
      {imagen ? (
        <Image
          source={{ uri: imagen }}
          style={styles.vistaPrevia}
          resizeMode="cover"
          accessible={false}
        />
      ) : (
        <>
          <Icono
            nombre={deshabilitada ? 'lock' : 'upload-cloud'}
            tamano={23}
            color={tokens.color.acento}
          />
          <Text style={styles.zonaCargaTitulo}>
            {etiqueta}
          </Text>
          {ayuda ? (
            <Text style={styles.zonaCargaAyuda}>
              {ayuda}
            </Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

function obtenerColoresEstado(tono: TonoDocumento) {
  switch (tono) {
    case 'success':
      return {
        fondo: tokens.color.exitoFondo,
        texto: tokens.color.exito,
      };
    case 'warning':
      return {
        fondo: tokens.color.pendienteFondo,
        texto: tokens.color.pendiente,
      };
    case 'danger':
      return {
        fondo: tokens.color.peligroFondo,
        texto: tokens.color.peligro,
      };
    default:
      return {
        fondo: tokens.color.neutroFondo,
        texto: tokens.color.neutro,
      };
  }
}

const styles = StyleSheet.create({
  tarjeta: {
    backgroundColor: tokens.color.superficie,
    borderRadius: tokens.radio.tarjeta,
    borderWidth: 1,
    borderColor: tokens.color.divisor,
    overflow: 'hidden',
    ...tokens.sombraTarjeta,
  },
  resumen: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    padding: tokens.espacio.bloque,
    gap: tokens.espacio.md,
  },
  iconoDocumento: {
    width: 44,
    height: 44,
    flexShrink: 0,
    borderRadius: tokens.radio.celda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumenTextos: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  tituloDocumento: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.tarjeta,
    lineHeight: 21,
    fontWeight: '800',
  },
  subtituloDocumento: {
    color: tokens.color.secundario,
    fontSize: tokens.fuente.secundaria,
    lineHeight: 18,
  },
  chip: {
    flexShrink: 0,
    minHeight: 26,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.espacio.smPlus,
    paddingVertical: 5,
    borderRadius: tokens.radio.pastilla,
  },
  chipTexto: {
    fontSize: tokens.fuente.chip,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.55,
  },
  flecha: {
    width: 24,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  flechaAbierta: {
    transform: [{ rotate: '180deg' }],
  },
  contenido: {
    borderTopWidth: 1,
    borderTopColor: tokens.color.divisor,
    paddingHorizontal: tokens.espacio.bloque,
    paddingTop: tokens.espacio.md,
    paddingBottom: tokens.espacio.bloque,
    gap: tokens.espacio.bloque,
  },
  filaEstado: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.espacio.md,
    paddingVertical: tokens.espacio.md,
  },
  filaEstadoSeparada: {
    borderBottomWidth: 1,
    borderBottomColor: tokens.color.divisor,
  },
  filaEstadoTextos: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  filaEstadoTitulo: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.fila,
    lineHeight: 20,
    fontWeight: '700',
  },
  filaEstadoSubtitulo: {
    color: tokens.color.secundario,
    fontSize: tokens.fuente.secundaria,
    lineHeight: 18,
  },
  celdaDato: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 0,
    minHeight: 62,
    paddingHorizontal: tokens.espacio.md,
    paddingVertical: tokens.espacio.smPlus,
    borderRadius: tokens.radio.celda,
    backgroundColor: tokens.color.fondo,
    gap: 5,
  },
  celdaDatoCompleta: {
    flexBasis: '100%',
  },
  celdaEtiqueta: {
    color: tokens.color.secundario,
    fontSize: tokens.fuente.micro,
    lineHeight: 16,
  },
  celdaValor: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.cuerpo,
    lineHeight: 20,
    fontWeight: '700',
  },
  zonaCarga: {
    minHeight: 96,
    flex: 1,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: tokens.color.acento,
    borderRadius: tokens.radio.boton,
    backgroundColor: tokens.color.acentoSuave,
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.espacio.sm,
    gap: tokens.espacio.xs,
    overflow: 'hidden',
  },
  zonaCargaDeshabilitada: {
    borderColor: tokens.color.divisor,
    backgroundColor: tokens.color.neutroFondo,
    opacity: 0.78,
  },
  zonaCargaTitulo: {
    color: tokens.color.acentoTexto,
    fontSize: tokens.fuente.cuerpo,
    lineHeight: 19,
    fontWeight: '700',
  },
  zonaCargaAyuda: {
    color: tokens.color.secundario,
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
  },
  vistaPrevia: {
    width: '100%',
    height: 94,
    borderRadius: tokens.radio.celda,
  },
  presionado: {
    opacity: 0.8,
  },
});