// Archivo: mobile/src/presentation/components/EstadoLicenciaConductor.tsx
/** Resume el estado real de la documentación del conductor y permite reemplazarla. */
import React from 'react';
import { Text, View } from 'react-native';
import type { EstadoLicenciaDto } from '../../data/datasources/ViajesApi';
import { colors } from '../../core/theme/theme';
import { BotonAccion } from './BotonAccion';
import { Icono, type NombreIcono } from './Icono';
import { styles } from '../styles/PantallaRoles.styles';
import { obtenerEstadoLicenciaPresentacion } from '../utils/ReglasAltaConductor';

interface Props {
  licencia: EstadoLicenciaDto;
  onActualizar: () => void;
  onRecargar: () => void;
  actualizando: boolean;
}

function presentarFecha(valor?: string | null): string | null {
  if (!valor) return null;
  const fecha = new Date(`${valor.slice(0, 10)}T12:00:00`);
  return Number.isNaN(fecha.getTime())
    ? null
    : fecha.toLocaleDateString('es-AR', { day: '2-digit', month: 'long', year: 'numeric' });
}

export function EstadoLicenciaConductor({ licencia, onActualizar, onRecargar, actualizando }: Props) {
  const estado = obtenerEstadoLicenciaPresentacion(licencia);
  const aprobado = estado === 'validada';
  const pendiente = estado === 'pendiente';
  const titulo = aprobado ? 'Licencia aprobada'
    : pendiente ? 'En revisión'
      : estado === 'vencida' ? 'Licencia vencida' : 'Necesita corrección';
  const descripcion = pendiente
    ? 'Recibimos el documento. La habilitación queda pendiente hasta que se complete la revisión humana.'
    : aprobado
      ? 'La documentación fue aprobada. La habilitación del conductor se gestiona de forma independiente de tus vehículos.'
      : estado === 'vencida'
        ? 'La licencia ya no está vigente. Cargá una versión renovada para volver a habilitarte.'
        : 'El documento no pudo aprobarse. Revisá el detalle y reemplazalo cuando tengas una versión correcta.';
  const color = aprobado ? colors.success : pendiente ? colors.warning : colors.danger;
  const fondo = aprobado ? colors.successBg : pendiente ? colors.warningBg : colors.dangerBg;
  const icono: NombreIcono = aprobado ? 'check-circle' : pendiente ? 'clock' : 'alert-circle';
  const etiqueta = aprobado ? 'APROBADA' : pendiente ? 'PENDIENTE' : estado === 'vencida' ? 'VENCIDA' : 'OBSERVADA';
  const vencimiento = presentarFecha(licencia.vencimiento);
  const fechaEstado = presentarFecha(licencia.validada_en);

  return (
    <View style={[styles.estadoLicenciaPanel, { borderColor: color }]}>
      <View style={styles.estadoLicenciaCabecera}>
        <View style={[styles.estadoLicenciaIcono, { backgroundColor: fondo }]}>
          <Icono nombre={icono} tamano={19} color={color} />
        </View>
        <View style={styles.estadoLicenciaTitulos}>
          <Text style={styles.estadoLicenciaEyebrow}>DOCUMENTACIÓN DEL CONDUCTOR</Text>
          <Text style={styles.estadoLicenciaTitulo}>{titulo}</Text>
        </View>
        <View style={[styles.estadoLicenciaPill, { backgroundColor: fondo }]}>
          <Text style={[styles.estadoLicenciaPillTexto, { color }]}>{etiqueta}</Text>
        </View>
      </View>
      <Text style={styles.estadoLicenciaDescripcion}>{descripcion}</Text>
      <View style={styles.estadoLicenciaDatos}>
        <View style={styles.estadoLicenciaDato}>
          <Text style={styles.estadoLicenciaEtiqueta}>Titular leído</Text>
          <Text style={styles.estadoLicenciaValor}>{licencia.nombre_completo || 'No reconocido'}</Text>
        </View>
        <View style={styles.estadoLicenciaDato}>
          <Text style={styles.estadoLicenciaEtiqueta}>Vencimiento</Text>
          <Text style={styles.estadoLicenciaValor}>{vencimiento || 'No informado'}</Text>
        </View>
        {fechaEstado ? (
          <View style={styles.estadoLicenciaDato}>
            <Text style={styles.estadoLicenciaEtiqueta}>{aprobado ? 'Última validación' : 'Documento presentado'}</Text>
            <Text style={styles.estadoLicenciaValor}>{fechaEstado}</Text>
          </View>
        ) : null}
      </View>
      {licencia.motivo ? (
        <View style={styles.estadoLicenciaMotivo}>
          <Text style={styles.estadoLicenciaMotivoTitulo}>Detalle</Text>
          <Text style={styles.estadoLicenciaMotivoTexto}>{licencia.motivo}</Text>
        </View>
      ) : null}
      <View style={styles.estadoLicenciaAcciones}>
        <BotonAccion
          label={actualizando ? 'Actualizando…' : 'Actualizar estado'}
          variante="texto"
          compacto
          cargando={actualizando}
          disabled={actualizando}
          onPress={onRecargar}
        />
        <BotonAccion
          label="Reemplazar licencia"
          variante="secundario"
          compacto
          onPress={onActualizar}
          style={styles.estadoLicenciaAccion}
        />
      </View>
    </View>
  );
}
