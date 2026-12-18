// Archivo: mobile/src/presentation/components/chat/ListaMensajesChat.tsx
import React, { type Ref } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
  type ListRenderItem,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { colors } from '../../../core/theme/theme';
import type { MensajeChatDto } from '../../hooks/useColaMensajesOffline';
import { Icono } from '../Icono';
import { SkeletonMensajesChat } from '../SkeletonContenido';
import { styles } from '../../styles/PantallaMensajes.styles';

interface Props {
  mensajes: MensajeChatDto[];
  listaRef: Ref<FlatList<MensajeChatDto>>;
  cargandoMensajes: boolean;
  cargandoAnteriores: boolean;
  mostrarIrAlFinal: boolean;
  cantidadNoLeidos?: number;
  renderMensaje: ListRenderItem<MensajeChatDto>;
  onMantenerScrollFinal: () => void;
  onCargarAnteriores: () => void;
  onScroll: (evento: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onScrollToIndexFailed: (info: { index: number; averageItemLength: number }) => void;
  onIrAlFinal: () => void;
}

/** Historial invertido: ancla los mensajes recientes abajo y conserva la paginación. */
export function ListaMensajesChat({
  mensajes,
  listaRef,
  cargandoMensajes,
  cargandoAnteriores,
  mostrarIrAlFinal,
  cantidadNoLeidos = 0,
  renderMensaje,
  onMantenerScrollFinal,
  onCargarAnteriores,
  onScroll,
  onScrollToIndexFailed,
  onIrAlFinal,
}: Props) {
  const cantidadPendiente = Math.min(99, Math.max(0, cantidadNoLeidos));
  return (
    <View style={styles.mensajes}>
      <FlatList
        ref={listaRef}
        inverted
        nestedScrollEnabled
        directionalLockEnabled
        data={mensajes}
        initialNumToRender={12}
        maxToRenderPerBatch={8}
        updateCellsBatchingPeriod={50}
        windowSize={7}
        onLayout={onMantenerScrollFinal}
        onContentSizeChange={onMantenerScrollFinal}
        onEndReached={onCargarAnteriores}
        onEndReachedThreshold={0.35}
        onScrollToIndexFailed={onScrollToIndexFailed}
        ListFooterComponent={cargandoAnteriores ? (
          <View style={styles.pieCargaMensajes}>
            <ActivityIndicator size="small" color={colors.primaryAction} />
            <Text style={styles.pieCargaMensajesTexto}>Cargando mensajes anteriores…</Text>
          </View>
        ) : undefined}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyExtractor={mensaje => mensaje.id}
        style={styles.listaMensajesInterna}
        contentContainerStyle={styles.mensajesContenido}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        renderItem={renderMensaje}
        ListEmptyComponent={cargandoMensajes ? (
          <SkeletonMensajesChat cantidad={4} />
        ) : (
          <View style={styles.estadoVacioChat}>
            <View style={styles.estadoVacioChatIlustracion}>
              <View style={styles.estadoVacioChatBurbujaSecundaria}><Icono nombre="message-square" tamano={17} color={colors.textMuted} /></View>
              <View style={styles.estadoVacioChatIcono}><Icono nombre="message-circle" tamano={29} color={colors.primaryDark} /></View>
            </View>
            <Text style={styles.estadoVacioChatTitulo}>Todavía no hay mensajes</Text>
            <Text style={styles.estadoVacioChatDetalle}>Coordiná el horario y el punto de encuentro para empezar a compartir el viaje.</Text>
          </View>
        )}
      />
      {mostrarIrAlFinal ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cantidadPendiente > 0
            ? `Ir a los mensajes más recientes. ${cantidadPendiente} sin leer.`
            : 'Ir a los mensajes más recientes'}
          accessibilityHint="Desplaza la conversación hasta el final."
          onPress={onIrAlFinal}
          style={({ pressed }) => [styles.irAlFinalFlotante, pressed && styles.irAlFinalFlotantePresionado]}
        >
          <Icono nombre="chevron-down" tamano={21} color={colors.primaryDark} />
          {cantidadPendiente > 0 ? (
            <View style={styles.contadorIrAlFinal}>
              <Text style={styles.contadorIrAlFinalTexto}>{cantidadPendiente}</Text>
            </View>
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}
