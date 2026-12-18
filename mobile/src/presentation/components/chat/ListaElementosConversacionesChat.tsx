// Archivo: mobile/src/presentation/components/chat/ListaElementosConversacionesChat.tsx
import React from 'react';
import { FlatList, Platform, RefreshControl, View, type ListRenderItemInfo } from 'react-native';
import type {
  ConversacionAmigo,
  ConversacionViaje,
  TipoConversacionChat,
} from '../../../modules/mensajeria';
import { BotonAccion } from '../BotonAccion';
import { EstadoVacio } from '../EstadoVacio';
import { Icono } from '../Icono';
import { colors } from '../../../core/theme/theme';
import { styles } from '../../styles/PantallaMensajes.styles';
import { FilaConversacionViajeChat } from './FilaConversacionViajeChat';
import { FilaConversacionAmigoChat } from './FilaConversacionAmigoChat';
import { SkeletonConversacionesChat } from '../SkeletonContenido';

interface Props {
  tipo: TipoConversacionChat;
  viajes: ConversacionViaje[];
  amigos: ConversacionAmigo[];
  cargando: boolean;
  error: string | null;
  busquedaActiva: boolean;
  usuarioId?: string;
  onAbrir: (id: string, tipo: TipoConversacionChat) => void;
  onEliminar: (id: string, tipo: TipoConversacionChat, nombre: string) => void;
  onInvitarAmigos?: () => void;
  listaRef: React.Ref<FlatList<ConversacionViaje | ConversacionAmigo>>;
  refrescando: boolean;
  onRefrescar: () => void;
}

function EstadoVacioViajes({ busquedaActiva }: { busquedaActiva: boolean }) {
  return (
    <EstadoVacio
      icono={busquedaActiva ? 'search' : 'message-circle'}
      titulo={busquedaActiva
        ? 'No encontramos conversaciones'
        : 'Todavía no tenés chats de viajes'}
      detalle={busquedaActiva
        ? 'Probá con otro nombre, localidad o texto del último mensaje.'
        : 'Cuando solicites un asiento, se habilitará una conversación con el conductor.'}
    />
  );
}

function EstadoVacioAmigos({
  busquedaActiva,
  onInvitarAmigos,
}: {
  busquedaActiva: boolean;
  onInvitarAmigos?: () => void;
}) {
  if (busquedaActiva) {
    return (
      <EstadoVacio
        icono="search"
        titulo="No encontramos conversaciones"
        detalle="Probá con otro nombre o texto del último mensaje."
      />
    );
  }

  return (
    <>
      <EstadoVacio
        icono="users"
        titulo="Todavía no tenés chats con amigos"
        detalle="Invitá a un amigo para empezar a conversar por acá."
      />
      {onInvitarAmigos ? (
        <BotonAccion
          label="Invitá a un amigo"
          onPress={onInvitarAmigos}
          variante="principal"
          leadingIcon={<Icono nombre="user-plus" tamano={18} color={colors.onPrimary} />}
          style={styles.invitarAmigo}
          labelStyle={styles.invitarAmigoTexto}
        />
      ) : null}
    </>
  );
}

/** Renderiza solo las filas visibles para evitar montar conversaciones fuera de pantalla. */
export function ListaElementosConversacionesChat({
  tipo,
  viajes,
  amigos,
  cargando,
  error,
  busquedaActiva,
  usuarioId,
  onAbrir,
  onEliminar,
  onInvitarAmigos,
  listaRef,
  refrescando,
  onRefrescar,
}: Props) {
  const datos: Array<ConversacionViaje | ConversacionAmigo> = tipo === 'viaje' ? viajes : amigos;

  const renderElemento = React.useCallback((
    { item }: ListRenderItemInfo<ConversacionViaje | ConversacionAmigo>,
  ) => {
    if (tipo === 'viaje') {
      const conversacion = item as ConversacionViaje;
      return (
        <FilaConversacionViajeChat
          conversacion={conversacion}
          usuarioId={usuarioId}
          onAbrir={() => onAbrir(conversacion.id, 'viaje')}
          onEliminar={() => onEliminar(conversacion.id, 'viaje', conversacion.nombreOtro || 'Contacto')}
        />
      );
    }

    const conversacion = item as ConversacionAmigo;
    return (
      <FilaConversacionAmigoChat
        conversacion={conversacion}
        usuarioId={usuarioId}
        onAbrir={() => onAbrir(conversacion.id, 'amigo')}
        onEliminar={() => onEliminar(conversacion.id, 'amigo', conversacion.nombreOtro || 'Contacto')}
      />
    );
  }, [tipo, usuarioId, onAbrir, onEliminar]);

  const componenteVacio = React.useMemo(() => {
    if (error || datos.length > 0) return undefined;
    if (cargando) return <SkeletonConversacionesChat cantidad={4} />;
    return tipo === 'viaje'
      ? <EstadoVacioViajes busquedaActiva={busquedaActiva} />
      : (
        <EstadoVacioAmigos
          busquedaActiva={busquedaActiva}
          onInvitarAmigos={onInvitarAmigos}
        />
      );
  }, [cargando, error, datos.length, tipo, busquedaActiva, onInvitarAmigos]);

  return (
    <FlatList
      ref={listaRef}
      style={{ flex: 1 }}
      data={datos}
      renderItem={renderElemento}
      ItemSeparatorComponent={() => <View style={styles.divisorConversacion} />}
      keyExtractor={item => `${tipo}:${item.id}`}
      extraData={usuarioId}
      ListEmptyComponent={componenteVacio}
      contentContainerStyle={[styles.lista, datos.length === 0 && styles.listaVacia]}
      refreshControl={
        <RefreshControl
          refreshing={refrescando}
          onRefresh={onRefrescar}
          tintColor={colors.primary}
        />
      }
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      initialNumToRender={10}
      maxToRenderPerBatch={8}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
    />
  );
}
