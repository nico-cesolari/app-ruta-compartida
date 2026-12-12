// Archivo: mobile/src/presentation/components/AltaConductorWizard.tsx
/**
 * Compone el trámite de habilitación del conductor.
 * Solo solicita y valida la licencia; la gestión de vehículos es independiente.
 */
import React from 'react';
import { Text, View } from 'react-native';
import type { EstadoLicenciaDto } from '../../data/datasources/ViajesApi';
import { colors } from '../../core/theme/theme';
import { BotonAccion } from './BotonAccion';
import { Icono } from './Icono';
import { IndicadorPasosAltaConductor } from './IndicadorPasosAltaConductor';
import { PasoLicenciaConductor } from './PasoLicenciaConductor';
import { ResumenAltaConductor } from './ResumenAltaConductor';
import { styles } from '../styles/PantallaRoles.styles';
import { licenciaVigente } from '../utils/ReglasAltaConductor';

interface Props {
  paso: 1 | 2;
  error: string | null;
  imagenLicencia: string | null;
  licencia: EstadoLicenciaDto | null;
  consentimientoAnalisisIA: boolean;
  onCambiarConsentimiento: (aceptado: boolean) => void;
  validando: boolean;
  guardando: boolean;
  licenciaDeshabilitada: boolean;
  onElegirLicencia: () => void;
  onContinuarLicencia: () => void;
  onConfirmar: () => void;
  onVolver: () => void;
  onCancelar: () => void;
}

export function AltaConductorWizard({
  paso,
  error,
  imagenLicencia,
  licencia,
  consentimientoAnalisisIA,
  onCambiarConsentimiento,
  validando,
  guardando,
  licenciaDeshabilitada,
  onElegirLicencia,
  onContinuarLicencia,
  onConfirmar,
  onVolver,
  onCancelar,
}: Props) {
  return (
    <View style={styles.altaConductor}>
      <View style={styles.altaEncabezado}>
        <View style={styles.altaIcono}>
          <Icono nombre="shield" tamano={22} color={colors.primaryDark} />
        </View>
        <View style={styles.altaEncabezadoTexto}>
          <Text style={styles.altaTitulo}>Habilitación de conductor</Text>
          <Text style={styles.altaDetalle}>
            Verificamos tu licencia. No necesitás asociar un vehículo para completar este trámite.
          </Text>
        </View>
      </View>

      <IndicadorPasosAltaConductor pasoActual={paso} />

      {paso === 1 ? (
        <PasoLicenciaConductor
          licencia={licencia}
          imagen={imagenLicencia}
          consentimientoAnalisisIA={consentimientoAnalisisIA}
          onCambiarConsentimiento={onCambiarConsentimiento}
          onElegirImagen={onElegirLicencia}
        />
      ) : (
        <ResumenAltaConductor licencia={licencia} />
      )}

      {error ? (
        <View style={styles.errorAlta} accessibilityRole="alert">
          <Icono nombre="alert-circle" tamano={17} color={colors.danger} />
          <Text style={styles.errorAltaTexto}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.accionesPaso}>
        {paso === 2 ? (
          <BotonAccion
            label={licenciaVigente(licencia) ? 'Atrás' : 'Cambiar documento'}
            variante="texto"
            disabled={validando || guardando}
            onPress={onVolver}
            style={styles.botonAtras}
          />
        ) : (
          <BotonAccion
            label="Cancelar"
            variante="texto"
            disabled={validando || guardando}
            onPress={onCancelar}
            style={styles.botonAtras}
          />
        )}
        {paso === 1 ? (
          <BotonAccion
            label={validando ? 'Enviando…' : 'Enviar documento'}
            variante="principal"
            cargando={validando}
            disabled={licenciaDeshabilitada || guardando}
            onPress={onContinuarLicencia}
            style={styles.botonContinuar}
          />
        ) : licenciaVigente(licencia) ? (
          <BotonAccion
            label={validando ? 'Habilitando…' : 'Confirmar habilitación'}
            variante="principal"
            cargando={validando || guardando}
            disabled={validando || guardando}
            onPress={onConfirmar}
            style={styles.botonContinuar}
          />
        ) : (
          <BotonAccion
            label="Cerrar"
            variante="principal"
            disabled={validando || guardando}
            onPress={onCancelar}
            style={styles.botonContinuar}
          />
        )}
      </View>
    </View>
  );
}
