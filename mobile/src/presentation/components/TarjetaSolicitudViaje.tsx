// Archivo: mobile/src/presentation/components/TarjetaSolicitudViaje.tsx
/** Presenta los datos esenciales de un pedido sin acoplarlos a la carga de la pantalla. */
import React from 'react';
import { Text, View } from 'react-native';
import { colors } from '../../core/theme/theme';
import { PanelSuperficie } from './PanelSuperficie';
import { Icono } from './Icono';
import { fechaSalidaSolicitud } from '../utils/SolicitudesViaje.utils';
import { localidadVisible } from '../../core/utils/localidad';
import { styles } from '../styles/SolicitudesViaje.styles';

interface Props {
  origen: string;
  destino: string;
  fechaSalida: string;
  pasajeroNombre?: string | null;
  eventoNombre?: string | null;
  eventoUbicacion?: string | null;
  mostrarPasajero?: boolean;
}

/** Tarjeta reutilizable para pedidos visibles al conductor y al pasajero que lo publicó. */
export const TarjetaSolicitudViaje = React.memo(function TarjetaSolicitudViaje({
  origen,
  destino,
  fechaSalida,
  pasajeroNombre,
  eventoNombre,
  eventoUbicacion,
  mostrarPasajero = false,
}: Props) {
  const nombrePasajero = pasajeroNombre?.trim() || 'Pasajero';
  const origenVisible = localidadVisible(origen) || 'Origen a confirmar';
  const destinoVisible = localidadVisible(destino) || 'Destino a confirmar';

  return (
    <PanelSuperficie style={styles.tarjeta}>
      <View
        accessible
        accessibilityLabel={mostrarPasajero
          ? `Pedido de ${nombrePasajero}. Origen: ${origenVisible}. Destino: ${destinoVisible}. Salida solicitada: ${fechaSalidaSolicitud(fechaSalida)}. Estado: activo.`
          : `Alerta enviada. Origen: ${origenVisible}. Destino: ${destinoVisible}. Salida solicitada: ${fechaSalidaSolicitud(fechaSalida)}.`}
      >
      {mostrarPasajero ? (
        <View style={styles.cabecera}>
          <View style={styles.personaIcono}>
            <Icono nombre="user" tamano={17} color={colors.primaryDark} />
          </View>
          <View style={styles.personaDatos}>
            <Text style={styles.personaEtiqueta}>PEDIDO DE PASAJERO</Text>
            <Text numberOfLines={1} style={styles.personaNombre}>{nombrePasajero}</Text>
          </View>
          <View style={styles.estadoActivo}>
            <View style={styles.estadoPunto} />
            <Text style={styles.estadoTexto}>ACTIVO</Text>
          </View>
        </View>
      ) : (
        <View style={styles.cabeceraPropia}>
          <View style={styles.iconoCabeceraPropia}>
            <Icono nombre="map-pin" tamano={15} color={colors.primaryDark} />
          </View>
          <Text style={styles.etiquetaCabeceraPropia}>ALERTA ENVIADA</Text>
          <View style={styles.etiquetaEnviada}>
            <Icono nombre="check" tamano={12} color={colors.success} />
            <Text style={styles.etiquetaEnviadaTexto}>ACTIVA</Text>
          </View>
        </View>
      )}

      <View style={styles.ruta}>
        <View style={styles.conector}>
          <View style={styles.marcadorOrigen} />
          <View style={styles.lineaConector} />
          <View style={styles.marcadorDestino} />
        </View>
        <View style={styles.localidades}>
          <View style={styles.localidad}>
            <Text style={styles.localidadEtiqueta}>ORIGEN</Text>
            <Text style={styles.localidadNombre}>{origenVisible}</Text>
          </View>
          <View style={styles.localidad}>
            <Text style={styles.localidadEtiqueta}>DESTINO</Text>
            <Text style={styles.localidadNombre}>{destinoVisible}</Text>
          </View>
        </View>
      </View>

      {!mostrarPasajero ? (
        <View style={styles.avisoAlertaActiva}>
          <Icono nombre="bell" tamano={15} color={colors.success} />
          <Text style={styles.avisoAlertaActivaTexto}>
            Los conductores con coincidencias en este recorrido pueden ver tu alerta.
          </Text>
        </View>
      ) : null}

      {eventoNombre ? (
        <View style={styles.fechaSalida}>
          <View style={styles.fechaIcono}>
            <Icono nombre="tag" tamano={17} color={colors.primaryDark} />
          </View>
          <View style={styles.fechaDatos}>
            <Text style={styles.fechaEtiqueta}>EVENTO ASOCIADO</Text>
            <Text style={styles.fechaValor}>{eventoNombre}</Text>
            {eventoUbicacion ? <Text style={styles.fechaValor}>{eventoUbicacion}</Text> : null}
          </View>
        </View>
      ) : null}

      <View style={styles.fechaSalida}>
        <View style={styles.fechaIcono}>
          <Icono nombre="calendar" tamano={17} color={colors.primaryDark} />
        </View>
        <View style={styles.fechaDatos}>
          <Text style={styles.fechaEtiqueta}>SALIDA SOLICITADA</Text>
          <Text style={styles.fechaValor}>{fechaSalidaSolicitud(fechaSalida)}</Text>
        </View>
      </View>
      </View>
    </PanelSuperficie>
  );
});
