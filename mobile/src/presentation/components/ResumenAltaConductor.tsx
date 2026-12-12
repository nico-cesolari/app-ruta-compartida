// Archivo: mobile/src/presentation/components/ResumenAltaConductor.tsx
/** Resumen de requisitos personales para habilitar el rol conductor. */
import React from 'react';
import { Text, View } from 'react-native';
import type { EstadoLicenciaDto } from '../../data/datasources/ViajesApi';
import { colors } from '../../core/theme/theme';
import { Icono } from './Icono';
import { styles } from '../styles/PantallaRoles.styles';
import { licenciaVigente, obtenerEstadoLicenciaPresentacion } from '../utils/ReglasAltaConductor';

interface Props { licencia: EstadoLicenciaDto | null; }

export function ResumenAltaConductor({ licencia }: Props) {
  const estado = obtenerEstadoLicenciaPresentacion(licencia);
  const vigente = licenciaVigente(licencia);
  const vencimiento = licencia?.vencimiento
    ? new Date(licencia.vencimiento + 'T12:00:00').toLocaleDateString('es-AR')
    : 'No informado';
  const titulo = estado === 'pendiente'
    ? 'Documento recibido'
    : estado === 'validada'
      ? 'Licencia aprobada'
      : estado === 'vencida'
        ? 'Licencia vencida'
        : 'La licencia necesita corrección';
  const descripcion = estado === 'pendiente'
    ? 'La lectura se completó. Tu documento quedó pendiente de revisión humana; todavía no se habilitó el rol Conductor.'
    : estado === 'validada'
      ? 'La revisión aprobó tu licencia. Ya podés confirmar la habilitación del rol Conductor.'
      : estado === 'vencida'
        ? 'La licencia no está vigente. Renovala y cargá una imagen actualizada para continuar.'
        : 'No pudimos aprobar el documento. Revisá el motivo y, si corresponde, cargá una imagen más clara o corregida.';

  return (
    <View style={styles.pasoContenido}>
      <Text style={styles.pasoTitulo}>2. Resultado de la documentación</Text>
      <View style={[
        styles.resultadoLicencia,
        estado === 'validada' ? styles.resultadoLicenciaAprobada
          : estado === 'pendiente' ? styles.resultadoLicenciaPendiente
            : styles.resultadoLicenciaObservada,
      ]}>
        <View style={styles.resultadoLicenciaEncabezado}>
          <Icono
            nombre={estado === 'validada' ? 'check-circle' : estado === 'pendiente' ? 'clock' : 'alert-circle'}
            tamano={21}
            color={estado === 'validada' ? colors.success : estado === 'pendiente' ? colors.warning : colors.danger}
          />
          <Text style={styles.resultadoLicenciaTitulo}>{titulo}</Text>
        </View>
        <Text style={styles.resultadoLicenciaDescripcion}>{descripcion}</Text>
      </View>
      <View style={styles.resumenAlta}>
        <FilaResumen etiqueta="Titular leído" valor={licencia?.nombre_completo || 'No reconocido'} />
        <FilaResumen
          etiqueta="Estado"
          valor={estado === 'validada' ? 'Aprobada' : estado === 'pendiente' ? 'Pendiente de revisión' : estado === 'vencida' ? 'Vencida' : 'Requiere corrección'}
          valido={vigente}
        />
        <FilaResumen etiqueta="Vencimiento" valor={vencimiento} valido={vigente} />
      </View>
      {licencia?.motivo ? (
        <View style={styles.motivoLicencia}>
          <Text style={styles.motivoLicenciaTitulo}>Detalle de la revisión</Text>
          <Text style={styles.motivoLicenciaTexto}>{licencia.motivo}</Text>
        </View>
      ) : null}
      <View style={styles.confirmacionNota}>
        <Icono nombre="shield" tamano={18} color={vigente ? colors.success : colors.textMuted} />
        <Text style={styles.confirmacionTexto}>
          La habilitación es personal y no requiere asociar un vehículo. Podés administrar tu flota por separado en “Mis vehículos”.
        </Text>
      </View>
    </View>
  );
}

function FilaResumen({
  etiqueta,
  valor,
  valido = false,
}: {
  etiqueta: string;
  valor: string;
  valido?: boolean;
}) {
  return (
    <View style={styles.resumenFila}>
      <Text style={styles.resumenEtiqueta}>{etiqueta}</Text>
      <Text style={[styles.resumenValor, valido && styles.resumenValido]}>{valor}</Text>
    </View>
  );
}
