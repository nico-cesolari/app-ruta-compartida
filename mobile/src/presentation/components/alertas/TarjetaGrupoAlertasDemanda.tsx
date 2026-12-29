// Archivo: mobile/src/presentation/components/alertas/TarjetaGrupoAlertasDemanda.tsx
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors } from '../../../core/theme/theme';
import { estilosAlerta } from '../../styles/PantallaSolicitudesViaje.styles';
import { etiquetaDiaDemanda, type GrupoAlertasDemanda } from '../../utils/SolicitudesViaje.utils';
import type { AlertaRuta } from '../../utils/TiposSolicitudesViaje';
import { Icono } from '../Icono';

interface Props {
  grupo: GrupoAlertasDemanda<AlertaRuta>;
  onPress: (grupo: GrupoAlertasDemanda<AlertaRuta>) => void;
}

/** Tarjeta compacta con el resumen de una ruta demandada por varios pasajeros. */
export const TarjetaGrupoAlertasDemanda = React.memo(function TarjetaGrupoAlertasDemanda({
  grupo, onPress,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${grupo.origen} a ${grupo.destino}, ${grupo.cantidadAlertas} alertas. Ver solicitudes individuales.`}
      accessibilityHint="Abre todas las solicitudes de este recorrido, ordenadas de la más reciente a la más antigua."
      onPress={() => onPress(grupo)}
      style={({ pressed }) => [estilosAlerta.tarjetaGrupo, pressed && estilosAlerta.tarjetaGrupoPresionada]}
    >
      <View style={estilosAlerta.cabeceraGrupo}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82} style={estilosAlerta.rutaGrupo}>
          {grupo.origen} → {grupo.destino}
        </Text>
        <View style={estilosAlerta.cantidadGrupo}>
          <Text style={estilosAlerta.cantidadGrupoTexto}>
            {grupo.cantidadAlertas} {grupo.cantidadAlertas === 1 ? 'alerta' : 'alertas'}
          </Text>
        </View>
      </View>
      {grupo.eventoNombre ? (
        <View style={estilosAlerta.eventoGrupo}>
          <Text numberOfLines={1} style={estilosAlerta.eventoGrupoTexto}>{grupo.eventoNombre}</Text>
          {grupo.eventoUbicacion ? <Text numberOfLines={1} style={estilosAlerta.ubicacionEventoGrupo}>{grupo.eventoUbicacion}</Text> : null}
        </View>
      ) : null}
      {grupo.diasSolicitados.length > 0 ? (
        <View style={estilosAlerta.demandaGrupo}>
          <Text style={estilosAlerta.demandaGrupoEtiqueta}>DÍAS Y HORARIOS MÁS PEDIDOS</Text>
          {grupo.diasSolicitados.slice(0, 2).map(dia => (
            <View key={dia.fecha} style={estilosAlerta.diaDemanda}>
              <Text style={estilosAlerta.diaDemandaTitulo}>
                {etiquetaDiaDemanda(dia.fecha)} · {dia.cantidad} {dia.cantidad === 1 ? 'alerta' : 'alertas'}
              </Text>
              <Text numberOfLines={2} style={estilosAlerta.diaDemandaHorarios}>
                {dia.horarios.slice(0, 3).map(horario =>
                  horario.hora === 'Sin horario' ? 'Sin horario'
                    : `${horario.hora}${horario.cantidad > 1 ? ` ×${horario.cantidad}` : ''}`
                ).join('  ·  ')}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={estilosAlerta.pieGrupo}>
        <Text style={estilosAlerta.verAlertasGrupo}>Ver todas las alertas</Text>
        <Icono nombre="chevron-right" tamano={17} color={colors.primaryDark} />
      </View>
    </Pressable>
  );
});
