// Archivo: mobile/src/presentation/navigation/SubpantallaActiva.tsx
/** Renderiza la subpantalla activa y coordina su cierre y navegación. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../core/theme/theme';
import type { EntradaReserva, Subpantalla } from './TiposNavegacion';
import { TabBar } from './BarraPestanas';
import type { TabId } from './BarraPestanas';
import { EditarPerfilScreen } from '../screens/PantallaEditarPerfil';
import { ProfileScreen } from '../screens/PantallaPerfil';
import { MetodosPagoScreen } from '../screens/PantallaMetodosPago';
import { SolicitarPaqueteScreen } from '../screens/PantallaSolicitarPaquete';
import { PaquetesScreen } from '../screens/PantallaPaquetes';
import { PublicarViajeScreen } from '../screens/PantallaPublicarViaje';
import { SolicitudesViajeScreen } from '../screens/PantallaSolicitudesViaje';
import { ReservasScreen, type ServiciosReservasPantalla } from '../../modules/reservas';
import { MensajesScreen } from '../screens/PantallaMensajes';
import { NotificacionesScreen } from '../screens/PantallaNotificaciones';
import { ErrorBoundaryNotificaciones } from '../components/errors/ErrorBoundaryNotificaciones';
import { PreferenciasNotificacionesScreen } from '../screens/PantallaPreferenciasNotificaciones';
import { ActividadesScreen } from '../screens/PantallaActividades';
import { RolesScreen } from '../screens/PantallaRoles';
import { HabilitacionConductorScreen } from '../screens/PantallaHabilitacionConductor';
import { MisVehiculosScreen } from '../screens/PantallaMisVehiculos';
import type { RolViajes } from '../../data/datasources/ViajesApi';
import { AmigosScreen, type ServiciosAmigos } from '../../modules/amigos';
import { EventosScreen } from '../screens/PantallaEventos';
import { SeguimientoViajeScreen } from '../screens/PantallaSeguimientoViaje';
import { ConfiguracionScreen } from '../screens/PantallaConfiguracion';
import { AyudaSoporteScreen } from '../screens/PantallaAyudaSoporte';
import { ReservaConfirmadaScreen } from '../screens/PantallaReservaConfirmada';
import { PerfilPublicoScreen } from '../screens/PantallaPerfilPublico';
import { MisDocumentosScreen } from '../screens/PantallaMisDocumentos';
import {
  MochilerosScreen,
  type MochilerosRepository,
} from '../../modules/mochileros';

interface Props {
  sub: Subpantalla;
  activa: TabId;
  esConductor: boolean;
  onCerrar: () => void;
  onCambiarSub: (sub: Subpantalla | null) => void;
  seleccionarPestana: (id: TabId) => void;
  cambiarPestana: (id: TabId) => void;
  abrirChatDeViaje: (viajeId: string, nombreContacto?: string) => Promise<void>;
  setEntradaReserva: (entrada: EntradaReserva | null) => void;
  serviciosAmigos: ServiciosAmigos;
  serviciosReservas: ServiciosReservasPantalla;
  onRolesActualizados: (roles: RolViajes[]) => void;
  roles: RolViajes[];
  rolesCargando: boolean;
  onVerMisViajes: () => void;
  serviciosMochileros: MochilerosRepository;
}

/** Renderiza una subpantalla y coordina sus transiciones sin cargar el navegador raíz de detalles. */
export function SubpantallaActiva({
  sub,
  activa,
  esConductor,
  onCerrar,
  onCambiarSub,
  seleccionarPestana,
  cambiarPestana,
  abrirChatDeViaje,
  setEntradaReserva,
  serviciosAmigos,
  serviciosReservas,
  serviciosMochileros,
  onRolesActualizados,
  roles,
  rolesCargando,
  onVerMisViajes,
}: Props) {
  switch (sub.tipo) {
    case 'perfil':
      return (
        <ProfileScreen
          onVolver={onCerrar}
          onEditar={() => onCambiarSub({ tipo: 'editarPerfil' })}
          onConfiguracion={() => onCambiarSub({ tipo: 'configuracion' })}
          onNotificaciones={() => onCambiarSub({ tipo: 'preferenciasNotificaciones' })}
          onAyuda={() => onCambiarSub({ tipo: 'ayudaSoporte' })}
          onMochileros={() => onCambiarSub({ tipo: 'mochileros' })}
        />
      );

    case 'editarPerfil':
      return (
        <EditarPerfilScreen
          onVolver={() => {
            if (sub.volverA === 'habilitacionConductor') {
              onCambiarSub({ tipo: 'habilitacionConductor' });
              return;
            }
            onCerrar();
          }}
        />
      );

    case 'configuracion':
      return <ConfiguracionScreen onVolver={onCerrar} />;

    case 'ayudaSoporte':
      return <AyudaSoporteScreen onVolver={onCerrar} />;

    case 'pagos':
      return <MetodosPagoScreen onVolver={onCerrar} finalidad={sub.finalidad ?? 'pago'} />;

    case 'paquete':
      return (
        <SolicitarPaqueteScreen
          viaje={sub.viaje}
          onVolver={onCerrar}
          onEnviado={() => {
            onCambiarSub(null);
            seleccionarPestana('reservas');
          }}
        />
      );

    case 'misPaquetes':
      return (
        <PaquetesScreen
          onVolver={onCerrar}
          onBuscarViajes={() => {
            onCambiarSub(null);
            seleccionarPestana('home');
          }}
        />
      );

    case 'solicitudesViaje':
      return (
        <SolicitudesViajeScreen
          onVolver={onCerrar}
          esConductor={esConductor}
          borradorInicial={sub.borrador}
        />
      );

    case 'publicar':
      return (
        <PublicarViajeScreen
          onVolver={onCerrar}
          onPublicado={() => {
            onCambiarSub(null);
            seleccionarPestana(esConductor ? 'mis-viajes' : 'home');
          }}
        />
      );

    case 'mochileros':
      return (
        <MochilerosScreen
          servicios={serviciosMochileros}
          onVolver={onCerrar}
          onAbrirAmigos={() => onCambiarSub({ tipo: 'amigos' })}
        />
      );

    case 'reservas':
      return (
        <ReservasScreen
          servicios={serviciosReservas}
          onVolver={onCerrar}
          modoActivo={esConductor ? 'conductor' : 'pasajero'}
          vistaInicial={sub.vistaInicial}
          viajeIdInicial={sub.viajeIdInicial}
          navegacionId={sub.navegacionId}
          onSeguirViaje={viajeId => onCambiarSub({ tipo: 'seguimiento', viajeId, modo: 'pasajero' })}
          onAbrirChatDeViaje={abrirChatDeViaje}
          onAbrirPerfilPublico={usuarioId => onCambiarSub({ tipo: 'perfilPublico', usuarioId })}
        />
      );

    case 'mensajes':
      return (
        <MensajesScreen
          onVolver={onCerrar}
          conversacionInicial={sub.conversacionId}
          conversacionAmigoInicial={sub.conversacionAmigoId}
          nombreContactoInicial={sub.nombreContactoInicial}
          mensajeInicialId={sub.mensajeInicialId}
          onVolverAListaExterno={sub.desdeTab ? onCerrar : undefined}
          onInvitarAmigos={() => onCambiarSub({ tipo: 'amigos' })}
          onAbrirPerfilPublico={usuarioId => onCambiarSub({ tipo: 'perfilPublico', usuarioId })}
        />
      );

    case 'actividades':
      return <ActividadesScreen onVolver={onCerrar} />;

    case 'preferenciasNotificaciones':
      return <PreferenciasNotificacionesScreen onVolver={onCerrar} />;

    case 'notificaciones':
      return (
        <ErrorBoundaryNotificaciones onVolver={onCerrar}>
          <NotificacionesScreen
            onVolver={onCerrar}
            onAbrirConversacion={(id, mensajeId) => onCambiarSub({ tipo: 'mensajes', conversacionId: id, mensajeInicialId: mensajeId })}
            onAbrirChatAmigo={(id, mensajeId) => onCambiarSub({ tipo: 'mensajes', conversacionAmigoId: id, mensajeInicialId: mensajeId })}
            onAbrirReservas={(vista, viajeId) => onCambiarSub({ tipo: 'reservas', vistaInicial: vista, viajeIdInicial: viajeId })}
            onAbrirSeguimiento={viajeId => onCambiarSub({ tipo: 'seguimiento', viajeId, modo: esConductor ? 'conductor' : 'pasajero' })}
            onAbrirSolicitudesViaje={() => onCambiarSub({ tipo: 'solicitudesViaje' })}
            onAbrirPaquetes={() => onCambiarSub({ tipo: 'misPaquetes' })}
          />
        </ErrorBoundaryNotificaciones>
      );

    case 'roles':
      return (
        <RolesScreen
          onVolver={onCerrar}
          onRolesActualizados={onRolesActualizados}
        />
      );

    case 'habilitacionConductor':
      return (
        <HabilitacionConductorScreen
          onVolver={onCerrar}
          onVerDocumentos={() => onCambiarSub({ tipo: 'misDocumentos', volverA: 'habilitacionConductor' })}
          onCompletarPerfil={() => onCambiarSub({ tipo: 'editarPerfil', volverA: 'habilitacionConductor' })}
          onVerMisViajes={onVerMisViajes}
          onRolesActualizados={onRolesActualizados}
        />
      );

    case 'misDocumentos':
      return (
        <MisDocumentosScreen
          onVolver={() => {
            if (sub.volverA === 'habilitacionConductor') {
              onCambiarSub({ tipo: 'habilitacionConductor' });
              return;
            }
            onCerrar();
          }}
        />
      );

    case 'vehiculos':
      return (
        <MisVehiculosScreen
          onVolver={onCerrar}
          puedeAsociar={roles.includes('conductor')}
        />
      );

    case 'amigos':
      return (
        <AmigosScreen
          onVolver={onCerrar}
          codigoInicial={sub.codigoInicial}
          onAbrirConversacion={id => onCambiarSub({ tipo: 'mensajes', conversacionAmigoId: id })}
          servicios={serviciosAmigos}
        />
      );

    case 'eventos':
      return (
        <EventosScreen
          onVolver={onCerrar}
          eventoInicial={sub.eventoInicial}
          onAbrirViaje={viajeId => onCambiarSub({
            tipo: 'seguimiento',
            viajeId,
            modo: esConductor ? 'conductor' : 'pasajero',
          })}
        />
      );

    case 'perfilPublico':
      return (
        <PerfilPublicoScreen
          usuarioId={sub.usuarioId}
          onVolver={onCerrar}
          onAbrirChat={(id, tipo) => onCambiarSub({
            tipo: 'mensajes',
            conversacionId: tipo === 'viaje' ? id : undefined,
            conversacionAmigoId: tipo === 'amigo' ? id : undefined,
          })}
        />
      );

    case 'seguimiento':
      return (
        <SeguimientoViajeScreen
          viajeId={sub.viajeId}
          modo={sub.modo}
          abrirCobroAlEntrar={sub.abrirCobroAlEntrar}
          permitirFinalizarSinSeguimiento={sub.permitirFinalizarSinSeguimiento}
          onVolver={onCerrar}
          onAbrirChat={viajeId => { void abrirChatDeViaje(viajeId); }}
          onAbrirPerfilPublico={usuarioId => onCambiarSub({ tipo: 'perfilPublico', usuarioId })}
        />
      );

    case 'reservaConfirmada': {
      const solicitud = sub.solicitud;

      return (
        <View style={styles.raiz}>
          <View style={styles.flexible}>
            <ReservaConfirmadaScreen
              viaje={sub.viaje}
              asientos={sub.asientos}
              estadoSolicitud={sub.estadoSolicitud}
              solicitud={solicitud}
              onAbrirPerfilPublico={usuarioId => onCambiarSub({ tipo: 'perfilPublico', usuarioId })}
              onVerMisReservas={origen => {
                setEntradaReserva({ id: solicitud.id, origen: origen ?? null });
                onCambiarSub(null);
                seleccionarPestana('reservas');
              }}
            />
          </View>

          <TabBar
            activa={activa}
            // La confirmación corresponde a una solicitud como pasajero aunque tenga rol conductor.
            esConductor={false}
            onCambiar={id => {
              setEntradaReserva(null);
              onCambiarSub(null);
              cambiarPestana(id);
            }}
          />
        </View>
      );
    }

    default: {
      const subpantallaNoValida: never = sub;
      return subpantallaNoValida;
    }
  }
}

const styles = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: colors.background },
  flexible: { flex: 1 },
});