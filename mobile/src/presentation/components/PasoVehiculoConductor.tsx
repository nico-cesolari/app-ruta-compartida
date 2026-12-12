// Archivo: mobile/src/presentation/components/PasoVehiculoConductor.tsx
/** Formulario del primer paso del alta de conductor. */
import React from 'react';
import { Text, TextInput, View } from 'react-native';
import { colors } from '../../core/theme/theme';
import { BotonAccion } from './BotonAccion';
import { Icono } from './Icono';
import { styles } from '../styles/PantallaRoles.styles';

interface Props {
  marcaModelo: string;
  anio: string;
  patente: string;
  color: string;
  foto: string | null;
  onCambiarMarcaModelo: (valor: string) => void;
  onCambiarAnio: (valor: string) => void;
  onCambiarPatente: (valor: string) => void;
  onCambiarColor: (valor: string) => void;
  onLimpiarError: () => void;
  onElegirFoto: () => void;
}

export function PasoVehiculoConductor({
  marcaModelo,
  anio,
  patente,
  color,
  foto,
  onCambiarMarcaModelo,
  onCambiarAnio,
  onCambiarPatente,
  onCambiarColor,
  onLimpiarError,
  onElegirFoto,
}: Props) {
  return (
    <View style={styles.pasoContenido}>
      <Text style={styles.pasoTitulo}>1. Datos de tu vehículo</Text>
      <Text style={styles.pasoDescripcion}>
        Contanos qué vehículo vas a usar para realizar los viajes. Estos datos se mostrarán a los pasajeros.
      </Text>
      <Text style={styles.campoEtiqueta}>Marca y modelo</Text>
      <TextInput
        value={marcaModelo}
        onChangeText={valor => { onCambiarMarcaModelo(valor); onLimpiarError(); }}
        placeholder="Ej. Toyota Corolla"
        accessibilityLabel="Marca y modelo del vehículo"
        placeholderTextColor={colors.textMuted}
        style={styles.campoInput}
        returnKeyType="next"
      />
      <View style={styles.filaCampos}>
        <View style={styles.campoMitad}>
          <Text style={styles.campoEtiqueta}>Año</Text>
          <TextInput
            value={anio}
            onChangeText={valor => { onCambiarAnio(valor); onLimpiarError(); }}
            keyboardType="number-pad"
            placeholder="2022"
            accessibilityLabel="Año del vehículo"
            placeholderTextColor={colors.textMuted}
            style={styles.campoInput}
          />
        </View>
        <View style={styles.campoMitad}>
          <Text style={styles.campoEtiqueta}>Color <Text style={styles.opcional}>(opcional)</Text></Text>
          <TextInput
            value={color}
            onChangeText={onCambiarColor}
            placeholder="Blanco"
            accessibilityLabel="Color del vehículo, opcional"
            placeholderTextColor={colors.textMuted}
            style={styles.campoInput}
          />
        </View>
      </View>
      <Text style={styles.campoEtiqueta}>Patente</Text>
      <TextInput
        value={patente}
        onChangeText={valor => { onCambiarPatente(valor.toUpperCase()); onLimpiarError(); }}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="AB123CD"
        accessibilityLabel="Patente del vehículo"
        placeholderTextColor={colors.textMuted}
        style={styles.campoInput}
        maxLength={7}
      />
      <Text style={styles.ayudaCampo}>Formato argentino: AB123CD o ABC123.</Text>
      <View style={styles.fotoVehiculoPanel}>
        <View style={styles.documentoIcono}>
          <Icono nombre="camera" tamano={20} color={colors.primaryDark} />
        </View>
        <View style={styles.documentoTexto}>
          <Text style={styles.documentoTitulo}>Foto del vehículo</Text>
          <Text style={styles.documentoDetalle}>
            Una imagen clara, preferentemente de frente o en tres cuartos.
          </Text>
        </View>
      </View>
      <BotonAccion
        label={foto ? 'Cambiar foto del vehículo' : 'Agregar foto del vehículo'}
        variante="secundario"
        onPress={onElegirFoto}
        style={styles.botonFoto}
      />
      {foto ? (
        <View style={styles.archivoSeleccionado}>
          <Icono nombre="check-circle" tamano={15} color={colors.success} />
          <Text style={styles.archivoSeleccionadoTexto}>Foto seleccionada</Text>
        </View>
      ) : null}
    </View>
  );
}
