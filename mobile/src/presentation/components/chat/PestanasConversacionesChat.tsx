// Archivo: mobile/src/presentation/components/chat/PestanasConversacionesChat.tsx
import React, { type Ref } from 'react';
import { Animated, FlatList, Pressable, Text, View } from 'react-native';
import type {
  ConversacionAmigo,
  ConversacionViaje,
  TipoConversacionChat,
} from '../../../modules/mensajeria';
import type { useAnimacionPestanasChat } from '../../hooks/useAnimacionPestanasChat';
import { ErrorBanner } from '../errors/BannerError';
import { ListaElementosConversacionesChat } from './ListaElementosConversacionesChat';
import { SelectorTipoConversacionChat } from './SelectorTipoConversacionChat';
import { BusquedaConversacionesChat } from './BusquedaConversacionesChat';
import { styles } from '../../styles/PantallaMensajes.styles';

interface Props {
  tipoLista: TipoConversacionChat;
  animacion: ReturnType<typeof useAnimacionPestanasChat>;
  viajes: ConversacionViaje[];
  amigos: ConversacionAmigo[];
  viajesNoLeidos: number;
  amigosNoLeidos: number;
  cargando: boolean;
  error: string | null;
  refrescando: boolean;
  busqueda: string;
  usuarioId?: string;
  listaRef: Ref<FlatList<ConversacionViaje | ConversacionAmigo>>;
  onBusquedaCambiar: (texto: string) => void;
  onReintentar: () => void;
  onRefrescar: () => void;
  onAbrir: (id: string, tipo: TipoConversacionChat) => void;
  onEliminar: (id: string, tipo: TipoConversacionChat, nombre: string) => void;
  onInvitarAmigos?: () => void;
}

/** Compone el selector, el buscador y el contenido de conversaciones. */
export function PestanasConversacionesChat({
  tipoLista,
  animacion,
  viajes,
  amigos,
  viajesNoLeidos,
  amigosNoLeidos,
  cargando,
  error,
  refrescando,
  busqueda,
  usuarioId,
  listaRef,
  onBusquedaCambiar,
  onReintentar,
  onRefrescar,
  onAbrir,
  onEliminar,
  onInvitarAmigos,
}: Props) {
  return (
    <>
      <SelectorTipoConversacionChat
        tipoSeleccionado={tipoLista}
        animacion={animacion}
        viajesNoLeidos={viajesNoLeidos}
        amigosNoLeidos={amigosNoLeidos}
      />
      <BusquedaConversacionesChat
        valor={busqueda}
        onCambiar={onBusquedaCambiar}
      />

      {busqueda.trim() ? (
        <View style={styles.resumenBusquedaChat} accessibilityLiveRegion="polite">
          <Text style={styles.resumenBusquedaChatTexto}>
            {(() => {
              const cantidad = tipoLista === 'viaje' ? viajes.length : amigos.length;
              return cantidad === 1 ? '1 conversación encontrada' : `${cantidad} conversaciones encontradas`;
            })()}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Borrar texto de búsqueda"
            onPress={() => onBusquedaCambiar('')}
            hitSlop={8}
            style={({ pressed }) => [styles.limpiarResumenBusquedaChat, pressed && styles.limpiarResumenBusquedaChatPresionado]}
          >
            <Text style={styles.limpiarResumenBusquedaChatTexto}>Borrar</Text>
          </Pressable>
        </View>
      ) : null}

      {error ? (
        <ErrorBanner
          mensaje={error}
          accionTitulo="Reintentar"
          onAccion={onReintentar}
        />
      ) : null}

      <Animated.View
        style={[
          styles.listaTipoAnimada,
          {
            opacity: animacion.opacidadContenidoLista,
            transform: [{ translateX: animacion.desplazamientoContenidoLista }],
          },
        ]}
      >
        <ListaElementosConversacionesChat
          tipo={tipoLista}
          viajes={viajes}
          amigos={amigos}
          cargando={cargando}
          error={error}
          busquedaActiva={Boolean(busqueda.trim())}
          usuarioId={usuarioId}
          listaRef={listaRef}
          refrescando={refrescando}
          onRefrescar={onRefrescar}
          onAbrir={onAbrir}
          onEliminar={onEliminar}
          onInvitarAmigos={onInvitarAmigos}
        />
      </Animated.View>
    </>
  );
}
