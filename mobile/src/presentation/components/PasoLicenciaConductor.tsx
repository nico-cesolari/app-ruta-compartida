// Archivo: mobile/src/presentation/components/PasoLicenciaConductor.tsx
/** Presenta el estado de licencia y los controles del primer paso. */
import React from 'react';
import { Switch, Text, View } from 'react-native';
import type { EstadoLicenciaDto } from '../../data/datasources/ViajesApi';
import { colors } from '../../core/theme/theme';
import { BotonAccion } from './BotonAccion';
import { Icono } from './Icono';
import { styles } from '../styles/PantallaRoles.styles';
import { licenciaVigente } from '../utils/ReglasAltaConductor';

interface Props {
  licencia: EstadoLicenciaDto | null;
  imagen: string | null;
  consentimientoAnalisisIA: boolean;
  onCambiarConsentimiento: (aceptado: boolean) => void;
  onElegirImagen: () => void;
}

export function PasoLicenciaConductor({
  licencia,
  imagen,
  consentimientoAnalisisIA,
  onCambiarConsentimiento,
  onElegirImagen,
}: Props) {
  const vigente = licenciaVigente(licencia);
  return (
    <View style={styles.pasoContenido}>
      <Text style={styles.pasoTitulo}>1. Licencia de conducir</Text>
      <Text style={styles.pasoDescripcion}>
        Leemos el nombre y la fecha de vencimiento de la imagen. La lectura asistida no verifica la autenticidad del documento.
      </Text>

      {vigente ? (
        <View style={styles.licenciaValidada}>
          <Icono nombre="check-circle" tamano={20} color={colors.success} />
          <View style={styles.documentoTexto}>
            <Text style={styles.documentoTitulo}>Licencia aprobada y vigente</Text>
            <Text style={styles.documentoDetalle}>
              Vencimiento registrado: {licencia?.vencimiento
                ? new Date(licencia.vencimiento + 'T12:00:00').toLocaleDateString('es-AR')
                : 'Sin fecha informada'}.
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.licenciaInfo}>
          <View style={styles.documentoIcono}>
            <Icono nombre="credit-card" tamano={20} color={colors.primaryDark} />
          </View>
          <View style={styles.documentoTexto}>
            <Text style={styles.documentoTitulo}>Licencia de conducir</Text>
            <Text style={styles.documentoDetalle}>
              Subí una foto nítida, completa y sin reflejos. Asegurate de que se lean tu nombre y el vencimiento.
            </Text>
          </View>
        </View>
      )}

      <BotonAccion
        label={imagen ? 'Cambiar imagen de licencia' : vigente ? 'Reemplazar imagen de licencia' : 'Subir licencia de conducir'}
        variante="secundario"
        onPress={onElegirImagen}
        style={styles.botonFoto}
      />

      {imagen ? (
        <View style={styles.archivoSeleccionado}>
          <Icono nombre="check-circle" tamano={15} color={colors.success} />
          <Text style={styles.archivoSeleccionadoTexto}>Imagen lista para enviar</Text>
        </View>
      ) : null}

      {(!vigente || Boolean(imagen)) ? (
        <View style={styles.privacidadNota}>
          <View style={{ flex: 1 }}>
            <Text style={styles.documentoTitulo}>Análisis de la licencia con IA</Text>
            <Text style={styles.privacidadTexto}>
              La imagen se envía a OpenAI para extraer los datos visibles y se conserva una copia en Storage privado. La IA puede equivocarse: no certifica autenticidad ni sustituye una verificación oficial.
            </Text>
            <Text style={[styles.privacidadTexto, { marginTop: 8, fontWeight: '700' }]}>
              Acepto el envío de mi licencia a OpenAI para este análisis.
            </Text>
          </View>
          <Switch
            value={consentimientoAnalisisIA}
            onValueChange={onCambiarConsentimiento}
            trackColor={{ true: colors.primaryAction }}
            thumbColor={colors.onPrimary}
            accessibilityRole="switch"
            accessibilityLabel="Acepto enviar mi licencia a OpenAI para analizar los datos visibles"
          />
        </View>
      ) : (
        <View style={styles.privacidadNota}>
          <Icono nombre="lock" tamano={15} color={colors.textMuted} />
          <Text style={styles.privacidadTexto}>
            Al reemplazar una licencia aprobada, la revisión anterior se reinicia y puede suspenderse temporalmente el rol Conductor. Se volverá a pedir tu consentimiento antes de analizar la nueva imagen.
          </Text>
        </View>
      )}
    </View>
  );
}
