// Archivo: mobile/src/modules/reservas/presentation/components/EditorPuntoEncuentroSolicitud.tsx
import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { colors } from '../../../../core/theme/design-system';
import { BotonAccion } from '../../../../presentation/components/BotonAccion';
import { Icono } from '../../../../presentation/components/Icono';
import { formatearFechaHoraReserva } from '../../application/FormatearFechaHoraReserva';
import { styles } from '../styles/Reservas.styles';

interface Props {
  pasajeroNombre: string;
  valor: string;
  valorGuardado?: string | null;
  actualizado?: string | null;
  guardando: boolean;
  avisoCercaniaDisponible?: boolean;
  onCambiar: (valor: string) => void;
  onGuardar: () => void;
}

/** Resume el punto compartido y abre el editor solo cuando hace falta modificarlo. */
export function EditorPuntoEncuentroSolicitud({
  pasajeroNombre,
  valor,
  valorGuardado,
  actualizado,
  guardando,
  avisoCercaniaDisponible = false,
  onCambiar,
  onGuardar,
}: Props) {
  const valorNormalizado = valor.trim().replace(/\s+/g, ' ');
  const guardadoNormalizado = (valorGuardado ?? '').trim().replace(/\s+/g, ' ');
  const tienePuntoGuardado = guardadoNormalizado.length >= 2;
  const tieneCambios = valorNormalizado !== guardadoNormalizado;
  const necesitaGeolocalizar = tienePuntoGuardado && !avisoCercaniaDisponible;
  const puedeGuardar = valorNormalizado.length >= 2
    && (tieneCambios || necesitaGeolocalizar)
    && !guardando;
  const estado = tieneCambios
    ? tienePuntoGuardado ? 'Cambios sin guardar' : 'Nuevo punto sin guardar'
    : tienePuntoGuardado ? 'Punto definido' : 'Sin definir';
  const fechaActualizacion = actualizado ? formatearFechaHoraReserva(actualizado) : '';
  const [editando, setEditando] = React.useState(() => !tienePuntoGuardado);

  React.useEffect(() => {
    // La respuesta del servidor sincroniza valor y punto guardado; al coincidir se cierra el editor.
    if (tienePuntoGuardado && !tieneCambios) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEditando(false);
    }
  }, [tienePuntoGuardado, tieneCambios]);

  const cancelarEdicion = () => {
    onCambiar(guardadoNormalizado);
    setEditando(false);
  };

  return (
    <View style={styles.editorEncuentro}>
      <View style={styles.editorEncuentroCabecera}>
        <View style={styles.editorEncuentroIcono}>
          <Icono nombre="map-pin" tamano={16} color={colors.primaryDark} />
        </View>
        <View style={styles.editorEncuentroTitulos}>
          <Text style={styles.encuentroTitulo}>Punto de encuentro</Text>
          <Text style={styles.editorEncuentroSubtitulo}>
            Coordiná un lugar fácil de reconocer para {pasajeroNombre || 'el pasajero'}.
          </Text>
        </View>
        <View
          accessibilityLiveRegion="polite"
          style={[
            styles.editorEncuentroEstado,
            tienePuntoGuardado && !tieneCambios && styles.editorEncuentroEstadoDefinido,
            tieneCambios && styles.editorEncuentroEstadoPendiente,
          ]}
        >
          <Text style={[
            styles.editorEncuentroEstadoTexto,
            tienePuntoGuardado && !tieneCambios && styles.editorEncuentroEstadoTextoDefinido,
            tieneCambios && styles.editorEncuentroEstadoTextoPendiente,
          ]}>{estado}</Text>
        </View>
      </View>

      {tienePuntoGuardado && !editando ? (
        <View style={styles.editorEncuentroPuntoGuardado}>
          <View style={styles.editorEncuentroPuntoIcono}>
            <Icono nombre="check-circle" tamano={18} color={colors.success} />
          </View>
          <View style={styles.editorEncuentroPuntoDatos}>
            <Text style={styles.editorEncuentroPuntoEtiqueta}>UBICACIÓN COMPARTIDA</Text>
            <Text style={styles.editorEncuentroPuntoValor}>{guardadoNormalizado}</Text>
            <Text style={styles.editorEncuentroPuntoFecha}>
              {fechaActualizacion ? 'Actualizado ' + fechaActualizacion : 'El pasajero ya puede consultar este punto.'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Editar punto de encuentro"
            accessibilityHint="Permite cambiar la ubicación compartida con el pasajero."
            disabled={guardando}
            onPress={() => setEditando(true)}
            style={({ pressed }) => [styles.editorEncuentroEditar, pressed && styles.solicitudSeleccionPresionada]}
          >
            <Icono nombre="edit" tamano={16} color={colors.primaryDark} />
          </Pressable>
        </View>
      ) : (
        <>
          {tienePuntoGuardado && tieneCambios ? (
            <View style={styles.editorEncuentroValorActual}>
              <Text style={styles.editorEncuentroValorEtiqueta}>Punto actualmente compartido</Text>
              <Text style={styles.editorEncuentroValorTexto}>{guardadoNormalizado}</Text>
            </View>
          ) : null}

          <TextInput
            accessibilityLabel={`Punto de encuentro para ${pasajeroNombre || 'el pasajero'}`}
            accessibilityHint="Escribí una terminal, esquina o referencia concreta de hasta 240 caracteres."
            value={valor}
            onChangeText={onCambiar}
            editable={!guardando}
            placeholder="Ej. Terminal, puerta principal"
            placeholderTextColor={colors.textMuted}
            maxLength={240}
            multiline
            textAlignVertical="top"
            returnKeyType="done"
            style={styles.campoEncuentro}
          />
          <View style={styles.editorEncuentroPie}>
            <Text style={styles.editorEncuentroAyuda}>
              {avisoCercaniaDisponible
                ? 'El pasajero recibirá un aviso automático cuando estés cerca y otro cuando llegues.'
                : tienePuntoGuardado
                  ? 'Este punto todavía no está ubicado en el mapa. Podés activar los avisos automáticos de cercanía y llegada.'
                  : 'Usá una dirección o lugar reconocible para activar los avisos automáticos de cercanía y llegada.'}
            </Text>
            <Text accessibilityLabel={`${valor.length} de 240 caracteres utilizados`} style={styles.editorEncuentroContador}>{valor.length}/240</Text>
          </View>
          <View style={styles.editorEncuentroAcciones}>
            <BotonAccion
              label={guardando ? 'Guardando…' : necesitaGeolocalizar && !tieneCambios ? 'Activar avisos' : 'Guardar punto'}
              accessibilityLabel={guardando ? 'Guardando punto de encuentro' : 'Guardar punto de encuentro'}
              accessibilityHint={puedeGuardar
                ? 'Guarda el punto de encuentro y notifica al pasajero.'
                : 'Escribí un punto de encuentro válido y distinto del que ya está guardado.'}
              variante="principal"
              disabled={!puedeGuardar}
              cargando={guardando}
              onPress={onGuardar}
              leadingIcon={!guardando ? <Icono nombre="map-pin" tamano={15} color={colors.onPrimary} /> : undefined}
              style={styles.botonGuardarEncuentro}
              labelStyle={styles.botonPrincipalTexto}
            />
            {tienePuntoGuardado ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancelar edición del punto de encuentro"
                disabled={guardando}
                onPress={cancelarEdicion}
                style={({ pressed }) => [styles.editorEncuentroCancelar, pressed && styles.solicitudSeleccionPresionada]}
              >
                <Text style={styles.editorEncuentroCancelarTexto}>Cancelar</Text>
              </Pressable>
            ) : null}
          </View>
        </>
      )}
    </View>
  );
}
