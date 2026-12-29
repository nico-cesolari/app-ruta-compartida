// Archivo: mobile/src/presentation/components/alertas/TarjetaAlertaIndividual.tsx
import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { colors } from '../../../core/theme/theme';
import { localidadVisible } from '../../../core/utils/localidad';
import { estadoVisual, etiquetaEstado, fechaDeAlerta } from '../../utils/SolicitudesViaje.utils';
import type { AlertaRuta } from '../../utils/TiposSolicitudesViaje';
import { estilosAlerta } from '../../styles/PantallaSolicitudesViaje.styles';
import { Icono } from '../Icono';

interface Props {
  alerta: AlertaRuta;
  esConductor: boolean;
  cancelando: boolean;
  onCompartir: (alerta: AlertaRuta) => void;
  onRepetir: (alerta: AlertaRuta) => void;
  onCancelar: (alerta: AlertaRuta) => void;
}

/** Tarjeta individual de alerta; las acciones siguen bajo control de su pantalla. */
export const TarjetaAlertaIndividual = React.memo(function TarjetaAlertaIndividual({
  alerta, esConductor, cancelando, onCompartir, onRepetir, onCancelar,
}: Props) {
  const vencida = estadoVisual(alerta.estado, new Date(alerta.fecha_salida).getTime() < Date.now()) === 'vencida';
  const estado = estadoVisual(alerta.estado, vencida);
  const estiloBadge = estado === 'activa' ? estilosAlerta.badge_activa
    : estado === 'cancelada' ? estilosAlerta.badge_cancelada : estilosAlerta.badge_vencida;
  const estiloTextoBadge = estado === 'activa' ? estilosAlerta.badgeTexto_activa
    : estado === 'cancelada' ? estilosAlerta.badgeTexto_cancelada : estilosAlerta.badgeTexto_vencida;

  return (
    <View style={estilosAlerta.tarjetaAlerta}>
      <View style={estilosAlerta.cabeceraAlerta}>
        <View style={estilosAlerta.iconoRuta}>
          <Icono nombre="map-pin" tamano={17} color={colors.primaryDark} />
        </View>
        <View style={estilosAlerta.titulosAlerta}>
          <Text style={estilosAlerta.rutaAlerta}>
            {localidadVisible(alerta.origen)} → {localidadVisible(alerta.destino)}
          </Text>
          <Text style={estilosAlerta.metaAlerta}>
            {fechaDeAlerta(alerta.fecha_salida)}{alerta.hora_salida ? ` · ${alerta.hora_salida}` : ''}
          </Text>
        </View>
        <View style={[estilosAlerta.badgeEstado, estiloBadge]}>
          <Text style={[estilosAlerta.badgeEstadoTexto, estiloTextoBadge]}>{etiquetaEstado(alerta.estado, vencida)}</Text>
        </View>
      </View>
      {alerta.evento_nombre ? (
        <View style={estilosAlerta.datoAlerta}>
          <Icono nombre="ticket" tamano={15} color={colors.textMuted} />
          <Text numberOfLines={2} style={estilosAlerta.datoAlertaTexto}>{alerta.evento_nombre}</Text>
        </View>
      ) : null}
      <View style={estilosAlerta.datoAlerta}>
        <Icono nombre="users" tamano={15} color={colors.textMuted} />
        <Text style={estilosAlerta.datoAlertaTexto}>
          {alerta.cantidad_pasajeros ?? 1} {(alerta.cantidad_pasajeros ?? 1) === 1 ? 'lugar' : 'lugares'}
        </Text>
        {esConductor && alerta.pasajero_nombre ? (
          <Text style={estilosAlerta.pasajeroAlerta}>· {alerta.pasajero_nombre}</Text>
        ) : null}
      </View>
      {!esConductor ? (
        <View style={estilosAlerta.accionesAlerta}>
          <Pressable accessibilityRole="button" accessibilityLabel="Compartir alerta por WhatsApp"
            onPress={() => onCompartir(alerta)} style={estilosAlerta.accionAlerta}>
            <Icono nombre="share-2" tamano={16} color={colors.primaryDark} />
            <Text style={estilosAlerta.accionAlertaTexto}>Compartir</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Repetir alerta"
            onPress={() => onRepetir(alerta)} style={estilosAlerta.accionAlerta}>
            <Icono nombre="repeat" tamano={16} color={colors.primaryDark} />
            <Text style={estilosAlerta.accionAlertaTexto}>Repetir</Text>
          </Pressable>
          {estado === 'activa' ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Cancelar alerta"
              accessibilityState={{ disabled: cancelando }} disabled={cancelando}
              onPress={() => onCancelar(alerta)} style={estilosAlerta.accionAlerta}>
              {cancelando ? <ActivityIndicator size="small" color={colors.danger} />
                : <Icono nombre="x-circle" tamano={16} color={colors.danger} />}
              <Text style={[estilosAlerta.accionAlertaTexto, { color: colors.danger }]}>Cancelar</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
});
