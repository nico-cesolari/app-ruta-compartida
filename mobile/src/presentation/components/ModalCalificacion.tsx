// Archivo: mobile/src/presentation/components/ModalCalificacion.tsx
/** Presenta el formulario modal para calificar una experiencia de viaje. */
import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, dimensions, fontSize, radius, spacing } from '../../core/theme/theme';
import { localidadVisible } from '../../core/utils/localidad';
import { Avatar } from './Avatar';
import { PanelInferiorAnimado } from './PanelInferiorAnimado';
import { BotonAccion } from './BotonAccion';

interface Props {
  nombre: string;
  foto?: string | null;
  rol: 'conductor' | 'pasajero';
  origen: string;
  destino: string;
  enviando: boolean;
  onEnviar: (puntaje: number, comentario: string) => void;
  onOmitir: () => void;
}
const ETIQUETAS = ['Muy malo', 'Malo', 'Normal', 'Bueno', 'Excelente'];
const DESTACADOS = {
  conductor: ['Puntual', 'Manejo seguro', 'Auto limpio', 'Buena charla'],
  pasajero: ['Puntual', 'Respetuoso', 'Pagó sin problemas', 'Buena charla'],
};

export function ModalCalificacion({ nombre, foto, rol, origen, destino, enviando, onEnviar, onOmitir }: Props) {
  const [puntaje, setPuntaje] = useState(0);
  const [comentario, setComentario] = useState('');
  const [marcados, setMarcados] = useState<string[]>([]);
  const alternar = (d: string) =>
    setMarcados(actuales => actuales.includes(d) ? actuales.filter(x => x !== d) : [...actuales, d]);
  // Los destacados viajan dentro del comentario: no requieren cambios en el backend.
  // Solo se envían con 4 o 5 estrellas, porque son todos elogios.
  const comentarioFinal = () =>
    [puntaje >= 4 ? marcados.join(', ') : '', comentario.trim()].filter(Boolean).join('. ').slice(0, 500);
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onOmitir}>
      <KeyboardAvoidingView style={styles.fondo} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
          <PanelInferiorAnimado visible style={styles.hoja}>
            <Text style={styles.titulo}>{rol === 'conductor' ? '¿Cómo fue viajar con tu conductor?' : '¿Cómo fue tu pasajero?'}</Text>
            <View style={styles.persona}>
              <Avatar nombre={nombre} foto={foto || undefined} tamano={54} />
              <View style={styles.personaTextos}>
                <Text style={styles.nombre} numberOfLines={1}>{nombre}</Text>
                <Text style={styles.ruta} numberOfLines={1}>{localidadVisible(origen)} → {localidadVisible(destino)}</Text>
              </View>
            </View>
            <View style={styles.estrellas} accessibilityRole="radiogroup">
              {[1, 2, 3, 4, 5].map(valor => (
                <Pressable key={valor} accessibilityRole="radio"
                  accessibilityLabel={valor + (valor === 1 ? ' estrella: ' : ' estrellas: ') + ETIQUETAS[valor - 1]}
                  accessibilityState={{ checked: puntaje === valor }}
                  onPress={() => setPuntaje(valor)} hitSlop={4} style={styles.estrellaBoton}>
                  <Text style={[styles.estrella, valor <= puntaje && styles.estrellaActiva]}>★</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.etiquetaPuntaje}>{puntaje ? ETIQUETAS[puntaje - 1] : 'Tocá una estrella'}</Text>
            {puntaje >= 4 ? (
              <View style={styles.destacados}>
                {DESTACADOS[rol].map(d => {
                  const activo = marcados.includes(d);
                  return (
                    <Pressable key={d} onPress={() => alternar(d)} accessibilityRole="checkbox"
                      accessibilityState={{ checked: activo }}
                      style={[styles.destacado, activo && styles.destacadoActivo]}>
                      <Text style={[styles.destacadoTexto, activo && styles.destacadoTextoActivo]}>{d}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            <TextInput value={comentario} onChangeText={setComentario} placeholder="Comentario (opcional)"
              placeholderTextColor={colors.textMuted} multiline maxLength={500} textAlignVertical="top"
              style={styles.input} accessibilityLabel="Comentario opcional" />
            <BotonAccion
              label="Enviar calificación"
              onPress={() => onEnviar(puntaje, comentarioFinal())}
              disabled={!puntaje || enviando}
              cargando={enviando}
              anchoCompleto
              style={{ marginTop: spacing.md }}
            />
            <BotonAccion
              label="Ahora no"
              onPress={onOmitir}
              variante="texto"
              disabled={enviando}
              anchoCompleto
            />
          </PanelInferiorAnimado>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.overlay },
  scroll: { flexGrow: 1, justifyContent: 'flex-end' },
  hoja: { backgroundColor: colors.sheetBackground, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, paddingBottom: spacing.xl },
  titulo: { color: colors.ink, fontSize: fontSize.lg, fontWeight: '700', marginBottom: spacing.md },
  persona: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  personaTextos: { flex: 1, minWidth: 0 },
  nombre: { color: colors.ink, fontSize: fontSize.md, fontWeight: '700' },
  ruta: { color: colors.textMuted, fontSize: fontSize.sm, marginTop: 2 },
  estrellas: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs },
  estrellaBoton: { width: dimensions.touchTarget + 4, height: dimensions.touchTarget + 4, alignItems: 'center', justifyContent: 'center' },
  estrella: { fontSize: 38, color: colors.border },
  estrellaActiva: { color: colors.primaryAction },
  etiquetaPuntaje: { textAlign: 'center', color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '700', marginBottom: spacing.md },
  destacados: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.xs, marginBottom: spacing.md },
  destacado: { minHeight: dimensions.touchTarget, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  destacadoActivo: { backgroundColor: colors.primarySoft, borderColor: colors.primaryAction },
  destacadoTexto: { color: colors.textMuted, fontSize: fontSize.sm },
  destacadoTextoActivo: { color: colors.ink, fontWeight: '700' },
  input: { minHeight: 84, borderRadius: radius.md, backgroundColor: colors.primarySoft, color: colors.text, padding: spacing.md, fontSize: fontSize.sm },
});
