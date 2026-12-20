// Archivo: mobile/src/presentation/components/AltaConductorWizard.tsx
/**
 * Compone el trámite de presentación y validación de la licencia.
 * La activación del rol Conductor se gestiona desde Habilitación de conductor.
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
  licenciaDeshabilitada: boolean;
  onElegirLicencia: () => void;
  onContinuarLicencia: () => void;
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
  licenciaDeshabilitada,
  onElegirLicencia,
  onContinuarLicencia,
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
          <Text style={styles.altaTitulo}>Licencia de conducir</Text>
          <Text style={styles.altaDetalle}>
            Presentá una imagen para verificar los datos de tu licencia.
            La activación del rol se gestiona por separado.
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
            disabled={validando}
            onPress={onVolver}
            style={styles.botonAtras}
          />
        ) : (
          <BotonAccion
            label="Cancelar"
            variante="texto"
            disabled={validando}
            onPress={onCancelar}
            style={styles.botonAtras}
          />
        )}

        {paso === 1 ? (
          <BotonAccion
            label={validando ? 'Enviando…' : 'Enviar documento'}
            variante="principal"
            cargando={validando}
            disabled={licenciaDeshabilitada}
            onPress={onContinuarLicencia}
            style={styles.botonContinuar}
          />
        ) : (
          <BotonAccion
            label="Cerrar"
            variante="principal"
            disabled={validando}
            onPress={onCancelar}
            style={styles.botonContinuar}
          />
        )}
      </View>
    </View>
  );
}