// Archivo: mobile/src/presentation/components/chat/PieMensajeChat.tsx
import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../../core/theme/theme';
import type { MensajeChatDto } from '../../hooks/useColaMensajesOffline';
import { horaLista } from '../../utils/FormatearChat';
import { BotonAccion } from '../BotonAccion';
import { styles } from '../../styles/PantallaMensajes.styles';

interface Props {
  mensaje: MensajeChatDto;
  propio: boolean;
  onReintentar: (mensaje: MensajeChatDto) => void;
}

/** Muestra hora y estado de entrega, lectura o reintento. */
export function PieMensajeChat({ mensaje, propio, onReintentar }: Props) {
  if (mensaje.tipo === 'image') return null;

  return (
    <View style={styles.pieMensaje}>
      {mensaje.editado_en ? (
        <Text style={styles.mensajeEditadoEtiqueta}>Editado</Text>
      ) : null}
      <Text style={[styles.hora, propio && styles.horaPropia]}>
        {horaLista(mensaje.creado)}
      </Text>
      {propio && mensaje.estado_envio === 'failed' && mensaje.tipo === 'text' ? (
        <BotonAccion
          label="Reintentar"
          accessibilityLabel="Reintentar envío del mensaje"
          variante="texto"
          compacto
          onPress={() => onReintentar(mensaje)}
          style={styles.botonReintentarMensaje}
          labelStyle={styles.textoReintentarMensaje}
        />
      ) : propio && (mensaje.estado_envio === 'sending' || mensaje.estado_envio === 'failed') ? null : propio ? (
        <EstadoEntregaMensaje mensaje={mensaje} />
      ) : null}
    </View>
  );
}

function EstadoEntregaMensaje({ mensaje }: { mensaje: MensajeChatDto }) {
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={mensaje.leido
        ? 'Mensaje leído'
        : mensaje.entregado ? 'Mensaje entregado' : 'Mensaje enviado'}
      style={styles.ticksContenedor}
    >
      <Svg
        width={mensaje.leido || mensaje.entregado ? 22 : 14}
        height={14}
        viewBox="0 0 22 14"
      >
        <Path
          d="M1 7.2 5.1 11.1 12.8 3.3"
          fill="none"
          stroke={mensaje.leido ? colors.statusBlue : colors.textMuted}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {mensaje.leido || mensaje.entregado ? (
          <Path
            d="M8.2 7.2 12.3 11.1 20 3.3"
            fill="none"
            stroke={mensaje.leido ? colors.statusBlue : colors.textMuted}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
      </Svg>
    </View>
  );
}
