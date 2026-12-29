// Archivo: mobile/src/presentation/components/publicacion/PasoCondicionesViajePublicacion.tsx
import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { Icono } from '../Icono';
import { CondicionAcompanantePublicacion } from './CondicionAcompanantePublicacion';
import { EditorRecorridoPublicacion } from './EditorRecorridoPublicacion';

interface Props {
  onCampoEnfocado?: (target: number) => void;
  descripcion: string;
  onDescripcionChange: (valor: string) => void;
  paradas: string[];
  nuevaParada: string;
  onNuevaParadaChange: (valor: string) => void;
  onAgregarParada: () => void;
  onEliminarParada: (indice: number) => void;
  aceptaPaquetes: boolean;
  onAceptaPaquetesChange: (acepta: boolean) => void;
  aceptaEquipaje: boolean;
  onAceptaEquipajeChange: (acepta: boolean) => void;
  aceptaMascotas: boolean;
  onAceptaMascotasChange: (acepta: boolean) => void;
  condicionesMascotas: string;
  errorMascotas?: string;
  onCondicionesMascotasChange: (valor: string) => void;
  aceptaBebes: boolean;
  onAceptaBebesChange: (acepta: boolean) => void;
  condicionesBebes: string;
  errorBebes?: string;
  onCondicionesBebesChange: (valor: string) => void;
  deshabilitado?: boolean;
  mostrarEditorRecorrido?: boolean;
  mostrarParadas?: boolean;
}

/** Compone descripción, paradas y condiciones especiales del viaje. */
export function PasoCondicionesViajePublicacion(props: Props) {
  return (
    <View>
      <View style={[styles.opcionPaquetes, props.aceptaPaquetes && styles.opcionPaquetesActiva]}>
        <View style={styles.iconoPaquetes}>
          <Icono nombre="package" tamano={19} color={props.aceptaPaquetes ? colors.primaryDark : colors.textMuted} />
        </View>
        <View style={styles.textosPaquetes}>
          <Text style={styles.titulo}>¿Aceptás paquetes?</Text>
        </View>
        <Switch
          value={props.aceptaPaquetes}
          onValueChange={props.onAceptaPaquetesChange}
          disabled={props.deshabilitado}
          accessibilityRole="switch"
          accessibilityLabel="Aceptar paquetes"
          accessibilityHint="Indica si podés hacer encargos durante este viaje."
          accessibilityState={{ checked: props.aceptaPaquetes, disabled: Boolean(props.deshabilitado) }}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={props.aceptaPaquetes ? colors.onPrimary : colors.surface}
        />
      </View>

      <View style={[styles.opcionPaquetes, props.aceptaEquipaje && styles.opcionPaquetesActiva]}>
        <View style={styles.iconoPaquetes}>
          <Icono nombre="briefcase" tamano={19} color={props.aceptaEquipaje ? colors.primaryDark : colors.textMuted} />
        </View>
        <View style={styles.textosPaquetes}>
          <Text style={styles.titulo}>¿Aceptás equipaje?</Text>
        </View>
        <Switch
          value={props.aceptaEquipaje}
          onValueChange={props.onAceptaEquipajeChange}
          disabled={props.deshabilitado}
          accessibilityRole="switch"
          accessibilityLabel="Aceptar equipaje"
          accessibilityState={{ checked: props.aceptaEquipaje, disabled: Boolean(props.deshabilitado) }}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={props.aceptaEquipaje ? colors.onPrimary : colors.surface}
        />
      </View>

      <CondicionAcompanantePublicacion
        onCampoEnfocado={props.onCampoEnfocado}
        titulo="¿Aceptás mascotas?"
        descripcion="Si las aceptás, indicá las condiciones para transportarlas de forma segura."
        acepta={props.aceptaMascotas}
        onCambiarAceptacion={props.onAceptaMascotasChange}
        condiciones={props.condicionesMascotas}
        onCambiarCondiciones={props.onCondicionesMascotasChange}
        placeholder="Ej.: mascotas pequeñas, con correa o en transportadora"
        accessibilityLabel="Condiciones para transportar mascotas"
        error={props.errorMascotas}
        deshabilitado={props.deshabilitado}
      />

      <CondicionAcompanantePublicacion
        onCampoEnfocado={props.onCampoEnfocado}
        titulo="¿Aceptás bebés de 0 a 2 años?"
        descripcion="Indicá cómo coordinar espacio y sistema de retención infantil."
        acepta={props.aceptaBebes}
        onCambiarAceptacion={props.onAceptaBebesChange}
        condiciones={props.condicionesBebes}
        onCambiarCondiciones={props.onCondicionesBebesChange}
        placeholder="Ej.: coordinar con anticipación la sillita infantil y el espacio"
        accessibilityLabel="Condiciones para viajar con bebés"
        error={props.errorBebes}
        deshabilitado={props.deshabilitado}
      />

      {props.mostrarEditorRecorrido === false ? null : <EditorRecorridoPublicacion
        onCampoEnfocado={props.onCampoEnfocado}
        descripcion={props.descripcion}
        onDescripcionChange={props.onDescripcionChange}
        paradas={props.paradas}
        nuevaParada={props.nuevaParada}
        onNuevaParadaChange={props.onNuevaParadaChange}
        onAgregarParada={props.onAgregarParada}
        onEliminarParada={props.onEliminarParada}
        deshabilitado={props.deshabilitado}
        mostrarParadas={props.mostrarParadas}
      />}
    </View>
  );
}

const styles = StyleSheet.create({
  opcionPaquetes: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  opcionPaquetesActiva: { borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoft },
  iconoPaquetes: { width: 40, height: 40, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.background },
  textosPaquetes: { flex: 1, minWidth: 0, paddingRight: spacing.xs },
  titulo: { color: colors.ink, fontWeight: '800', fontSize: 13, lineHeight: 18, marginBottom: spacing.xs },
});
